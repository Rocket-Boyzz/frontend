import { describe, expect, it } from 'vitest';
import type { CompanyWorldCupCandidate } from '../../api/companyWorldCups';
import {
  findWorldCupFormIssue,
  formatMonthDay,
  quoteTitleWithObjectParticle,
  formatSelectionLabel,
  summarizeSelection,
  toggleCandidate,
  WORLD_CUP_FORM_ISSUE_MESSAGE,
} from './companyWorldCupForm';

/*
 * TC 시나리오 없음: ROC-285 — 월드컵 후보를 8개 이상 골라야 하고(요구사항 §8), 제목이 있어야 등록할 수 있다.
 * 후보 수 규칙(상한 16, 우리 회사 상품 1개 이상, 대진 크기)은 목업 규칙이다(api/companyWorldCups.ts).
 */

function candidates(ownCount: number, existingCount: number): CompanyWorldCupCandidate[] {
  return [
    ...Array.from({ length: ownCount }, (_, index) => ({
      id: `own-${index}`,
      name: `자사 ${index}`,
      kind: 'own' as const,
    })),
    ...Array.from({ length: existingCount }, (_, index) => ({
      id: `existing-${index}`,
      name: `기존 ${index}`,
      kind: 'existing' as const,
    })),
  ];
}

function ids(ownCount: number, existingCount: number): string[] {
  return candidates(ownCount, existingCount).map(({ id }) => id);
}

describe('summarizeSelection', () => {
  it('ROC-285: 고른 후보를 우리 회사·기존 상품으로 나눠 세고 대진 크기를 구한다', () => {
    expect(summarizeSelection(candidates(4, 12), ids(2, 6))).toEqual({
      total: 8,
      ownCount: 2,
      existingCount: 6,
      roundSize: 8,
    });
  });

  it.each([
    [7, 0],
    [8, 8],
    [9, 8],
    [15, 8],
    [16, 16],
  ])('ROC-285: 후보 %i개의 대진 크기는 %i강이다(8개 미만은 0)', (count, roundSize) => {
    const summary = summarizeSelection(candidates(4, 12), ids(4, 12).slice(0, count));
    expect(summary.total).toBe(count);
    expect(summary.roundSize).toBe(roundSize);
  });

  it('ROC-285: 목록에 없는 id는 세지 않는다(다시 받은 후보에서 사라진 상품)', () => {
    expect(summarizeSelection(candidates(1, 1), ['own-0', 'gone']).total).toBe(1);
  });
});

describe('findWorldCupFormIssue', () => {
  const summary = (own: number, existing: number) =>
    summarizeSelection(candidates(4, 12), ids(own, existing));

  it('ROC-285: 후보가 8개 미만이면 후보 부족이 제목보다 먼저다', () => {
    expect(findWorldCupFormIssue('', summary(2, 5))).toBe('tooFew');
    expect(WORLD_CUP_FORM_ISSUE_MESSAGE.tooFew).toBe('후보를 8개 이상 선택하세요.');
  });

  it('ROC-285: 후보가 8개여도 우리 회사 상품이 없으면 등록할 수 없다', () => {
    expect(findWorldCupFormIssue('제목', summary(0, 8))).toBe('noOwn');
  });

  it.each(['', '   '])('ROC-285: 후보가 충분해도 제목이 "%s"이면 등록할 수 없다', (title) => {
    expect(findWorldCupFormIssue(title, summary(2, 6))).toBe('noTitle');
  });

  it('ROC-285: 후보 8개 이상·우리 회사 상품 1개 이상·제목이 있으면 막을 이유가 없다', () => {
    expect(findWorldCupFormIssue('가온식품 면 요리 8강', summary(2, 6))).toBeUndefined();
  });
});

describe('toggleCandidate', () => {
  it('ROC-285: 고르지 않은 후보는 뒤에 더하고, 고른 후보는 뺀다', () => {
    expect(toggleCandidate(['a'], 'b')).toEqual(['a', 'b']);
    expect(toggleCandidate(['a', 'b'], 'a')).toEqual(['b']);
  });

  it('ROC-285: 후보가 16개면 더 고르지 못하지만 고른 후보는 뺄 수 있다', () => {
    const full = ids(4, 12);
    expect(toggleCandidate(full, 'extra')).toEqual(full);
    expect(toggleCandidate(full, 'own-0')).toHaveLength(15);
  });
});

describe('formatSelectionLabel', () => {
  it('ROC-285: "선택 8개 (우리 회사 2 · 기존 6)" 꼴로 쓴다(Figma 174:4971)', () => {
    expect(formatSelectionLabel(summarizeSelection(candidates(4, 12), ids(2, 6)))).toBe(
      '선택 8개 (우리 회사 2 · 기존 6)',
    );
  });
});

describe('formatMonthDay', () => {
  it('ROC-285: 등록 시각을 Asia/Seoul 기준 "월.일"로 쓴다(Figma "10.25 등록")', () => {
    expect(formatMonthDay('2026-10-25T01:00:00Z')).toBe('10.25');
    // UTC로는 10월 24일이지만 서울은 25일 오전 9시다.
    expect(formatMonthDay('2026-10-24T15:30:00Z')).toBe('10.25');
    expect(formatMonthDay('2026-01-05T00:00:00Z')).toBe('01.05');
  });
});

describe('quoteTitleWithObjectParticle', () => {
  it('ROC-285: 제목을 따옴표로 묶고 마지막 글자 받침에 맞춰 을·를을 붙인다', () => {
    expect(quoteTitleWithObjectParticle('가온식품 라면 8강')).toBe('‘가온식품 라면 8강’을');
    expect(quoteTitleWithObjectParticle('새우 버거')).toBe('‘새우 버거’를');
  });
});
