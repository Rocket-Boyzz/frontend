import { formatPrice } from '../../components/shop/formatPrice';
import { formatByteSize } from '../../utils/formatByteSize';
import { hasFinalConsonant } from '../../utils/koreanParticle';
import { formatSignedPercent } from '../dashboard/dashboardFormat';
import type { ReviewPriceStatsOk } from './reviewPriceTypes';
import type { ReviewImage, ReviewStatus } from './reviewTypes';

/*
 * 진열 심사 화면(SCR-025·026) 표시·입력 규칙(ROC-50).
 * 날짜는 Asia/Seoul 기준(api-convention). 반려 사유 규칙은 backend ADR(2026-11-02 product-review-reject-resubmit)과 같다.
 */

const DATE_PARTS = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'Asia/Seoul',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
  hourCycle: 'h23',
});

function seoulParts(iso: string) {
  const parts = Object.fromEntries(
    DATE_PARTS.formatToParts(new Date(iso)).map((part) => [part.type, part.value]),
  );
  return parts as Record<'year' | 'month' | 'day' | 'hour' | 'minute', string>;
}

/** 목록 요청일. Figma 142:65 "10.27 10:00" */
export function formatReviewDate(iso: string): string {
  const { month, day, hour, minute } = seoulParts(iso);
  return `${month}.${day} ${hour}:${minute}`;
}

/** 상세 요청·처리 시각. Figma 143:166 "2026.10.27 10:00" */
export function formatReviewDateTime(iso: string): string {
  const { year, month, day, hour, minute } = seoulParts(iso);
  return `${year}.${month}.${day} ${hour}:${minute}`;
}

/** 상태 배지 문구(Figma Badge 29:41). 승인은 바로 장보기에 진열되므로 '진열 중' 변형을 쓴다. */
export const REVIEW_STATUS_LABEL: Record<ReviewStatus, string> = {
  pending: '승인 대기',
  approved: '진열 중',
  rejected: '반려',
};

/** 상태 필터 문구. */
export const REVIEW_FILTER_LABEL: Record<ReviewStatus, string> = {
  pending: '승인 대기',
  approved: '승인',
  rejected: '반려',
};

const MIME_LABEL: Record<string, string> = {
  'image/jpeg': 'JPG',
  'image/png': 'PNG',
  'image/webp': 'WebP',
};

/** "JPG · 1.8MB". 백엔드는 가로·세로(px)를 저장하지 않아 형식·크기만 보인다(2026-11-02 결정). */
export function formatImageInfo(image: Pick<ReviewImage, 'mimeType' | 'byteSize'>): string {
  const type = MIME_LABEL[image.mimeType] ?? image.mimeType;
  return `${type} · ${formatByteSize(image.byteSize)}`;
}

/** 이전 심사 기록(history)이 있으면 반려 뒤 다시 보낸 요청이다. */
export function requestKindLabel(previousReviewCount: number): string {
  return previousReviewCount > 0 ? '재요청' : '신규 요청';
}

export const REJECT_REASON_MAX_LENGTH = 500;

/** 반려 사유 글자 수. 백엔드처럼 코드 포인트로 센다(이모지 = 1자). */
export function reasonLength(reason: string): number {
  return Array.from(reason.trim()).length;
}

export type RejectReasonError = 'required' | 'tooLong';

export function validateRejectReason(reason: string): RejectReasonError | null {
  const length = reasonLength(reason);
  if (length === 0) return 'required';
  if (length > REJECT_REASON_MAX_LENGTH) return 'tooLong';
  return null;
}

/**
 * 반려 사유 오류 문구. required는 Figma 143:273, tooLong은 백엔드 400 INVALID_INPUT 메시지를 해요체로 옮겼다.
 */
export const REJECT_REASON_MESSAGES: Record<RejectReasonError, string> = {
  required: '반려 사유를 입력해 주세요. 기업 관리자 페이지에 그대로 보여요.',
  tooLong: `반려 사유는 ${REJECT_REASON_MAX_LENGTH}자 이내로 입력해 주세요.`,
};

/** 주격 조사 이/가. 마지막 글자 받침으로 고른다(한글이 아니면 받침 없음). */
export function subjectParticle(word: string): '이' | '가' {
  return hasFinalConsonant(word) ? '이' : '가';
}

/** 문구 검사 field 이름 → 화면 칸 이름. 키워드는 keywords[0]처럼 위치가 붙어 온다. */
const HIT_FIELD_LABEL: Record<string, string> = {
  name: '상품명',
  description: '상품 상세 설명',
  keyFeatures: '핵심 특징',
  unitLabel: '용량·구성',
  // ADR-033 전 응답에 남아 있는 필드. ROC-172 뒤에는 오지 않는다.
  companyDescription: '기업 설명', // TODO(ROC-51, ROC-172): ADR-033 반영 후 삭제
};

export function hitFieldLabel(field: string): string {
  if (field.startsWith('keywords')) return '검색 키워드';
  return HIT_FIELD_LABEL[field] ?? field;
}

const NUMBER = new Intl.NumberFormat('ko-KR');

/*
 * 테스트 가격 가격 참고(ROC-183, Figma 143:221). 기준은 같은 소분류 기존 상품 가격의 중앙값과 25%~75% 값이다(ADR-035).
 * 중앙값 대비 차이는 (테스트 가격 − 중앙값) ÷ 중앙값이다. 서버가 준 가격 값에서 바로 계산하고 새 수치를 만들지 않는다.
 * 표본 부족·통계 없음·조회 오류 문구는 Figma에 없어 SCR-019 가격 참고 문구 말투로 정했다.
 */
export const REVIEW_PRICE_NOT_FOUND_TEXT = '이 소분류는 아직 가격 참고 정보가 없어요';
export const REVIEW_PRICE_ERROR_TEXT = '가격 참고를 불러오지 못했어요.';
export const REVIEW_PRICE_LOADING_LABEL = '가격 참고를 불러오는 중';

/**
 * 중앙값 대비 차이 비율을 % 소수 첫째 자리(천분율)로 반올림한 값. 절댓값 기준으로 반올림해 위·아래가 대칭이다
 * (−0.05%p 경계가 한쪽으로 기울지 않게). 가격은 원 단위 정수라 차이×1000을 정수로 계산해 소수 오차를 피한다.
 * 서버가 diffRate를 주면 그 값을 쓴다(확인 필요). 지금 price-stats 응답에는 없어 화면에서 계산한다.
 */
function medianDiffRate(price: number, medianPrice: number): number {
  const diff = price - medianPrice;
  const permille = Math.round((Math.abs(diff) * 1000) / medianPrice);
  return (Math.sign(diff) * permille) / 1000;
}

/** "같은 소분류 중앙값 4,200원 (−7.1%, 25~75% 2,500~6,900원)" */
export function priceReferenceSummary(price: number, stats: ReviewPriceStatsOk): string {
  const diff =
    stats.medianPrice > 0
      ? `${formatSignedPercent(medianDiffRate(price, stats.medianPrice))}, `
      : '';
  const range = `${NUMBER.format(stats.p25Price)}~${formatPrice(stats.p75Price)}`;
  return `같은 소분류 중앙값 ${formatPrice(stats.medianPrice)} (${diff}25~75% ${range})`;
}

export function reviewPriceInsufficientText(sampleCount: number): string {
  return `같은 소분류 상품이 ${sampleCount}개뿐이라 가격 참고를 계산하지 않았어요`;
}
