import type { QueryClient } from '@tanstack/react-query';
import type { AuthSource } from './types';

/**
 * 로그인 상태가 끝나면(로그아웃·만료) TanStack Query 캐시를 모두 비운다(ROC-30 ADR 후속, ROC-32).
 * 다음에 로그인하는 계정이 앞 계정이 조회한 상품·주문 데이터를 보지 않게 하기 위해서다.
 * 세션 저장소(session.ts)가 queryClient를 알지 않도록 인증 상태 구독으로 연결한다. 해제 함수를 돌려준다.
 */
export function clearQueriesOnSignOut(source: AuthSource, queryClient: QueryClient): () => void {
  let previous = source.getSnapshot();
  return source.subscribe(() => {
    const next = source.getSnapshot();
    if (next.status === 'anonymous' && previous.status === 'authenticated') {
      queryClient.clear();
    }
    previous = next;
  });
}
