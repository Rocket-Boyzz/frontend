import { logOut } from '../../auth/logout';
import { loginMethodLabel, readLoginProvider } from '../../auth/loginMethod';
import { getSession } from '../../auth/session';
import { useAuth } from '../../auth/useAuth';
import { MyPage, type MyPageProfile } from './MyPage';
import { useSubmitPriceRating } from './useSubmitPriceRating';
import { useVirtualOrderSummary } from './useVirtualOrderSummary';
import { useVirtualOrders } from './useVirtualOrders';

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
 * SCR-011 마이페이지·주문 내역. 프로필 카드는 ROC-39, 주문 목록은 GET /virtual-orders로 불러온다(ROC-40, cursor 20건씩).
 * 지킨 돈 합계는 주문 목록과 따로 조회한다(ROC-339). 합계가 실패해도 주문 목록은 그대로 보인다.
 * 주문 상세 화면은 없다(화면 흐름도·Figma). 카드 안 품목 줄이 주문 당시 상품명·가격·수량이다.
 */
export function MyPageContainer() {
  const profile = useConsumerProfile();
  const orders = useVirtualOrders();
  const savedMoney = useVirtualOrderSummary();
  const submitPriceRating = useSubmitPriceRating();
  return (
    <MyPage
      profile={profile}
      orders={orders.orders}
      isLoading={orders.isLoading}
      error={orders.error}
      onRetry={orders.retry}
      hasMore={orders.hasMore}
      isLoadingMore={orders.isLoadingMore}
      loadMoreError={orders.loadMoreError}
      onLoadMore={orders.loadMore}
      onLogout={handleLogout}
      onSubmitPriceRating={submitPriceRating}
      savedMoney={{
        summary: savedMoney.summary,
        isLoading: savedMoney.isLoading,
        error: savedMoney.error,
        onRetry: savedMoney.retry,
      }}
    />
  );
}
