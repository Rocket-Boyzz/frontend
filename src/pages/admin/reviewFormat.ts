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

const BYTES_PER_KB = 1024;
const BYTES_PER_MB = 1024 * 1024;

function formatByteSize(bytes: number): string {
  if (bytes >= BYTES_PER_MB) return `${Math.round((bytes / BYTES_PER_MB) * 10) / 10}MB`;
  return `${Math.max(1, Math.ceil(bytes / BYTES_PER_KB))}KB`;
}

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

const HANGUL_START = 0xac00;
const HANGUL_END = 0xd7a3;
const JONGSEONG_COUNT = 28;

/** 주격 조사 이/가. 마지막 글자 받침으로 고른다(한글이 아니면 받침 없음). */
export function subjectParticle(word: string): '이' | '가' {
  const code = word.charCodeAt(word.length - 1);
  const hasFinal =
    code >= HANGUL_START && code <= HANGUL_END && (code - HANGUL_START) % JONGSEONG_COUNT !== 0;
  return hasFinal ? '이' : '가';
}

/** 문구 검사 field 이름 → 화면 칸 이름. 키워드는 keywords[0]처럼 위치가 붙어 온다. */
const HIT_FIELD_LABEL: Record<string, string> = {
  name: '상품명',
  description: '상품 상세 설명',
  keyFeatures: '핵심 특징',
  unitLabel: '용량·구성',
  // ADR-033 전 응답에 남아 있는 필드. ROC-172 뒤에는 오지 않는다.
  companyDescription: '기업 설명',
};

export function hitFieldLabel(field: string): string {
  if (field.startsWith('keywords')) return '검색 키워드';
  return HIT_FIELD_LABEL[field] ?? field;
}
