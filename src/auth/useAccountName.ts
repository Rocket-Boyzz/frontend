import { getSession } from './session';
import { useAuth } from './useAuth';

/**
 * 기업 헤더·관리자 페이지에 보일 회사명. 로그인 상태가 바뀌면 다시 그려지도록 useAuth로 구독하고 세션에서 읽는다.
 * 기업이 아니거나 세션이 없으면 undefined다.
 */
export function useCompanyName(): string | undefined {
  const auth = useAuth();
  if (auth.status !== 'authenticated') return undefined;
  const session = getSession();
  return session?.role === 'company' ? session.company.name : undefined;
}

/** 운영자 헤더에 보일 운영자 아이디. 읽는 방식은 useCompanyName과 같다. */
export function useOperatorName(): string | undefined {
  const auth = useAuth();
  if (auth.status !== 'authenticated') return undefined;
  const session = getSession();
  return session?.role === 'operator' ? session.operator.loginId : undefined;
}
