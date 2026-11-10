import { afterEach, describe, expect, it, vi } from 'vitest';
import { createUuidV4 } from './uuid';

const UUID_V4_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe('uuid v4 만들기 (ROC-52)', () => {
  it('ROC-52: crypto.randomUUID가 있으면 그 값을 쓴다', () => {
    vi.spyOn(crypto, 'randomUUID').mockReturnValue('3f6b2c1e-8a4d-4f7e-9b21-5c0d7e8a1f42');

    expect(createUuidV4()).toBe('3f6b2c1e-8a4d-4f7e-9b21-5c0d7e8a1f42');
  });

  it('ROC-52: crypto.randomUUID가 없으면(HTTP) getRandomValues로 버전 4·variant 비트를 맞춘 소문자 uuid를 만든다', () => {
    const getRandomValues = crypto.getRandomValues.bind(crypto);
    vi.stubGlobal('crypto', { getRandomValues });

    const ids = Array.from({ length: 200 }, () => createUuidV4());

    ids.forEach((id) => expect(id).toMatch(UUID_V4_PATTERN));
    expect(new Set(ids).size).toBe(ids.length);
  });

  it('ROC-52: 무작위 바이트가 모두 0xff여도 버전·variant 자리는 규격대로다', () => {
    vi.stubGlobal('crypto', {
      getRandomValues: (bytes: Uint8Array) => bytes.fill(0xff),
    });

    expect(createUuidV4()).toBe('ffffffff-ffff-4fff-bfff-ffffffffffff');
  });
});
