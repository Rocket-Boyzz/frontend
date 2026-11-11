import { useEffect } from 'react';
import { useLocation } from 'react-router';
import { formatDocumentTitle } from './documentTitle';

/**
 * 이 화면의 문서 제목을 "화면명 · 내일의 장"으로 정한다(WCAG 2.4.2).
 * 라우트의 기본 제목(RouteDocumentTitle)보다 구체적인 이름을 알 때 쓴다(상품 이름, 탭 이름 등).
 * 이름이 없으면(불러오는 중) 라우트 기본 제목을 그대로 둔다.
 *
 * 의존성 배열이 없고 useLocation을 읽는 것은 의도다. 주소가 바뀌면 RouteDocumentTitle이 먼저 기본 제목을 쓰는데,
 * 이 화면이 같은 이름으로 다시 그려지며(주소를 읽어 항상 다시 그려진다) 뒤이어 덮어써서 제목이 맞게 남는다.
 */
export function useDocumentTitle(screenName: string | null | undefined): void {
  useLocation();
  useEffect(() => {
    if (!screenName) return;
    document.title = formatDocumentTitle(screenName);
  });
}
