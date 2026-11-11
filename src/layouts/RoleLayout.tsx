import type { ReactNode } from 'react';
import { useNavigate, useSearchParams } from 'react-router';
import { logOut } from '../auth/logout';
import { getSession } from '../auth/session';
import type { Role } from '../auth/types';
import { useCompanyName, useOperatorName } from '../auth/useAccountName';
import { useAuth } from '../auth/useAuth';
import { CartProvider } from '../cart/CartProvider';
import { useCart } from '../cart/useCart';
import type { ConsumerHeaderProps } from '../components/consumer/ConsumerHeader';
import { parseShopSearch, shopSearchPath } from '../components/shop/productPaths';
import { useShopCategories } from '../pages/shop/useShopCategories';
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

/** 헤더의 장바구니 배지·버튼을 소비자 장바구니(CartProvider)에 연결한다(ROC-38). */
function ConsumerLayoutWithCart({
  header,
  children,
}: {
  header: ConsumerHeaderProps;
  children?: ReactNode;
}) {
  const cart = useCart();
  return (
    <ConsumerLayout header={{ ...header, cartCount: cart.count, onOpenCart: cart.open }}>
      {children}
    </ConsumerLayout>
  );
}

/**
 * 보는 사람의 역할에 맞는 레이아웃을 고른다.
 * 화면 주인이 아니라 보는 사람 기준이라, 운영자가 장보기를 보거나 다른 역할 화면에서 접근 불가 안내를 볼 때도 자기 헤더가 유지된다.
 * 헤더의 로그아웃 버튼과 소비자 닉네임·기업 회사명·운영자 아이디를 세션에 연결한다(ROC-30, ROC-272). 소비자 헤더의 검색창·카테고리 메뉴는 장보기 검색 조건 주소에 연결하고(ROC-35), 카테고리 메뉴의 분류는 GET /categories로 채운다(ROC-36).
 */
export function RoleLayout({ role, children }: RoleLayoutProps) {
  const nickname = useConsumerNickname();
  const companyName = useCompanyName();
  const operatorName = useOperatorName();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  // 분류는 소비자 헤더(카테고리 메뉴)만 쓴다. 기업·운영자 레이아웃에서는 부르지 않는다(ROC-36).
  const { categories, isLoading, error, retry } = useShopCategories({
    enabled: role === 'consumer',
  });

  switch (role) {
    case 'consumer':
      return (
        <CartProvider>
          <ConsumerLayoutWithCart
            header={{
              nickname,
              onLogout: handleLogout,
              categories,
              categoryLoad: { isLoading, error, onRetry: retry },
              // 검색어는 주소(/shop?keyword=…)가 원본이라 장보기 검색 결과에서는 검색창에 채워진다.
              searchKeyword: parseShopSearch(searchParams).keyword,
              // 검색은 분류를 풀고 검색어만 건다(Figma 97:251은 전체 분류에서의 검색 결과).
              onSearchSubmit: (keyword) => void navigate(shopSearchPath({ keyword })),
            }}
          >
            {children}
          </ConsumerLayoutWithCart>
        </CartProvider>
      );
    case 'company':
      return (
        <BusinessLayout companyName={companyName} onLogout={handleLogout}>
          {children}
        </BusinessLayout>
      );
    case 'operator':
      return (
        <OperatorLayout operatorName={operatorName} onLogout={handleLogout}>
          {children}
        </OperatorLayout>
      );
  }
}
