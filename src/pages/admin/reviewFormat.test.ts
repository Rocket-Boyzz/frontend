import { describe, expect, it } from 'vitest';
import {
  categoryPath,
  formatImageInfo,
  formatReviewDate,
  formatReviewDateTime,
  priceReferenceSummary,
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

describe('ROC-183 테스트 가격 가격 참고(중앙값·25~75% 구간, ADR-035)', () => {
  const STATS = {
    categoryId: 201,
    status: 'ok',
    sampleCount: 12,
    medianPrice: 4200,
    p25Price: 2500,
    p75Price: 6900,
    methodVersion: 'v1-per100-median-iqr',
    amountUnit: 'g',
    computedAt: '2026-10-27T00:00:00Z',
  } as const;

  it('Figma 143:221처럼 중앙값·중앙값 대비 차이·25~75% 구간을 쓴다', () => {
    expect(priceReferenceSummary(3900, STATS)).toBe(
      '같은 소분류 중앙값 4,200원 (−7.1%, 25~75% 2,500~6,900원)',
    );
  });

  it('중앙값보다 높으면 +, 같으면 ±로 쓴다', () => {
    expect(priceReferenceSummary(4900, STATS)).toBe(
      '같은 소분류 중앙값 4,200원 (+16.7%, 25~75% 2,500~6,900원)',
    );
    expect(priceReferenceSummary(4200, STATS)).toMatch(/\(±0\.0%, /);
  });

  it('차이는 절댓값 기준으로 반올림해 위·아래가 대칭이다(0.05%p 경계)', () => {
    const median4000 = { ...STATS, medianPrice: 4000 };
    expect(priceReferenceSummary(3950, median4000)).toMatch(/\(−1\.3%, /);
    expect(priceReferenceSummary(4050, median4000)).toMatch(/\(\+1\.3%, /);
  });

  it('중앙값과 거의 같으면(0.05% 미만) ±0.0%로 쓴다', () => {
    expect(priceReferenceSummary(4199, STATS)).toMatch(/\(±0\.0%, /);
    expect(priceReferenceSummary(4201, STATS)).toMatch(/\(±0\.0%, /);
  });
});

describe('ROC-51 분류 경로', () => {
  const node = (id: number, parentCategoryId: number | null, depth: 1 | 2 | 3, name: string) => ({
    id,
    parentCategoryId,
    depth,
    name,
    isOpen: true,
    sortOrder: 1,
    naverCategoryCode: null,
    amountUnit: 'g' as const,
  });
  const CATEGORIES = [
    node(1, null, 1, '가공식품'),
    node(20, 1, 2, '간편조리식품'),
    node(201, 20, 3, '컵밥'),
  ];

  it('소분류 id에서 부모를 따라 "대 > 중 > 소" 경로를 만든다', () => {
    expect(categoryPath(CATEGORIES, 201)).toBe('가공식품 > 간편조리식품 > 컵밥');
  });

  it('분류가 없거나 목록에 없으면 빈 문자열이다(임의 분류를 만들지 않음)', () => {
    expect(categoryPath(CATEGORIES, null)).toBe('');
    expect(categoryPath(CATEGORIES, 999)).toBe('');
    expect(categoryPath(undefined, 201)).toBe('');
  });

  it('부모가 목록에 없으면 찾은 데까지만 잇는다', () => {
    expect(categoryPath([node(201, 20, 3, '컵밥')], 201)).toBe('컵밥');
  });
});
