import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  createImpressionRecord,
  IMPRESSION_RECORD_KEY_PREFIX,
  toConditionKey,
} from './impressionRecord';

const SCOPE = { consumerId: 'consumer-a', screen: 'shop', condition: 'c1' };

function createRecord(getStorage: () => Storage = () => window.sessionStorage) {
  return createImpressionRecord({ getStorage });
}

beforeEach(() => {
  window.sessionStorage.clear();
});

afterEach(() => {
  window.sessionStorage.clear();
  vi.restoreAllMocks();
});

describe('노출 보낸 기록 (ROC-76)', () => {
  it('ROC-76: 아직 기록하지 않은 상품은 모두 돌려주고, 기록한 상품은 빼고 돌려준다', () => {
    const record = createRecord();

    expect(record.filterUnsent(SCOPE, ['p-1', 'p-2'])).toEqual(['p-1', 'p-2']);
    record.markSent(SCOPE, ['p-1', 'p-2']);

    expect(record.filterUnsent(SCOPE, ['p-1', 'p-2', 'p-3'])).toEqual(['p-3']);
  });

  it('ROC-76: 같은 상품 id가 여러 번 들어와도 한 번만 돌려준다', () => {
    const record = createRecord();

    expect(record.filterUnsent(SCOPE, ['p-1', 'p-1', 'p-2'])).toEqual(['p-1', 'p-2']);
  });

  it('ROC-76: 화면·목록 조건·계정이 다르면 따로 센다', () => {
    const record = createRecord();
    record.markSent(SCOPE, ['p-1']);

    expect(record.filterUnsent({ ...SCOPE, condition: 'c2' }, ['p-1'])).toEqual(['p-1']);
    expect(record.filterUnsent({ ...SCOPE, screen: 'home' }, ['p-1'])).toEqual(['p-1']);
    expect(record.filterUnsent({ ...SCOPE, consumerId: 'consumer-b' }, ['p-1'])).toEqual(['p-1']);
    expect(record.filterUnsent(SCOPE, ['p-1'])).toEqual([]);
  });

  it('ROC-76: 기록은 sessionStorage에 두어, 새로고침(새 기록 객체)해도 다시 세지 않는다', () => {
    createRecord().markSent(SCOPE, ['p-1']);

    expect(createRecord().filterUnsent(SCOPE, ['p-1', 'p-2'])).toEqual(['p-2']);
    expect(
      Object.keys(window.sessionStorage).filter((key) =>
        key.startsWith(IMPRESSION_RECORD_KEY_PREFIX),
      ),
    ).toHaveLength(1);
  });

  it('ROC-76: 탭을 닫았다 열면(sessionStorage가 비면) 다시 센다', () => {
    createRecord().markSent(SCOPE, ['p-1']);
    window.sessionStorage.clear();

    expect(createRecord().filterUnsent(SCOPE, ['p-1'])).toEqual(['p-1']);
  });

  it('ROC-76: 깨진 저장 값은 기록 없음으로 보고 다시 쓴다', () => {
    const key = `${IMPRESSION_RECORD_KEY_PREFIX}consumer-a:shop:c1`;
    window.sessionStorage.setItem(key, '{깨짐');
    const record = createRecord();

    expect(record.filterUnsent(SCOPE, ['p-1'])).toEqual(['p-1']);
    record.markSent(SCOPE, ['p-1']);
    expect(createRecord().filterUnsent(SCOPE, ['p-1'])).toEqual([]);
  });

  it('ROC-76: sessionStorage에 접근할 수 없으면 메모리에 기록해 같은 화면 안에서는 다시 세지 않는다', () => {
    const record = createRecord(() => {
      throw new DOMException('blocked', 'SecurityError');
    });

    record.markSent(SCOPE, ['p-1']);

    expect(record.filterUnsent(SCOPE, ['p-1', 'p-2'])).toEqual(['p-2']);
  });

  it('ROC-76: sessionStorage에 쓰지 못해도(용량 초과) 메모리 기록으로 다시 세지 않는다', () => {
    const storage = window.sessionStorage;
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new DOMException('full', 'QuotaExceededError');
    });
    const record = createRecord(() => storage);

    record.markSent(SCOPE, ['p-1']);

    expect(record.filterUnsent(SCOPE, ['p-1'])).toEqual([]);
  });
});

describe('toConditionKey (ROC-76)', () => {
  it('ROC-76: 같은 조건이면 속성 순서가 달라도 같은 키다', () => {
    expect(toConditionKey({ categoryId: 3, keyword: '라면' })).toBe(
      toConditionKey({ keyword: '라면', categoryId: 3 }),
    );
  });

  it('ROC-76: 조건 값이 다르면 다른 키이고, 없는 값(null)과 빈 문자열도 구분한다', () => {
    const keys = [
      toConditionKey({ categoryId: null, keyword: '' }),
      toConditionKey({ categoryId: 3, keyword: '' }),
      toConditionKey({ categoryId: null, keyword: '라면' }),
      toConditionKey({ categoryId: 3, keyword: '라면' }),
    ];

    expect(new Set(keys).size).toBe(4);
  });
});
