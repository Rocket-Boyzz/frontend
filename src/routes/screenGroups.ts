import type { Role } from '../auth/types';

/**
 * 접근 규칙과 접근 불가 안내 문구를 고르는 화면 묶음.
 * 같은 역할의 화면이라도 안내 문구가 다르면 묶음을 나눈다(예: 장보기와 마이페이지).
 */
export type ScreenGroup =
  | 'consumerHome'
  | 'consumerShop'
  | 'consumerWorldCup'
  | 'consumerMyPage'
  | 'consumerJoin'
  | 'business'
  | 'operator';

/** 묶음의 주인 역할. 비로그인 사용자는 이 역할의 로그인 화면으로 보낸다. */
export const SCREEN_GROUP_OWNER: Record<ScreenGroup, Role> = {
  consumerHome: 'consumer',
  consumerShop: 'consumer',
  consumerWorldCup: 'consumer',
  consumerMyPage: 'consumer',
  consumerJoin: 'consumer',
  business: 'company',
  operator: 'operator',
};
