import { useEffect } from 'react';
import { useLocation } from 'react-router';
import { documentTitleForPath } from './documentTitle';

/**
 * 주소가 바뀔 때마다 문서 제목을 그 라우트의 "화면명 · 내일의 장"으로 맞춘다.
 * 같은 커밋의 효과는 앞에 그려진 형제부터 실행되므로 <Routes>보다 앞에 둬야
 * 화면이 useDocumentTitle로 정한 더 구체적인 제목이 기본 제목에 덮이지 않는다.
 */
export function RouteDocumentTitle() {
  const { pathname } = useLocation();
  useEffect(() => {
    document.title = documentTitleForPath(pathname);
  }, [pathname]);
  return null;
}
