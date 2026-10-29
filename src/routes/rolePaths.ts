import type { Location } from 'react-router';
import type { Role } from '../auth/types';
import { ROUTES } from './paths';

/** 로그인 후, 그리고 접근 불가 화면의 복귀 버튼이 가는 역할별 기본 화면. */
export const ROLE_HOME_PATH: Record<Role, string> = {
  consumer: ROUTES.consumerHome.path,
  company: ROUTES.bizAdmin.path,
  operator: ROUTES.adminHome.path,
};

/** 역할 기본 화면으로 돌아가는 링크 문구(Figma SCR-034 버튼 문구). */
export const ROLE_HOME_LINK_LABEL: Record<Role, string> = {
  consumer: '홈으로 돌아가기',
  company: '기업 관리자 페이지로',
  // Figma 변형 없음, 사용자 승인 문구.
  operator: '운영자 페이지로',
};

/** 비로그인 사용자가 각 역할의 보호 화면에 들어왔을 때 보내는 로그인 화면. */
export const ROLE_LOGIN_PATH: Record<Role, string> = {
  consumer: ROUTES.consumerLogin.path,
  company: ROUTES.bizLogin.path,
  operator: ROUTES.adminLogin.path,
};

/**
 * 로그아웃한 뒤 가는 화면(ROC-30). 소비자·기업은 랜딩, 운영자는 운영자 로그인(ROC-21 접근 제어 ADR).
 * 운영자 로그인은 랜딩에 진입 경로가 없어서 운영자를 랜딩으로 보내지 않는다.
 */
export const ROLE_LOGOUT_PATH: Record<Role, string> = {
  consumer: ROUTES.landing.path,
  company: ROUTES.landing.path,
  operator: ROUTES.adminLogin.path,
};

/** 로그인 화면으로 보낼 때 함께 넘기는 상태. 로그인 후 원래 화면으로 돌아갈 때 쓴다. */
export interface LoginRedirectState {
  from: Location;
  /** 토큰 갱신이 거절돼 로그아웃됐을 때 로그인 화면에 보여 줄 서버 문구(정지·탈퇴 계정, ROC-30). */
  signOutMessage?: string;
}

/** 로그아웃해 로그아웃 후 화면(랜딩·운영자 로그인)으로 갈 때 넘기는 상태. "로그아웃했어요" Toast를 띄운다(ROC-30). */
export interface LoggedOutState {
  loggedOut: true;
}
