/*
 * 상품 월드컵 규칙(공통 ADR-070). 소비자·기업 목업 구현과 기업 화면이 함께 쓰는 값이라,
 * companyWorldCups.ts와 목업 구현이 서로를 불러 생기는 순환을 피하려고 따로 둔다.
 */

/** 월드컵 후보 수. 8강 고정이라 정확히 8개다(ADR-070 결정 4). */
export const WORLD_CUP_CANDIDATE_COUNT = 8;
/** 제목 최대 글자 수. 소비자 목록 카드에서 2줄을 넘지 않는 길이다(ADR-070 결정 11). */
export const WORLD_CUP_TITLE_MAX_LENGTH = 30;
/** 소개 최대 글자 수. */
export const WORLD_CUP_DESCRIPTION_MAX_LENGTH = 40;

/**
 * 글자 수. 앞뒤 공백을 빼고, 공백을 포함해, 유니코드 코드 포인트 단위로 센다(ADR-070 결정 11, ADR-066·068과 같다).
 * String.length는 UTF-16 단위라 이모지 같은 글자를 둘로 세서 쓰지 않는다.
 */
export function countCodePoints(text: string): number {
  return Array.from(text.trim()).length;
}
