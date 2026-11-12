import {
  countCodePoints,
  WORLD_CUP_CANDIDATE_COUNT,
  WORLD_CUP_DESCRIPTION_MAX_LENGTH,
  WORLD_CUP_TITLE_MAX_LENGTH,
} from '../../api/companyWorldCupRules';
import type { CompanyWorldCupCandidate } from '../../api/companyWorldCups';
import { hasFinalConsonant } from '../../utils/koreanParticle';

/*
 * 기업 상품 월드컵 만들기 폼(FR-044, ROC-285)의 순수 규칙. 후보는 정확히 8개(8강 고정, 공통 ADR-070)다.
 * 계산할 수 있는 값(고른 수·막는 이유)은 상태로 두지 않고 고른 id와 제목에서 구한다.
 */

export interface WorldCupSelectionSummary {
  /** 고른 후보 수(받은 후보 목록에 있는 것만). */
  total: number;
  ownCount: number;
  existingCount: number;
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
  };
}

/** 등록을 막는 이유. 안내는 앞에 있는 것 하나만 보인다. */
export type WorldCupFormIssue = 'tooFew' | 'noOwn' | 'tooLong' | 'noTitle';

/** 막는 이유별 안내 문구. 8개 고정이라 tooFew는 "후보를 8개 선택하세요."다(요구사항 §8의 "8개 이상"을 ADR-070이 8개로 좁혔다). */
export const WORLD_CUP_FORM_ISSUE_MESSAGE: Record<WorldCupFormIssue, string> = {
  tooFew: `후보를 ${WORLD_CUP_CANDIDATE_COUNT}개 선택하세요.`,
  noOwn: '우리 회사 상품을 1개 이상 선택하세요.',
  tooLong: '제목·소개가 카드에 2줄을 넘어요.',
  noTitle: '제목을 입력하세요.',
};

/** 제목·소개 입력칸 아래 글자 수 안내. 넘으면 오류 문구가 대신 보이고(입력은 자르지 않는다) 입력칸이 오류 상태가 된다. */
export interface LengthGuide {
  /** 글자 수 표시. 예: "12 / 30자" */
  helperText: string;
  /** 넘었을 때의 오류 문구. 예: "카드에 2줄까지 보여요. 9자를 줄여 주세요. (39 / 30자)". 넘지 않았으면 undefined */
  errorMessage: string | undefined;
}

/**
 * 제목·소개 글자 수 안내(Figma 상품 월드컵 만들기 (기업) · 기본 174:4933, 글자 수 초과 731:6376).
 * 한도는 소비자 목록 카드에서 2줄을 넘지 않는 길이다(공통 ADR-070 결정 11). 세는 방식은 앞뒤 공백 제외, 공백 포함, 코드 포인트 단위다.
 */
export function describeLength(text: string, maxLength: number): LengthGuide {
  const count = countCodePoints(text);
  const over = count - maxLength;
  return {
    helperText: `${count} / ${maxLength}자`,
    errorMessage:
      over > 0
        ? `카드에 2줄까지 보여요. ${over}자를 줄여 주세요. (${count} / ${maxLength}자)`
        : undefined,
  };
}

/** 제목이나 소개가 카드에 2줄까지 보이는 글자 수를 넘었는지. */
export function isTooLong(title: string, description: string): boolean {
  return (
    countCodePoints(title) > WORLD_CUP_TITLE_MAX_LENGTH ||
    countCodePoints(description) > WORLD_CUP_DESCRIPTION_MAX_LENGTH
  );
}

/** 등록할 수 없는 이유 하나. 등록할 수 있으면 undefined. 후보 → 우리 회사 상품 → 글자 수 → 제목 순으로 본다. */
export function findWorldCupFormIssue(
  title: string,
  summary: WorldCupSelectionSummary,
  description: string,
): WorldCupFormIssue | undefined {
  if (summary.total !== WORLD_CUP_CANDIDATE_COUNT) return 'tooFew';
  if (summary.ownCount < 1) return 'noOwn';
  if (isTooLong(title, description)) return 'tooLong';
  if (!title.trim()) return 'noTitle';
  return undefined;
}

/** 고른 후보를 바꾼다. 고르지 않은 후보는 뒤에 더하고(이미 8개면 그대로), 고른 후보는 뺀다. */
export function toggleCandidate(selectedIds: readonly string[], id: string): string[] {
  if (selectedIds.includes(id)) return selectedIds.filter((selectedId) => selectedId !== id);
  if (selectedIds.length >= WORLD_CUP_CANDIDATE_COUNT) return [...selectedIds];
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
