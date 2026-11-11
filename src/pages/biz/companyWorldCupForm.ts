import {
  MAX_WORLD_CUP_CANDIDATES,
  MIN_WORLD_CUP_CANDIDATES,
  roundSizeForCandidateCount,
} from '../../api/companyWorldCupRules';
import type { CompanyWorldCupCandidate } from '../../api/companyWorldCups';
import { hasFinalConsonant } from '../../utils/koreanParticle';

/*
 * 기업 상품 월드컵 만들기 폼(FR-044, ROC-285)의 순수 규칙. 후보 수 규칙은 목업 규칙이라 api/companyWorldCups.ts를 따른다.
 * 계산할 수 있는 값(고른 수·대진 크기·막는 이유)은 상태로 두지 않고 고른 id와 제목에서 구한다.
 */

export interface WorldCupSelectionSummary {
  /** 고른 후보 수(받은 후보 목록에 있는 것만). */
  total: number;
  ownCount: number;
  existingCount: number;
  /** 대진 크기("8강"의 8). 후보가 8개 미만이면 0이다. */
  roundSize: number;
}

export function summarizeSelection(
  candidates: readonly CompanyWorldCupCandidate[],
  selectedIds: readonly string[],
): WorldCupSelectionSummary {
  const selected = candidates.filter(({ id }) => selectedIds.includes(id));
  const ownCount = selected.filter(({ kind }) => kind === 'own').length;
  return {
    total: selected.length,
    ownCount,
    existingCount: selected.length - ownCount,
    roundSize: roundSizeForCandidateCount(selected.length),
  };
}

/** 등록을 막는 이유. 안내는 앞에 있는 것 하나만 보인다. */
export type WorldCupFormIssue = 'tooFew' | 'noOwn' | 'noTitle';

/** 막는 이유별 안내 문구. tooFew는 요구사항 정의서 §8 원문이다. */
export const WORLD_CUP_FORM_ISSUE_MESSAGE: Record<WorldCupFormIssue, string> = {
  tooFew: `후보를 ${MIN_WORLD_CUP_CANDIDATES}개 이상 선택하세요.`,
  noOwn: '우리 회사 상품을 1개 이상 선택하세요.',
  noTitle: '제목을 입력하세요.',
};

/** 등록할 수 없는 이유 하나. 등록할 수 있으면 undefined. 후보 → 우리 회사 상품 → 제목 순으로 본다. */
export function findWorldCupFormIssue(
  title: string,
  summary: WorldCupSelectionSummary,
): WorldCupFormIssue | undefined {
  if (summary.total < MIN_WORLD_CUP_CANDIDATES) return 'tooFew';
  if (summary.ownCount < 1) return 'noOwn';
  if (!title.trim()) return 'noTitle';
  return undefined;
}

/** 고른 후보를 바꾼다. 고르지 않은 후보는 뒤에 더하고(상한이면 그대로), 고른 후보는 뺀다. */
export function toggleCandidate(selectedIds: readonly string[], id: string): string[] {
  if (selectedIds.includes(id)) return selectedIds.filter((selectedId) => selectedId !== id);
  if (selectedIds.length >= MAX_WORLD_CUP_CANDIDATES) return [...selectedIds];
  return [...selectedIds, id];
}

/** 요약 줄 왼쪽. 예: "선택 8개 (우리 회사 2 · 기존 6)" (Figma 174:4971) */
export function formatSelectionLabel({
  total,
  ownCount,
  existingCount,
}: WorldCupSelectionSummary): string {
  return `선택 ${total}개 (우리 회사 ${ownCount} · 기존 ${existingCount})`;
}

const MONTH_DAY_FORMAT = new Intl.DateTimeFormat('ko-KR', {
  timeZone: 'Asia/Seoul',
  month: '2-digit',
  day: '2-digit',
});

/** 등록 시각을 Asia/Seoul 기준 "월.일"로 쓴다. 예: "10.25" (Figma 174:4997) */
export function formatMonthDay(iso: string): string {
  const parts = MONTH_DAY_FORMAT.formatToParts(new Date(iso));
  const month = parts.find(({ type }) => type === 'month')?.value;
  const day = parts.find(({ type }) => type === 'day')?.value;
  return `${month}.${day}`;
}

/**
 * 월드컵 제목을 따옴표로 묶고 목적격 조사를 붙인다. 예: "‘가온식품 라면 8강’을". 조사는 따옴표가 아니라 제목의 마지막 글자 받침을 따른다.
 * 제목에 "월드컵"이 들어 있어도 문장이 겹치지 않게 문장 쪽에는 "월드컵"을 쓰지 않는다. 한글이 아닌 글자로 끝나면 받침 없음("를")으로 본다.
 */
export function quoteTitleWithObjectParticle(title: string): string {
  return `‘${title}’${hasFinalConsonant(title) ? '을' : '를'}`;
}
