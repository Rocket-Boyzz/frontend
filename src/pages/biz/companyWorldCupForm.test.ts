import { describe, expect, it } from 'vitest';
import type { CompanyWorldCupCandidate } from '../../api/companyWorldCups';
import {
  describeLength,
  findWorldCupFormIssue,
  isTooLong,
  formatMonthDay,
  quoteTitleWithObjectParticle,
  formatSelectionLabel,
  summarizeSelection,
  toggleCandidate,
  WORLD_CUP_FORM_ISSUE_MESSAGE,
} from './companyWorldCupForm';

/*
 * TC 시나리오 없음: ROC-285·ROC-297 — 월드컵 후보를 정확히 8개 골라야 하고(공통 ADR-070 결정 4), 제목이 있어야 등록할 수 있다.
 * 우리 회사 상품 1개 이상은 ADR-070 결정 6이다.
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
  it('ROC-285: 고른 후보를 우리 회사·기존 상품으로 나눠 센다', () => {
    expect(summarizeSelection(candidates(4, 12), ids(2, 6))).toEqual({
      total: 8,
      ownCount: 2,
      existingCount: 6,
    });
  });

  it('ROC-285: 목록에 없는 id는 세지 않는다(다시 받은 후보에서 사라진 상품)', () => {
    expect(summarizeSelection(candidates(1, 1), ['own-0', 'gone']).total).toBe(1);
  });
});

describe('findWorldCupFormIssue', () => {
  const summary = (own: number, existing: number) =>
    summarizeSelection(candidates(4, 12), ids(own, existing));

  it('ROC-297: 후보가 8개가 아니면 후보 부족이 제목보다 먼저고, 안내는 "후보를 8개 선택하세요."다', () => {
    expect(findWorldCupFormIssue('', summary(2, 5), '')).toBe('tooFew');
    expect(WORLD_CUP_FORM_ISSUE_MESSAGE.tooFew).toBe('후보를 8개 선택하세요.');
  });

  it('ROC-285: 후보가 8개여도 우리 회사 상품이 없으면 등록할 수 없다', () => {
    expect(findWorldCupFormIssue('제목', summary(0, 8), '')).toBe('noOwn');
  });

  it.each(['', '   '])('ROC-285: 후보가 충분해도 제목이 "%s"이면 등록할 수 없다', (title) => {
    expect(findWorldCupFormIssue(title, summary(2, 6), '')).toBe('noTitle');
  });

  it('ROC-285: 후보 8개·우리 회사 상품 1개 이상·제목이 있으면 막을 이유가 없다', () => {
    expect(findWorldCupFormIssue('가온식품 면 요리 8강', summary(2, 6), '')).toBeUndefined();
  });
});

describe('toggleCandidate', () => {
  it('ROC-285: 고르지 않은 후보는 뒤에 더하고, 고른 후보는 뺀다', () => {
    expect(toggleCandidate(['a'], 'b')).toEqual(['a', 'b']);
    expect(toggleCandidate(['a', 'b'], 'a')).toEqual(['b']);
  });

  it('ROC-297: 후보가 8개면 더 고르지 못하지만 고른 후보는 뺄 수 있다', () => {
    const full = ids(2, 6);
    expect(toggleCandidate(full, 'extra')).toEqual(full);
    expect(toggleCandidate(full, 'own-0')).toHaveLength(7);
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

describe('describeLength', () => {
  it('ROC-297: 한도 안이면 "n / 한도자"만 보이고 오류 문구는 없다', () => {
    expect(describeLength('가온식품 면 요리 8강', 30)).toEqual({
      helperText: '12 / 30자',
      errorMessage: undefined,
    });
    expect(describeLength('가'.repeat(30), 30).errorMessage).toBeUndefined();
  });

  it('ROC-297: 넘으면 "카드에 2줄까지 보여요. n자를 줄여 주세요. (m / 한도자)"를 준다', () => {
    expect(describeLength('가'.repeat(39), 30)).toEqual({
      helperText: '39 / 30자',
      errorMessage: '카드에 2줄까지 보여요. 9자를 줄여 주세요. (39 / 30자)',
    });
  });

  it('ROC-297: 앞뒤 공백은 세지 않고 이모지는 한 글자로 센다', () => {
    expect(describeLength(`  ${'🍜'.repeat(30)}  `, 30).errorMessage).toBeUndefined();
    expect(describeLength('🍜'.repeat(31), 30).errorMessage).toContain('1자를');
  });
});

describe('isTooLong · findWorldCupFormIssue의 글자 수 검사', () => {
  const full = summarizeSelection(candidates(4, 12), ids(2, 6));

  it('ROC-297: 제목 30자·소개 40자까지는 넘지 않고, 하나라도 넘으면 넘은 것이다', () => {
    expect(isTooLong('가'.repeat(30), '나'.repeat(40))).toBe(false);
    expect(isTooLong('가'.repeat(31), '')).toBe(true);
    expect(isTooLong('제목', '나'.repeat(41))).toBe(true);
  });

  it('ROC-297: 후보·우리 회사 상품 다음, 제목 없음보다 먼저 글자 수 초과를 막는 이유로 든다', () => {
    expect(findWorldCupFormIssue('가'.repeat(31), full, '')).toBe('tooLong');
    expect(findWorldCupFormIssue('제목', full, '나'.repeat(41))).toBe('tooLong');
    expect(WORLD_CUP_FORM_ISSUE_MESSAGE.tooLong).toBe('제목·소개가 카드에 2줄을 넘어요.');
    // 후보가 모자라면 그 이유가 먼저다.
    expect(
      findWorldCupFormIssue('가'.repeat(31), summarizeSelection(candidates(4, 12), []), ''),
    ).toBe('tooFew');
    expect(findWorldCupFormIssue('제목', full, '나'.repeat(40))).toBeUndefined();
  });
});
