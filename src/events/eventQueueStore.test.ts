import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { BehaviorEvent } from '../api/events';
import {
  createEventQueueStore,
  EVENT_QUEUE_KEY_PREFIX,
  MAX_EVENT_AGE_MS,
  MAX_QUEUED_EVENTS,
} from './eventQueueStore';

const NOW = Date.parse('2026-10-30T03:00:00.000Z');

function makeEvent(
  id: string,
  occurredAt = new Date(NOW).toISOString(),
  eventType: BehaviorEvent['eventType'] = 'product_view',
): BehaviorEvent {
  return { id, eventType, productId: 'p-1', presentedPrice: 4500, occurredAt };
}

function createStore(getStorage: () => Storage = () => window.localStorage) {
  return createEventQueueStore({ getStorage, now: () => NOW });
}

function queueKeys(storage: Storage = window.localStorage): string[] {
  const keys: string[] = [];
  for (let index = 0; index < storage.length; index += 1) {
    const key = storage.key(index);
    if (key?.startsWith(EVENT_QUEUE_KEY_PREFIX)) keys.push(key);
  }
  return keys.sort();
}

/**
 * 탭 하나가 보는 localStorage 사본. Chrome은 탭마다 사본을 두고 다른 탭의 변경을 나중에(비동기로) 키 단위로 반영한다.
 * syncFrom은 다른 사본에서 그동안 일어난 setItem·removeItem을 키 단위로 다시 적용한다.
 */
class TabStorageCopy implements Storage {
  private readonly items = new Map<string, string>();
  readonly log: [string, string | null][] = [];
  private readonly applied = new Map<TabStorageCopy, number>();

  get length() {
    return this.items.size;
  }

  key(index: number) {
    return [...this.items.keys()][index] ?? null;
  }

  getItem(key: string) {
    return this.items.get(key) ?? null;
  }

  setItem(key: string, value: string) {
    this.items.set(key, value);
    this.log.push([key, value]);
  }

  removeItem(key: string) {
    this.items.delete(key);
    this.log.push([key, null]);
  }

  clear() {
    [...this.items.keys()].forEach((key) => this.removeItem(key));
  }

  syncFrom(other: TabStorageCopy) {
    const start = this.applied.get(other) ?? 0;
    other.log.slice(start).forEach(([key, value]) => {
      if (value === null) this.items.delete(key);
      else this.items.set(key, value);
    });
    this.applied.set(other, other.log.length);
  }
}

beforeEach(() => {
  window.localStorage.clear();
});

afterEach(() => {
  window.localStorage.clear();
  vi.restoreAllMocks();
});

describe('행동 이벤트 임시 큐 (ROC-52)', () => {
  it('ROC-52: 이벤트마다 소비자 id·이벤트 id 키를 따로 두어 다른 계정의 큐와 섞이지 않는다', () => {
    const store = createStore();

    store.append('consumer-a', [makeEvent('e-1')]);
    store.append('consumer-b', [makeEvent('e-2')]);

    expect(store.read('consumer-a').map((event) => event.id)).toEqual(['e-1']);
    expect(store.read('consumer-b').map((event) => event.id)).toEqual(['e-2']);
    expect(queueKeys()).toEqual([
      `${EVENT_QUEUE_KEY_PREFIX}consumer-a:e-1`,
      `${EVENT_QUEUE_KEY_PREFIX}consumer-b:e-2`,
    ]);
    // 새로고침 뒤 새 저장소 객체도 같은 큐를 읽는다.
    expect(
      createStore()
        .read('consumer-a')
        .map((event) => event.id),
    ).toEqual(['e-1']);
  });

  it('ROC-52: 넣은 순서대로 읽는다', () => {
    const store = createStore();

    ['e-3', 'e-1', 'e-2'].forEach((id) => store.append('consumer-a', [makeEvent(id)]));

    expect(store.read('consumer-a').map((event) => event.id)).toEqual(['e-3', 'e-1', 'e-2']);
  });

  it('ROC-52: 보낸 이벤트는 그 이벤트 키만 지운다', () => {
    const store = createStore();
    store.append('consumer-a', [makeEvent('e-1'), makeEvent('e-2')]);

    store.remove('consumer-a', new Set(['e-1']));
    expect(store.read('consumer-a').map((event) => event.id)).toEqual(['e-2']);
    expect(queueKeys()).toEqual([`${EVENT_QUEUE_KEY_PREFIX}consumer-a:e-2`]);

    store.remove('consumer-a', new Set(['e-2']));
    expect(queueKeys()).toEqual([]);
  });

  it('ROC-52: clear는 그 계정의 큐만 비운다', () => {
    const store = createStore();
    store.append('consumer-a', [makeEvent('e-1')]);
    store.append('consumer-b', [makeEvent('e-2')]);

    store.clear('consumer-a');

    expect(store.read('consumer-a')).toEqual([]);
    expect(store.read('consumer-b').map((event) => event.id)).toEqual(['e-2']);
  });

  it('ROC-52: 같은 계정의 다른 탭이 넣은 이벤트는 이 탭이 보낸 뒤 지워도 남는다(이벤트별 키)', () => {
    const tabA = new TabStorageCopy();
    const tabB = new TabStorageCopy();
    const storeA = createStore(() => tabA);
    const storeB = createStore(() => tabB);
    storeA.append('consumer-a', [makeEvent('from-a')]);
    tabB.syncFrom(tabA);

    // 두 탭이 서로의 변경을 아직 못 본 채 동시에 쓴다: B는 새 이벤트를 넣고, A는 보낸 이벤트를 지운다.
    storeB.append('consumer-a', [makeEvent('from-b')]);
    storeA.remove('consumer-a', new Set(['from-a']));
    tabA.syncFrom(tabB);
    tabB.syncFrom(tabA);

    expect(storeA.read('consumer-a').map((event) => event.id)).toEqual(['from-b']);
    expect(storeB.read('consumer-a').map((event) => event.id)).toEqual(['from-b']);
  });

  it(`ROC-52: 큐는 계정당 최대 ${MAX_QUEUED_EVENTS}건이고 넘치면 오래된 것부터 저장소에서도 지운다`, () => {
    const store = createStore();
    const events = Array.from({ length: MAX_QUEUED_EVENTS + 3 }, (_, index) =>
      makeEvent(`e-${index}`),
    );

    store.append('consumer-a', events);

    const queued = store.read('consumer-a');
    expect(queued).toHaveLength(MAX_QUEUED_EVENTS);
    expect(queued[0].id).toBe('e-3');
    expect(queued.at(-1)?.id).toBe(`e-${MAX_QUEUED_EVENTS + 2}`);
    expect(queueKeys()).toHaveLength(MAX_QUEUED_EVENTS);
    expect(window.localStorage.getItem(`${EVENT_QUEUE_KEY_PREFIX}consumer-a:e-0`)).toBeNull();
  });

  it('ROC-76: 한도를 넘으면 오래된 impression부터 지우고 product_view·cart_add는 남긴다', () => {
    const store = createStore();
    const at = (index: number) => new Date(NOW + index).toISOString();
    // 가장 오래된 것이 product_view·cart_add여도 impression이 있으면 impression부터 지운다.
    const events = [
      makeEvent('view-old', at(0), 'product_view'),
      makeEvent('cart-old', at(1), 'cart_add'),
      ...Array.from({ length: MAX_QUEUED_EVENTS - 1 }, (_, index) =>
        makeEvent(`imp-${index}`, at(2 + index), 'impression'),
      ),
      makeEvent('view-new', at(1000), 'product_view'),
      makeEvent('cart-new', at(1001), 'cart_add'),
    ];

    store.append('consumer-a', events);

    const ids = store.read('consumer-a').map((event) => event.id);
    expect(ids).toHaveLength(MAX_QUEUED_EVENTS);
    expect(ids).toEqual(
      expect.arrayContaining(['view-old', 'cart-old', 'view-new', 'cart-new', 'imp-3']),
    );
    // 넘친 3건은 impression 중 가장 오래된 셋이다.
    expect(ids).not.toContain('imp-0');
    expect(ids).not.toContain('imp-1');
    expect(ids).not.toContain('imp-2');
    expect(window.localStorage.getItem(`${EVENT_QUEUE_KEY_PREFIX}consumer-a:imp-0`)).toBeNull();
  });

  it('ROC-76: 넘친 건수가 impression 수보다 많을 때만 다른 이벤트를 오래된 순서로 지운다', () => {
    const store = createStore();
    const at = (index: number) => new Date(NOW + index).toISOString();
    const events = [
      makeEvent('view-0', at(0), 'product_view'),
      makeEvent('imp-0', at(1), 'impression'),
      makeEvent('cart-0', at(2), 'cart_add'),
      ...Array.from({ length: MAX_QUEUED_EVENTS }, (_, index) =>
        makeEvent(`view-${index + 1}`, at(3 + index), 'product_view'),
      ),
    ];

    store.append('consumer-a', events);

    const ids = store.read('consumer-a').map((event) => event.id);
    expect(ids).toHaveLength(MAX_QUEUED_EVENTS);
    // 3건이 넘쳤다. impression 1건을 먼저 지우고, 남은 2건은 오래된 product_view·cart_add 순이다.
    expect(ids).not.toContain('imp-0');
    expect(ids).not.toContain('view-0');
    expect(ids).not.toContain('cart-0');
    expect(ids).toContain('view-1');
  });

  it('ROC-52: 발생한 지 7일이 지난 이벤트는 버리고 저장소에서도 지운다', () => {
    const store = createStore();
    const expired = new Date(NOW - MAX_EVENT_AGE_MS - 1).toISOString();
    const fresh = new Date(NOW - MAX_EVENT_AGE_MS + 1000).toISOString();

    store.append('consumer-a', [makeEvent('old', expired), makeEvent('fresh', fresh)]);

    expect(store.read('consumer-a').map((event) => event.id)).toEqual(['fresh']);
    expect(queueKeys()).toEqual([`${EVENT_QUEUE_KEY_PREFIX}consumer-a:fresh`]);
  });

  it('ROC-52: 저장된 값이 깨졌거나 모양이 틀린 항목은 무시하고 지운다', () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    const store = createStore();
    store.append('consumer-a', [makeEvent('ok')]);
    window.localStorage.setItem(`${EVENT_QUEUE_KEY_PREFIX}consumer-a:broken`, '{not json');
    window.localStorage.setItem(
      `${EVENT_QUEUE_KEY_PREFIX}consumer-a:bad`,
      JSON.stringify({ event: { ...makeEvent('bad'), eventType: 'x' }, order: 1 }),
    );

    expect(
      createStore()
        .read('consumer-a')
        .map((event) => event.id),
    ).toEqual(['ok']);
    expect(queueKeys()).toEqual([`${EVENT_QUEUE_KEY_PREFIX}consumer-a:ok`]);
  });

  it('ROC-52: 배포 전 형식(계정 하나에 키 하나)의 값은 읽지 않는다', () => {
    window.localStorage.setItem(
      `${EVENT_QUEUE_KEY_PREFIX}consumer-a`,
      JSON.stringify([makeEvent('legacy')]),
    );

    expect(createStore().read('consumer-a')).toEqual([]);
  });

  it('ROC-52: localStorage에 쓰지 못하면(용량 초과) 메모리에 두고 계속 읽고 지울 수 있다', () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    const setItem = vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new DOMException('quota', 'QuotaExceededError');
    });
    const store = createStore();

    expect(() => store.append('consumer-a', [makeEvent('e-1'), makeEvent('e-2')])).not.toThrow();
    expect(store.read('consumer-a').map((event) => event.id)).toEqual(['e-1', 'e-2']);

    store.remove('consumer-a', new Set(['e-1']));
    expect(store.read('consumer-a').map((event) => event.id)).toEqual(['e-2']);

    // 다시 쓸 수 있게 되면 메모리에만 있던 이벤트를 이벤트별 키로 옮긴다.
    setItem.mockRestore();
    expect(store.read('consumer-a').map((event) => event.id)).toEqual(['e-2']);
    expect(queueKeys()).toEqual([`${EVENT_QUEUE_KEY_PREFIX}consumer-a:e-2`]);
    expect(
      createStore()
        .read('consumer-a')
        .map((event) => event.id),
    ).toEqual(['e-2']);
  });

  it('ROC-52: 메모리에서 저장소로 옮길 때 다른 탭이 그사이 넣은 이벤트를 덮어쓰지 않는다', () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    const tabA = new TabStorageCopy();
    let isFull = true;
    const realSetItem = tabA.setItem.bind(tabA);
    tabA.setItem = (key, value) => {
      if (isFull) throw new DOMException('quota', 'QuotaExceededError');
      realSetItem(key, value);
    };
    const tabB = new TabStorageCopy();
    const storeA = createStore(() => tabA);
    storeA.append('consumer-a', [makeEvent('memory-a')]);
    createStore(() => tabB).append('consumer-a', [makeEvent('from-b')]);
    tabA.syncFrom(tabB);

    isFull = false;
    const ids = storeA.read('consumer-a').map((event) => event.id);

    expect(ids.sort()).toEqual(['from-b', 'memory-a']);
    expect(queueKeys(tabA)).toEqual([
      `${EVENT_QUEUE_KEY_PREFIX}consumer-a:from-b`,
      `${EVENT_QUEUE_KEY_PREFIX}consumer-a:memory-a`,
    ]);
  });

  it('ROC-52: localStorage에 접근할 수 없으면(사생활 보호 모드) 메모리에만 둔다', () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    const store = createStore(() => {
      throw new DOMException('denied', 'SecurityError');
    });

    expect(() => store.append('consumer-a', [makeEvent('e-1')])).not.toThrow();
    expect(store.read('consumer-a').map((event) => event.id)).toEqual(['e-1']);
    expect(store.read('consumer-b')).toEqual([]);
  });
});
