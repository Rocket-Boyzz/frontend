/** 상품 생성 도우미 시작 방식. idea = 1차 아이디어 사전 분석부터, direct = 2차 상품 페이지 바로 만들기. */
export type CreateRoute = 'idea' | 'direct';

/** 1차부터 시작한 단계(Figma 171:2849·172:3157·50:382). */
export const IDEA_ROUTE_STEPS = [
  '1차 · 아이디어 입력',
  '1차 · 분석 결과',
  '2차 · 상품 페이지 생성',
] as const;

/** 바로 만들기 단계(Figma Step 29:67, 193:3450). */
export const DIRECT_ROUTE_STEPS = ['2차 · 상품 정보 입력', '최종 미리보기', '완료'] as const;
