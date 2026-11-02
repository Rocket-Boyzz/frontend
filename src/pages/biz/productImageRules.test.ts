import { describe, expect, it } from 'vitest';
import {
  formatByteSize,
  IMAGE_MAX_BYTES,
  imageSelectionErrorMessage,
  validateImageFile,
} from './productImageRules';

function fileOf(type: string, size: number, name = 'image') {
  return { name, type, size };
}

describe('ROC-45 대표 이미지 선택 규칙', () => {
  it.each(['image/jpeg', 'image/png', 'image/webp'])('%s 는 올릴 수 있다', (type) => {
    expect(validateImageFile(fileOf(type, 1024))).toBeNull();
  });

  it.each(['image/gif', 'image/heic', 'application/pdf', ''])('%s 형식은 막는다', (type) => {
    expect(validateImageFile(fileOf(type, 1024))).toBe('type');
  });

  it('최대 5MB까지 받고 넘으면 막는다', () => {
    expect(IMAGE_MAX_BYTES).toBe(5 * 1024 * 1024);
    expect(validateImageFile(fileOf('image/png', IMAGE_MAX_BYTES))).toBeNull();
    expect(validateImageFile(fileOf('image/png', IMAGE_MAX_BYTES + 1))).toBe('size');
  });

  it('형식과 크기가 모두 맞지 않으면 크기를 먼저 알린다(백엔드 검사 순서)', () => {
    expect(validateImageFile(fileOf('image/gif', IMAGE_MAX_BYTES + 1))).toBe('size');
  });

  it('위반 사유·허용 형식·최대 크기를 문구로 알린다', () => {
    expect(imageSelectionErrorMessage('type')).toBe(
      'JPG·PNG·WebP 이미지만 올릴 수 있어요. 다른 이미지를 선택해 주세요.',
    );
    expect(imageSelectionErrorMessage('size')).toBe(
      '이미지는 최대 5MB까지 올릴 수 있어요. 다른 이미지를 선택해 주세요.',
    );
  });

  it.each([
    [2_202_009, '2.1MB'],
    [5 * 1024 * 1024, '5MB'],
    [512 * 1024, '512KB'],
    [300, '1KB'],
  ])('%d 바이트를 %s 로 보인다', (bytes, text) => {
    expect(formatByteSize(bytes)).toBe(text);
  });
});
