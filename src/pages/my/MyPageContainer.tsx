import { logOut } from '../../auth/logout';
import { loginMethodLabel, readLoginProvider } from '../../auth/loginMethod';
import { getSession } from '../../auth/session';
import { useAuth } from '../../auth/useAuth';
import { MyPage, type MyPageProfile } from './MyPage';
import { MOCK_VIRTUAL_ORDERS } from './myOrderMocks';

function handleLogout() {
  // 실패해도 세션을 비우고 끝나므로(logOut) 기다리지 않는다. 이동은 가드가 한다.
  void logOut();
}

/**
 * 로그인한 소비자의 닉네임·연령대·성별. 로그인 상태가 바뀌면 다시 그려지도록 useAuth로 구독하고 세션에서 읽는다(RoleLayout과 같은 방식).
 * 로그인 방식(카카오·네이버·Google)은 로그인·내 정보 응답에 없어, 프론트가 소셜 로그인 때 기억해 둔 제공자를 쓴다(loginMethod.ts).
 * 기억한 값이 없으면(이 기능 전에 로그인한 사용자) 카드는 그 항목을 빼고 그린다.
 */
function useConsumerProfile(): MyPageProfile {
  const auth = useAuth();
  if (auth.status !== 'authenticated') return {};
  const session = getSession();
  if (session?.role !== 'consumer') return {};
  const { nickname, ageGroup, gender } = session.consumer;
  const provider = readLoginProvider();
  return {
    nickname,
    ageGroup,
    gender,
    ...(provider && { loginMethod: loginMethodLabel(provider) }),
  };
}

/**
 * SCR-011 마이페이지·주문 내역(ROC-39). 주문은 목 데이터로 그린다.
 * 실제 조회(GET /virtual-orders, cursor 페이지네이션·로딩·오류 연결)는 ROC-40이 한다. 그때 orders·isLoading·error·onRetry를 채운다.
 */
export function MyPageContainer() {
  const profile = useConsumerProfile();
  return <MyPage profile={profile} orders={MOCK_VIRTUAL_ORDERS} onLogout={handleLogout} />;
}
