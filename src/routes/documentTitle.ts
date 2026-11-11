import { matchPath } from 'react-router';
import { ROUTES, type ScreenRoute } from './paths';

/** 모든 문서 제목의 꼬리. "화면명 · 내일의 장" (WCAG 2.4.2 페이지 제목). */
export const APP_NAME = '내일의 장';

/**
 * 라우트의 screenName이 제목으로 어색한 화면만 따로 정한다.
 * 랜딩은 "랜딩 · 내일의 장"처럼 작업용 이름이 그대로 나가지 않게 서비스 이름만 쓴다.
 */
const TITLE_OVERRIDES: Partial<Record<keyof typeof ROUTES, string | null>> = {
  landing: null,
};

/** "화면명 · 내일의 장". 화면명이 없으면 서비스 이름만 쓴다. */
export function formatDocumentTitle(screenName?: string | null): string {
  // 문장형 안내 제목("페이지를 찾을 수 없습니다.")의 끝 마침표는 탭 제목에서 뺀다.
  const name = screenName?.trim().replace(/\.$/, '');
  return name ? `${name} · ${APP_NAME}` : APP_NAME;
}

/**
 * 주소에 맞는 문서 제목. 라우트 정의(ROUTES)의 screenName에서 가져오고,
 * 어느 라우트에도 맞지 않으면(없는 주소·개발용 미리보기) 서비스 이름만 돌려준다.
 * 상품 이름처럼 화면이 알아야 하는 값은 useDocumentTitle로 덮어쓴다.
 */
export function documentTitleForPath(pathname: string): string {
  const entries = Object.entries(ROUTES) as [keyof typeof ROUTES, ScreenRoute][];
  for (const [key, route] of entries) {
    if (!matchPath({ path: route.path, end: true }, pathname)) continue;
    const override = TITLE_OVERRIDES[key];
    return formatDocumentTitle(override === undefined ? route.screenName : override);
  }
  return formatDocumentTitle(null);
}
