import { describe, expect, it } from 'vitest';
import { formatByteSize } from './formatByteSize';

describe('파일 크기 표시', () => {
  it.each([
    [2_202_009, '2.1MB'],
    [5 * 1024 * 1024, '5MB'],
    [512 * 1024, '512KB'],
    [300, '1KB'],
  ])('%d 바이트를 %s 로 보인다', (bytes, text) => {
    expect(formatByteSize(bytes)).toBe(text);
  });
});
