import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { BehaviorEvent } from '../api/events';
import {
  createEventQueueStore,
  EVENT_QUEUE_KEY_PREFIX,
  MAX_EVENT_AGE_MS,
  MAX_QUEUED_EVENTS,
} from './eventQueueStore';

const NOW = Date.parse('2026-10-30T03:00:00.000Z');

function makeEvent(id: string, occurredAt = new Date(NOW).toISOString()): BehaviorEvent {
  return { id, eventType: 'product_view', productId: 'p-1', presentedPrice: 4500, occurredAt };
}

function createStore(getStorage: () => Storage = () => window.localStorage) {
  return createEventQueueStore({ getStorage, now: () => NOW });
}

beforeEach(() => {
  window.localStorage.clear();
});

afterEach(() => {
  window.localStorage.clear();
  vi.restoreAllMocks();
});

describe('행동 이벤트 임시 큐 (ROC-52)', () => {
  it('ROC-52: 소비자 id별 키에 따로 저장해 다른 계정의 큐와 섞이지 않는다', () => {
    const store = createStore();

    store.append('consumer-a', [makeEvent('e-1')]);
    store.append('consumer-b', [makeEvent('e-2')]);

    expect(store.read('consumer-a').map((event) => event.id)).toEqual(['e-1']);
    expect(store.read('consumer-b').map((event) => event.id)).toEqual(['e-2']);
    expect(window.localStorage.getItem(`${EVENT_QUEUE_KEY_PREFIX}consumer-a`)).toContain('e-1');
    expect(window.localStorage.getItem(`${EVENT_QUEUE_KEY_PREFIX}consumer-a`)).not.toContain('e-2');
    // 새로고침 뒤 새 저장소 객체도 같은 큐를 읽는다.
    expect(
      createStore()
        .read('consumer-a')
        .map((event) => event.id),
    ).toEqual(['e-1']);
  });

  it('ROC-52: 보낸 이벤트를 지우고, 큐가 비면 키를 지운다', () => {
    const store = createStore();
    store.append('consumer-a', [makeEvent('e-1'), makeEvent('e-2')]);

    store.remove('consumer-a', new Set(['e-1']));
    expect(store.read('consumer-a').map((event) => event.id)).toEqual(['e-2']);

    store.remove('consumer-a', new Set(['e-2']));
    expect(window.localStorage.getItem(`${EVENT_QUEUE_KEY_PREFIX}consumer-a`)).toBeNull();
  });

  it('ROC-52: clear는 그 계정의 큐만 비운다', () => {
    const store = createStore();
    store.append('consumer-a', [makeEvent('e-1')]);
    store.append('consumer-b', [makeEvent('e-2')]);

    store.clear('consumer-a');

    expect(store.read('consumer-a')).toEqual([]);
    expect(store.read('consumer-b').map((event) => event.id)).toEqual(['e-2']);
  });

  it(`ROC-52: 큐는 계정당 최대 ${MAX_QUEUED_EVENTS}건이고 넘치면 오래된 것부터 버린다`, () => {
    const store = createStore();
    const events = Array.from({ length: MAX_QUEUED_EVENTS + 3 }, (_, index) =>
      makeEvent(`e-${index}`),
    );

    store.append('consumer-a', events);

    const queued = store.read('consumer-a');
    expect(queued).toHaveLength(MAX_QUEUED_EVENTS);
    expect(queued[0].id).toBe('e-3');
    expect(queued.at(-1)?.id).toBe(`e-${MAX_QUEUED_EVENTS + 2}`);
  });

  it('ROC-52: 발생한 지 7일이 지난 이벤트는 버린다', () => {
    const store = createStore();
    const expired = new Date(NOW - MAX_EVENT_AGE_MS - 1).toISOString();
    const fresh = new Date(NOW - MAX_EVENT_AGE_MS + 1000).toISOString();

    store.append('consumer-a', [makeEvent('old', expired), makeEvent('fresh', fresh)]);

    expect(store.read('consumer-a').map((event) => event.id)).toEqual(['fresh']);
  });

  it('ROC-52: 저장된 값이 깨졌거나 모양이 틀린 항목은 무시한다', () => {
    window.localStorage.setItem(`${EVENT_QUEUE_KEY_PREFIX}consumer-a`, '{not json');
    expect(createStore().read('consumer-a')).toEqual([]);

    window.localStorage.setItem(
      `${EVENT_QUEUE_KEY_PREFIX}consumer-a`,
      JSON.stringify([makeEvent('ok'), { id: 1 }, null, { ...makeEvent('bad'), eventType: 'x' }]),
    );
    expect(
      createStore()
        .read('consumer-a')
        .map((event) => event.id),
    ).toEqual(['ok']);
  });

  it('ROC-52: localStorage에 쓰지 못하면(용량 초과) 메모리에 두고 계속 읽고 지울 수 있다', () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new DOMException('quota', 'QuotaExceededError');
    });
    const store = createStore();

    expect(() => store.append('consumer-a', [makeEvent('e-1'), makeEvent('e-2')])).not.toThrow();
    expect(store.read('consumer-a').map((event) => event.id)).toEqual(['e-1', 'e-2']);

    store.remove('consumer-a', new Set(['e-1']));
    expect(store.read('consumer-a').map((event) => event.id)).toEqual(['e-2']);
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
