/*
 * 기업 상품 월드컵 목업 규칙(companyWorldCups.ts 머리 주석). 목업 구현(companyWorldCupMock)과 화면이 함께 쓰는 값이라,
 * companyWorldCups.ts와 목업 구현이 서로를 불러 생기는 순환을 피하려고 따로 둔다.
 */

/** 월드컵 후보 수의 하한. 요구사항 정의서 §8: "후보를 8개 이상 선택하세요." */
export const MIN_WORLD_CUP_CANDIDATES = 8;
/** 월드컵 후보 수의 상한(목업 규칙). */
export const MAX_WORLD_CUP_CANDIDATES = 16;

/** 후보 수에 맞는 대진 크기: 후보 수 이하에서 가장 큰 2의 거듭제곱. 후보 수가 하한 미만이면 0이다. */
export function roundSizeForCandidateCount(count: number): number {
  if (count < MIN_WORLD_CUP_CANDIDATES) return 0;
  const capped = Math.min(count, MAX_WORLD_CUP_CANDIDATES);
  let size = MIN_WORLD_CUP_CANDIDATES;
  while (size * 2 <= capped) size *= 2;
  return size;
}
