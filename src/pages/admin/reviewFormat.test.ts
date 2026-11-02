import { describe, expect, it } from 'vitest';
import {
  formatImageInfo,
  formatReviewDate,
  formatReviewDateTime,
  REJECT_REASON_MAX_LENGTH,
  reasonLength,
  requestKindLabel,
  validateRejectReason,
} from './reviewFormat';

describe('ROC-50 진열 심사 표시 규칙', () => {
  it('요청일은 Asia/Seoul 기준 "MM.DD HH:mm"(목록)과 "YYYY.MM.DD HH:mm"(상세)으로 보인다', () => {
    expect(formatReviewDate('2026-10-27T01:00:00Z')).toBe('10.27 10:00');
    expect(formatReviewDateTime('2026-10-27T01:00:00Z')).toBe('2026.10.27 10:00');
    expect(formatReviewDate('2026-10-26T15:30:00Z')).toBe('10.27 00:30');
  });

  it('대표 이미지는 형식과 크기만 보인다(px 없음)', () => {
    expect(formatImageInfo({ mimeType: 'image/jpeg', byteSize: 1_887_437 })).toBe('JPG · 1.8MB');
    expect(formatImageInfo({ mimeType: 'image/png', byteSize: 512 * 1024 })).toBe('PNG · 512KB');
    expect(formatImageInfo({ mimeType: 'image/webp', byteSize: 2 * 1024 * 1024 })).toBe(
      'WebP · 2MB',
    );
  });

  it('이전 심사가 있으면 재요청, 없으면 신규 요청이다', () => {
    expect(requestKindLabel(0)).toBe('신규 요청');
    expect(requestKindLabel(1)).toBe('재요청');
  });

  describe('반려 사유', () => {
    it('앞뒤 공백을 지운 뒤 비었으면 required', () => {
      expect(validateRejectReason('   \n ')).toBe('required');
      expect(validateRejectReason(' 효능 표현을 빼 주세요. ')).toBeNull();
    });

    it('코드 포인트 기준 500자를 넘으면 tooLong', () => {
      expect(REJECT_REASON_MAX_LENGTH).toBe(500);
      expect(validateRejectReason('가'.repeat(500))).toBeNull();
      expect(validateRejectReason('가'.repeat(501))).toBe('tooLong');
      // 이모지 하나는 UTF-16 두 칸이지만 한 글자로 센다.
      expect(reasonLength('😀😀')).toBe(2);
      expect(validateRejectReason('😀'.repeat(500))).toBeNull();
    });
  });
});
