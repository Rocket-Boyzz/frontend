import type { BehaviorEvent, BehaviorEventType } from '../api/events';

/**
 * 보내지 못한 행동 이벤트의 임시 큐(ROC-52). 소비자 id마다 localStorage 키를 따로 둔다.
 * 서버는 요청 토큰의 계정으로 이벤트를 기록하므로, 다른 계정 큐의 이벤트를 지금 계정 토큰으로 보내면 남의 행동으로 저장된다.
 * 그래서 큐를 계정별로 나누고, 보내는 쪽(eventTracker)은 지금 로그인한 소비자의 큐만 읽는다.
 */
export const EVENT_QUEUE_KEY_PREFIX = 'rocket.behaviorEventQueue.v1:';

/** 계정당 보관 한도. 넘치면 오래된 것부터 버린다(localStorage 용량과 한 번에 다시 보낼 양을 제한). */
export const MAX_QUEUED_EVENTS = 500;

/** 발생 후 이만큼 지난 이벤트는 보내지 않고 버린다. 지표 기간과 맞지 않는 오래된 행동이 늦게 들어가지 않게 한다. */
export const MAX_EVENT_AGE_MS = 7 * 24 * 60 * 60 * 1000;

const EVENT_TYPES: ReadonlySet<BehaviorEventType> = new Set([
  'impression',
  'product_view',
  'cart_add',
]);

export interface EventQueueStore {
  /** 그 계정의 큐(오래된 것부터). 보관 기간이 지난 이벤트는 빼고 돌려준다. */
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

function parseQueue(raw: string): BehaviorEvent[] {
  try {
    const value: unknown = JSON.parse(raw);
    return Array.isArray(value) ? value.filter(isBehaviorEvent) : [];
  } catch (error) {
    console.warn('[events] 임시 큐를 읽지 못해 비웁니다.', (error as Error).name);
    return [];
  }
}

/**
 * 읽고 쓸 때마다 localStorage를 다시 읽는다. 같은 계정으로 연 다른 탭이 그사이 넣은 이벤트를 덮어쓰지 않기 위해서다.
 * localStorage에 쓰지 못하면(용량 초과·접근 불가) 그 계정 큐를 메모리에 두고, 다시 쓸 수 있게 되면 저장소로 돌아간다.
 */
export function createEventQueueStore({
  getStorage = () => window.localStorage,
  now = Date.now,
}: EventQueueStoreOptions = {}): EventQueueStore {
  const memoryQueues = new Map<string, BehaviorEvent[]>();

  function keyOf(owner: string): string {
    return `${EVENT_QUEUE_KEY_PREFIX}${owner}`;
  }

  function keepRecent(events: readonly BehaviorEvent[]): BehaviorEvent[] {
    const oldest = now() - MAX_EVENT_AGE_MS;
    const recent = events.filter((event) => {
      const occurredAt = Date.parse(event.occurredAt);
      return Number.isNaN(occurredAt) || occurredAt >= oldest;
    });
    return recent.slice(-MAX_QUEUED_EVENTS);
  }

  function readRaw(owner: string): BehaviorEvent[] {
    const memoryQueue = memoryQueues.get(owner);
    if (memoryQueue) return memoryQueue;
    try {
      const raw = getStorage().getItem(keyOf(owner));
      return raw === null ? [] : parseQueue(raw);
    } catch (error) {
      console.warn('[events] 임시 큐를 읽지 못했습니다.', (error as Error).name);
      return [];
    }
  }

  function write(owner: string, events: readonly BehaviorEvent[]): void {
    const queue = keepRecent(events);
    try {
      const storage = getStorage();
      if (queue.length === 0) storage.removeItem(keyOf(owner));
      else storage.setItem(keyOf(owner), JSON.stringify(queue));
      memoryQueues.delete(owner);
    } catch (error) {
      // 화면은 그대로 두고, 이 탭이 살아 있는 동안만 메모리에서 다시 보낸다.
      console.warn('[events] 임시 큐를 저장하지 못해 메모리에 둡니다.', (error as Error).name);
      if (queue.length === 0) memoryQueues.delete(owner);
      else memoryQueues.set(owner, queue);
    }
  }

  return {
    read: (owner) => keepRecent(readRaw(owner)),
    append(owner, events) {
      write(owner, [...readRaw(owner), ...events]);
    },
    remove(owner, ids) {
      write(
        owner,
        readRaw(owner).filter((event) => !ids.has(event.id)),
      );
    },
    clear(owner) {
      write(owner, []);
    },
  };
}
