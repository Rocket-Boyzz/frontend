import type { BehaviorEvent, BehaviorEventType } from '../api/events';
import { MAX_EVENT_AGE_MS } from '../api/retryPolicy';

/**
 * 보내지 못한 행동 이벤트의 임시 큐(ROC-52).
 *
 * 계정별: 서버는 요청 토큰의 계정으로 이벤트를 기록하므로, 다른 계정 큐의 이벤트를 지금 계정 토큰으로 보내면 남의 행동으로
 * 저장된다. 그래서 키에 소비자 id를 넣고, 보내는 쪽(eventTracker)은 지금 로그인한 소비자의 큐만 읽는다.
 *
 * 이벤트별 키(`<접두사><consumerId>:<eventId>`): 같은 계정으로 연 탭들은 localStorage를 함께 쓰는데, 브라우저는 탭마다
 * 사본을 두고 다른 탭의 변경을 나중에 키 단위로 반영한다. 큐 전체를 키 하나에 두고 읽고-고쳐-쓰면 한 탭이 다른 탭이 방금
 * 넣은 이벤트를 덮어 지운다. 이벤트마다 키를 두면 넣기는 setItem 하나, 지우기는 removeItem 하나라 서로 덮어쓰지 않는다.
 * 배포 전에 쓰던 계정당 키 하나(`<접두사><consumerId>`) 형식은 실제 사용자 데이터가 없어 옮기지 않고 무시한다.
 */
export const EVENT_QUEUE_KEY_PREFIX = 'rocket.behaviorEventQueue.v1:';

/** 계정당 보관 한도. 넘치면 오래된 impression부터, 없으면 다른 이벤트를 오래된 순서로 버린다(localStorage 용량과 한 번에 다시 보낼 양을 제한). */
export const MAX_QUEUED_EVENTS = 500;

/** 발생 후 이만큼 지난 이벤트는 보내지 않고 버린다. 값은 월드컵 결과 전송과 함께 쓰므로 api/retryPolicy.ts에 있고, 기존 import 자리를 위해 다시 내보낸다. */
export { MAX_EVENT_AGE_MS };

/** 같은 밀리초에 넣은 이벤트의 순서를 지키기 위한 일련번호 범위. */
const ORDER_SEQUENCE_SIZE = 1000;

const EVENT_TYPES: ReadonlySet<BehaviorEventType> = new Set([
  'impression',
  'product_view',
  'cart_add',
]);

export interface EventQueueStore {
  /** 그 계정의 큐(오래된 것부터). 보관 기간·한도를 넘은 이벤트는 이때 지운다. */
  read(owner: string): BehaviorEvent[];
  append(owner: string, events: readonly BehaviorEvent[]): void;
  remove(owner: string, ids: ReadonlySet<string>): void;
  clear(owner: string): void;
}

interface EventQueueStoreOptions {
  /** 접근 자체가 예외를 던질 수 있다(사생활 보호 모드, 저장소 차단). */
  getStorage?: () => Storage;
  now?: () => number;
}

/** 저장 값. order는 넣은 순서(같은 발생 시각일 때 순서를 지킨다). */
interface QueuedRecord {
  event: BehaviorEvent;
  order: number;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

function isBehaviorEvent(value: unknown): value is BehaviorEvent {
  return (
    isRecord(value) &&
    typeof value.id === 'string' &&
    typeof value.eventType === 'string' &&
    EVENT_TYPES.has(value.eventType as BehaviorEventType) &&
    typeof value.productId === 'string' &&
    typeof value.presentedPrice === 'number' &&
    typeof value.occurredAt === 'string'
  );
}

/** 저장 값을 읽는다. 깨졌거나 모양이 틀렸거나 키의 이벤트 id와 다르면 null. */
function parseRecord(raw: string | null, eventId: string): QueuedRecord | null {
  if (raw === null) return null;
  try {
    const value: unknown = JSON.parse(raw);
    if (!isRecord(value) || typeof value.order !== 'number' || !isBehaviorEvent(value.event)) {
      return null;
    }
    return value.event.id === eventId ? { event: value.event, order: value.order } : null;
  } catch {
    // JSON이 아닌 값. 부르는 쪽이 그 키를 지운다.
    return null;
  }
}

function compareRecords(a: QueuedRecord, b: QueuedRecord): number {
  const byOccurredAt = Date.parse(a.event.occurredAt) - Date.parse(b.event.occurredAt);
  return byOccurredAt || a.order - b.order;
}

/**
 * 한도를 넘은 만큼 버릴 이벤트를 고른다(ROC-76). 오래된 impression부터 버리고, impression이 모자랄 때만 다른 이벤트를
 * 오래된 순서로 버린다. 노출은 한 번에 많이 생기고 다시 모을 수 있지만, product_view·cart_add는 수요 판단의 핵심이라 최대한 남긴다.
 * sorted는 오래된 것부터 정렬돼 있어야 한다.
 */
function pickOverflowToDrop(sorted: readonly QueuedRecord[], count: number): Set<QueuedRecord> {
  const impressionsFirst = [
    ...sorted.filter((record) => record.event.eventType === 'impression'),
    ...sorted.filter((record) => record.event.eventType !== 'impression'),
  ];
  return new Set(impressionsFirst.slice(0, count));
}

/**
 * localStorage에 쓰지 못하면(용량 초과·접근 불가) 그 이벤트를 메모리에 두고, 다음에 읽을 때 저장소가 되면 이벤트별 키로 옮긴다.
 * 옮길 때도 키 하나씩 setItem하므로 그사이 다른 탭이 넣은 이벤트를 덮어쓰지 않는다.
 */
export function createEventQueueStore({
  getStorage = () => window.localStorage,
  now = Date.now,
}: EventQueueStoreOptions = {}): EventQueueStore {
  /** 저장소에 쓰지 못한 이벤트. 소비자 id → 이벤트 id → 저장 값. */
  const memoryQueues = new Map<string, Map<string, QueuedRecord>>();
  let sequence = 0;
  let hasWarned = false;

  function warnOnce(message: string, error: unknown) {
    if (hasWarned) return;
    hasWarned = true;
    console.warn(message, error instanceof Error ? error.name : typeof error);
  }

  function ownerPrefix(owner: string): string {
    return `${EVENT_QUEUE_KEY_PREFIX}${owner}:`;
  }

  function nextOrder(): number {
    sequence = (sequence + 1) % ORDER_SEQUENCE_SIZE;
    return now() * ORDER_SEQUENCE_SIZE + sequence;
  }

  function openStorage(): Storage | null {
    try {
      return getStorage();
    } catch (error) {
      warnOnce('[events] 저장소에 접근할 수 없어 임시 큐를 메모리에 둡니다.', error);
      return null;
    }
  }

  function memoryOf(owner: string): Map<string, QueuedRecord> {
    let queue = memoryQueues.get(owner);
    if (!queue) {
      queue = new Map();
      memoryQueues.set(owner, queue);
    }
    return queue;
  }

  function ownerKeys(storage: Storage, owner: string): string[] {
    const prefix = ownerPrefix(owner);
    const keys: string[] = [];
    for (let index = 0; index < storage.length; index += 1) {
      const key = storage.key(index);
      if (key?.startsWith(prefix)) keys.push(key);
    }
    return keys;
  }

  /** 저장소에서 그 계정의 이벤트를 읽는다. 읽을 수 없는 값은 지운다. */
  function readStorage(storage: Storage, owner: string): Map<string, QueuedRecord> {
    const records = new Map<string, QueuedRecord>();
    const prefix = ownerPrefix(owner);
    // 지우면 index가 밀리므로 키를 먼저 모은다.
    ownerKeys(storage, owner).forEach((key) => {
      const eventId = key.slice(prefix.length);
      const record = parseRecord(storage.getItem(key), eventId);
      if (record) records.set(eventId, record);
      else storage.removeItem(key);
    });
    return records;
  }

  /** 메모리에만 있던 이벤트를 이벤트별 키로 옮긴다. 아직 쓸 수 없으면 메모리에 둔다. */
  function moveMemoryToStorage(storage: Storage, owner: string, into: Map<string, QueuedRecord>) {
    const memoryQueue = memoryQueues.get(owner);
    if (!memoryQueue) return;
    for (const [eventId, record] of memoryQueue) {
      try {
        storage.setItem(`${ownerPrefix(owner)}${eventId}`, JSON.stringify(record));
      } catch (error) {
        warnOnce('[events] 임시 큐를 저장하지 못해 메모리에 둡니다.', error);
        return;
      }
      memoryQueue.delete(eventId);
      into.set(eventId, record);
    }
    if (memoryQueue.size === 0) memoryQueues.delete(owner);
  }

  function removeOne(storage: Storage | null, owner: string, eventId: string) {
    memoryQueues.get(owner)?.delete(eventId);
    if (!storage) return;
    try {
      storage.removeItem(`${ownerPrefix(owner)}${eventId}`);
    } catch (error) {
      warnOnce('[events] 임시 큐에서 지우지 못했습니다.', error);
    }
  }

  /** 그 계정의 큐 전체(저장소 + 메모리)를 모아 보관 기간·한도를 적용하고, 넘친 것은 지운다. */
  function collect(owner: string): QueuedRecord[] {
    const storage = openStorage();
    let records = new Map<string, QueuedRecord>();
    if (storage) {
      try {
        records = readStorage(storage, owner);
        moveMemoryToStorage(storage, owner, records);
      } catch (error) {
        warnOnce('[events] 임시 큐를 읽지 못했습니다.', error);
      }
    }
    memoryQueues.get(owner)?.forEach((record, eventId) => {
      if (!records.has(eventId)) records.set(eventId, record);
    });

    const oldest = now() - MAX_EVENT_AGE_MS;
    const sorted = [...records.values()].sort(compareRecords);
    const kept: QueuedRecord[] = [];
    sorted.forEach((record) => {
      const occurredAt = Date.parse(record.event.occurredAt);
      if (occurredAt < oldest) removeOne(storage, owner, record.event.id);
      else kept.push(record);
    });
    const overflow = kept.length - MAX_QUEUED_EVENTS;
    if (overflow > 0) {
      const dropped = pickOverflowToDrop(kept, overflow);
      dropped.forEach((record) => removeOne(storage, owner, record.event.id));
      return kept.filter((record) => !dropped.has(record));
    }
    return kept;
  }

  return {
    read: (owner) => collect(owner).map((record) => record.event),
    append(owner, events) {
      const storage = openStorage();
      events.forEach((event) => {
        const record: QueuedRecord = { event, order: nextOrder() };
        try {
          if (!storage) throw new Error('storage unavailable');
          storage.setItem(`${ownerPrefix(owner)}${event.id}`, JSON.stringify(record));
        } catch (error) {
          // 화면은 그대로 두고, 이 탭이 살아 있는 동안 메모리에서 다시 보낸다.
          if (storage) warnOnce('[events] 임시 큐를 저장하지 못해 메모리에 둡니다.', error);
          memoryOf(owner).set(event.id, record);
        }
      });
    },
    remove(owner, ids) {
      const storage = openStorage();
      ids.forEach((eventId) => removeOne(storage, owner, eventId));
    },
    clear(owner) {
      const storage = openStorage();
      memoryQueues.delete(owner);
      if (!storage) return;
      try {
        ownerKeys(storage, owner).forEach((key) => storage.removeItem(key));
      } catch (error) {
        warnOnce('[events] 임시 큐를 비우지 못했습니다.', error);
      }
    },
  };
}
