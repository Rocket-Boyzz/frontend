import type { ReactNode } from 'react';
import { logOut } from '../auth/logout';
import { getSession } from '../auth/session';
import type { Role } from '../auth/types';
import { useAuth } from '../auth/useAuth';
import { BusinessLayout } from './BusinessLayout';
import { ConsumerLayout } from './ConsumerLayout';
import { OperatorLayout } from './OperatorLayout';

interface RoleLayoutProps {
  role: Role;
  children?: ReactNode;
}

function handleLogout() {
  // 실패해도 세션을 비우고 끝나므로(logOut) 기다리지 않는다. 이동은 가드가 한다.
  void logOut();
}

/** 소비자 헤더에 보일 닉네임. 로그인 상태가 바뀌면 다시 그려지도록 useAuth로 구독하고 세션에서 읽는다. */
function useConsumerNickname(): string | undefined {
  const auth = useAuth();
  if (auth.status !== 'authenticated') return undefined;
  const session = getSession();
  return session?.role === 'consumer' ? session.consumer.nickname : undefined;
}

/**
 * 보는 사람의 역할에 맞는 레이아웃을 고른다.
 * 화면 주인이 아니라 보는 사람 기준이라, 운영자가 장보기를 보거나 다른 역할 화면에서 접근 불가 안내를 볼 때도 자기 헤더가 유지된다.
 * 헤더의 로그아웃 버튼과 소비자 닉네임을 세션에 연결한다(ROC-30).
 */
export function RoleLayout({ role, children }: RoleLayoutProps) {
  const nickname = useConsumerNickname();

  switch (role) {
    case 'consumer':
      return (
        <ConsumerLayout header={{ nickname, onLogout: handleLogout }}>{children}</ConsumerLayout>
      );
    case 'company':
      return <BusinessLayout onLogout={handleLogout}>{children}</BusinessLayout>;
    case 'operator':
      return <OperatorLayout onLogout={handleLogout}>{children}</OperatorLayout>;
  }
}
