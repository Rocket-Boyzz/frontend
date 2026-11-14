import { useCallback, useState } from 'react';
import { Link } from 'react-router';
import type { VirtualOrder } from '../../api/virtualOrders';
import { CONSUMER_CONTAINER_CLASS } from '../../components/consumer/consumerMenu';
import { EmptyState } from '../../components/shop/EmptyState';
import {
  DEFAULT_TITLED_LOAD_ERROR_MESSAGE,
  type LoadError,
  LoadErrorNotice,
} from '../../components/shop/LoadErrorNotice';
import { Button, buttonClassName, SkeletonGroup, Skeleton, Toast } from '../../components/ui';
import { cx } from '../../components/ui/classNames';
import { ROUTES } from '../../routes/paths';
import { deliveryStageOf } from './deliveryStatus';
import { OrderCard } from './OrderCard';
import type { SubmitPriceRating } from './OrderPriceRatings';
import { SavedMoneyCard, type SavedMoneyCardProps } from './SavedMoneyCard';
import { useDeliveryNow } from './useDeliveryNow';

const SCREEN_ID = 'SCR-011';

/** 주문 조회 실패의 기본 문구. Figma에 없는 상태라 정했다(내 정보 수정의 불러오기 실패와 같은 말투). */
export const DEFAULT_ORDERS_LOAD_ERROR =
  '주문 내역을 불러오지 못했어요. 잠시 후 다시 시도해 주세요.';

/** "주문 더 보기" 실패 안내의 제목. 받은 주문은 그대로 보이므로 목록 전체 실패와 구분한다. Figma에 없는 문구다. */
const LOAD_MORE_ERROR_TITLE = '주문을 더 불러오지 못했어요';

/** 내려간 상품 줄을 눌렀을 때의 안내(ROC-296 사용자 결정, Figma 내려간 상품 안내 753:4752). */
const UNAVAILABLE_PRODUCT_MESSAGE = '지금은 판매하지 않는 상품이에요';

/**
 * 안내 Toast 위치. 모바일(xl 미만)은 하단 탭(61px = h-15.25) 위로 16px 띄우고(77px = 19.25), 데스크톱은 Toast 기본 위치(아래 48px)다.
 * Figma 753:4752(데스크톱 하단 48)·753:4770(모바일 하단 탭 위 16)과 같다.
 */
const UNAVAILABLE_PRODUCT_TOAST_PLACEMENT = 'inset-x-4 bottom-19.25 xl:bottom-12';

/** 불러오는 중 자리표시 카드 수(Figma 기본 프레임의 카드 수). */
const LOADING_CARD_COUNT = 2;

/** 내 정보 카드에 보일 값. 모두 선택이다. 없는 항목은 빼고 보여 준다. */
export interface MyPageProfile {
  nickname?: string;
  /** 연령대 표기(예: "20대"). */
  ageGroup?: string;
  /** 성별 표기(예: "여"). */
  gender?: string;
  /** 로그인 방식 표기(예: "카카오 로그인"). 소셜 로그인 때 기억한 제공자(src/auth/loginMethod.ts, frontend ADR 2026-11-05-login-provider-display)다. 없으면 항목을 뺀다. */
  loginMethod?: string;
}

export interface MyPageProps {
  profile?: MyPageProfile;
  /**
   * 가상 주문 목록(GET /virtual-orders의 items, 최신순). 받은 순서 그대로 그린다.
   * 이 화면은 props로 받은 값만 그린다. 조회·페이지네이션(cursor)은 MyPageContainer가 연결한다(ROC-40).
   */
  orders?: readonly VirtualOrder[];
  /** 가상 배송 단계를 정할 현재 시각. 없으면 지금 시각을 쓰고 다음 단계 전환 시각에 맞춰 갱신한다. 넘기면 고정하고 갱신하지 않는다(테스트·화면 상태 미리보기). */
  now?: number | Date;
  /** 주문 목록을 불러오는 중(Figma에 없는 상태). */
  isLoading?: boolean;
  /** 주문 조회 실패(Figma에 없는 상태). 있으면 오류와 다시 시도를 보이고 목록은 그리지 않는다. */
  error?: LoadError;
  onRetry?: () => void;
  /**
   * 다음 페이지(nextCursor)가 있으면 true. 목록 아래 가운데에 "주문 더 보기" 버튼을 두고, 더 불러올 주문이 남은 동안 건수는 숨긴다.
   * 응답에 전체 주문 수가 없어서다(Figma 452:4048 규칙 메모 452:4043).
   */
  hasMore?: boolean;
  /** 다음 페이지를 불러오는 중. 버튼을 막고 aria-busy로 알린다. */
  isLoadingMore?: boolean;
  /** "주문 더 보기". 다음 20건 요청(cursor)과 이어 붙이기는 부르는 쪽이 한다. */
  onLoadMore?: () => void;
  /**
   * 다음 페이지 조회 실패(Figma에 없는 상태). 받은 주문 목록은 그대로 두고 목록 아래에 안내를 보인다.
   * "주문 더 보기" 버튼이 다시 시도 역할을 한다. 첫 조회 실패(error)와 달리 목록을 지우지 않는다.
   */
  loadMoreError?: LoadError;
  onLogout?: () => void;
  /**
   * 배송 완료 카드 하단 가격 평가를 저장하는 일(ROC-315). 없으면 저장된 것으로 다룬다(화면 상태 미리보기).
   * 부르는 쪽이 POST /virtual-orders/{id}/price-ratings와 주문 목록 갱신을 한다. memo 카드가 풀리지 않게 안정된 함수를 넘긴다.
   */
  onSubmitPriceRating?: SubmitPriceRating;
  /**
   * 지킨 돈 카드(가상 결제 누적 합계, ROC-339). 서버가 계산한 합계를 받아 그린다(주문 목록을 더하지 않는다).
   * 없으면 카드를 그리지 않는다. 합계의 로딩·오류는 이 카드 안에서만 보이고 주문 내역 상태와 따로다.
   */
  savedMoney?: SavedMoneyCardProps;
}

function ProfileCard({ profile, onLogout }: { profile: MyPageProfile; onLogout?: () => void }) {
  const summary = [profile.ageGroup, profile.gender, profile.loginMethod]
    .filter(Boolean)
    .join(' · ');

  return (
    <section
      aria-label="내 정보"
      className="flex flex-col gap-3 rounded-md border border-line3 bg-surface p-5 xl:flex-row xl:items-center xl:justify-between xl:gap-4"
    >
      <div className="flex min-w-0 flex-col gap-1">
        <p className="text-caption text-cap">내 정보</p>
        {profile.nickname && (
          <p className="text-h3 break-words text-fg xl:text-h2">{profile.nickname} 님</p>
        )}
        {summary && <p className="text-body-sm text-sub">{summary}</p>}
      </div>
      {/* 정보 수정은 만들지 않기로 했다(사용자 결정, ROC-202 닫음: 기존 회원용 수정 API 없음). Figma도 로그아웃만 남았다. */}
      {/* 모바일은 카드 안 아래 줄이라 늘어나지 않게 왼쪽에 붙이고, 데스크톱은 오른쪽 가운데다(Figma 108:1264·108:1396). */}
      <Button size="sm" className="self-start xl:self-auto" onClick={onLogout}>
        로그아웃
      </Button>
    </section>
  );
}

interface OrdersHeadProps {
  /** 설명을 보인다. 주문이 있을 때만 true(Figma 108:1264). 주문 없음(108:1340)에는 제목뿐이다. */
  showDescription?: boolean;
  /** 건수. 전체 주문을 모두 불러왔을 때만 넘긴다(더 있으면 전체 건수를 몰라 숨긴다, Figma 452:4048). */
  count?: number;
}

/**
 * "가상 주문 내역" 제목 줄. 데스크톱은 제목·설명 왼쪽, 건수 오른쪽(108:1314).
 * 모바일(108:1425)은 "가상 주문 내역 2건" 한 줄이고 설명은 없다. 설명은 화면 읽기 프로그램에는 남긴다.
 */
function OrdersHead({ showDescription = false, count }: OrdersHeadProps) {
  const hasCount = count !== undefined;
  return (
    <div className="flex items-end gap-1 xl:justify-between">
      <div className="flex flex-col xl:gap-1">
        <h2 className="text-h3 text-fg xl:text-h2">가상 주문 내역</h2>
        {showDescription && (
          <p className="text-body-sm text-sub max-xl:sr-only">
            주문 당시 상품명·가격·수량이 그대로 남아요. 내 주문만 보여요.
          </p>
        )}
      </div>
      {hasCount && <p className="text-h3 text-fg xl:text-body-sm-strong xl:text-fg2">{count}건</p>}
    </div>
  );
}

/** 주문 없음(Figma 108:1340 empty). 공통 EmptyState를 안쪽 여백 48·간격 10(compact)과 h3 제목으로 쓴다. */
function EmptyOrders() {
  return (
    <EmptyState
      title="아직 주문이 없어요."
      description="장바구니에 담고 가상 결제를 해 보세요."
      headingLevel={3}
      spacing="compact"
    >
      <Link to={ROUTES.shop.path} className={buttonClassName({ variant: 'primary' })}>
        장보기 시작
      </Link>
    </EmptyState>
  );
}

interface OrderListProps {
  orders: readonly VirtualOrder[];
  now?: number | Date;
  onSubmitPriceRating?: SubmitPriceRating;
}

/**
 * 주문 카드 목록. 가상 배송 단계를 계산할 현재 시각(useDeliveryNow)을 여기서 들고 있어서, 도착하지 않은 주문이 있는 동안
 * 다음 단계 전환 시각마다 이 목록만 다시 그려지고 MyPage(프로필 카드 등)는 그대로다(공통 ADR-051 결정 3, 전환 시각에 맞춘 갱신은 ROC-293).
 * 카드는 memo라 단계가 바뀐 카드만 다시 그려진다. now를 넘기면 시각이 고정되고 타이머는 없다(배송 중 지도도 그 시각에 멈춘다).
 */
function OrderList({ orders, now, onSubmitPriceRating }: OrderListProps) {
  const currentTime = useDeliveryNow(
    orders.map((order) => order.createdAt),
    now,
  );
  const fixedNow = now === undefined ? undefined : new Date(now).getTime();
  const [isUnavailableToastOpen, setIsUnavailableToastOpen] = useState(false);
  const showUnavailableToast = useCallback(() => setIsUnavailableToastOpen(true), []);
  const closeUnavailableToast = useCallback(() => setIsUnavailableToastOpen(false), []);
  return (
    <>
      <ul className="flex flex-col gap-4 xl:gap-6">
        {orders.map((order) => (
          <li key={order.id}>
            <OrderCard
              order={order}
              stage={deliveryStageOf(order.createdAt, currentTime)}
              fixedNow={fixedNow}
              onUnavailableProduct={showUnavailableToast}
              onSubmitPriceRating={onSubmitPriceRating}
            />
          </li>
        ))}
      </ul>
      {/* 내려간 상품 줄(productStatus 'hidden')을 누르면 이동하지 않고 알린다. 알림 영역(role="status")은 항상 그려 둔다. */}
      <Toast
        open={isUnavailableToastOpen}
        message={UNAVAILABLE_PRODUCT_MESSAGE}
        showIcon={false}
        onClose={closeUnavailableToast}
        placementClassName={UNAVAILABLE_PRODUCT_TOAST_PLACEMENT}
      />
    </>
  );
}

/** 불러오는 중 자리표시. 카드 크기에 맞춰 주문번호 줄·품목 줄·합계 줄을 그린다. */
function OrdersSkeleton() {
  return (
    <SkeletonGroup label="주문 내역을 불러오는 중" className="flex flex-col gap-4 xl:gap-6">
      {Array.from({ length: LOADING_CARD_COUNT }, (_, index) => (
        <div
          key={index}
          className="flex flex-col gap-3 rounded-md border border-line bg-surface p-4"
        >
          <Skeleton className="h-4 w-48" />
          <div className="flex flex-col gap-1.5">
            <Skeleton className="h-3.5 w-64 max-w-full" />
            <Skeleton className="h-3.5 w-56 max-w-full" />
          </div>
          <Skeleton className="h-4 w-full" />
        </div>
      ))}
    </SkeletonGroup>
  );
}

/**
 * SCR-011 마이페이지·주문 내역(Figma 기본 108:1264, 주문 없음 108:1340, 모바일 108:1396). 소비자 헤더·하단 탭은 레이아웃이 그린다.
 * 내 정보 카드와 가상 주문 목록을 보여 준다. 주문 상세 화면은 따로 없고 카드 안 품목이 FR-049의 "주문 당시 상품명·가격·수량"이다.
 * 도착한 주문 카드는 배송 완료 모습(상품 줄 목록, 줄 전체가 상품 상세 링크, ROC-296)이다. 내려간 상품 줄은 안내 Toast를 띄운다.
 * 로딩·오류 상태는 Figma에 없어 기존 소비자 화면(장보기)의 자리표시·오류 안내 컴포넌트로 만들었다.
 * 가상 배송 진행(단계별 장면·진행 막대, ROC-293)은 화면에서만 계산한다(deliveryStatus.ts, 공통 ADR-051).
 * 가격 평가(SCR-012)는 배송 완료 주문 카드 맨 아래에서 받는다(OrderPriceRatings, ROC-315).
 * 지킨 돈(가상 결제 누적 합계)은 프로필 카드 옆(모바일은 아래)의 카드로 보인다(공통 ADR-077 제안, ROC-339). 합계는 서버 값이다. 후기 탭은 이 화면 범위가 아니다.
 */
export function MyPage({
  profile = {},
  orders = [],
  now,
  isLoading = false,
  error,
  onRetry,
  hasMore = false,
  isLoadingMore = false,
  onLoadMore,
  loadMoreError,
  onLogout,
  onSubmitPriceRating,
  savedMoney,
}: MyPageProps) {
  function renderOrders() {
    if (isLoading) {
      return (
        <>
          <OrdersHead />
          <OrdersSkeleton />
        </>
      );
    }
    if (error) {
      return (
        <>
          <OrdersHead />
          <LoadErrorNotice
            error={{ ...error, message: error.message || DEFAULT_ORDERS_LOAD_ERROR }}
            onRetry={onRetry}
          />
        </>
      );
    }
    if (orders.length === 0) {
      return (
        <>
          <OrdersHead />
          <EmptyOrders />
        </>
      );
    }
    return (
      <>
        <OrdersHead showDescription count={hasMore ? undefined : orders.length} />
        <OrderList orders={orders} now={now} onSubmitPriceRating={onSubmitPriceRating} />
        {loadMoreError && (
          <LoadErrorNotice
            error={{
              ...loadMoreError,
              title: LOAD_MORE_ERROR_TITLE,
              message: loadMoreError.message || DEFAULT_TITLED_LOAD_ERROR_MESSAGE,
            }}
          />
        )}
        {hasMore && (
          <Button
            size="sm"
            className="self-center"
            onClick={onLoadMore}
            aria-disabled={isLoadingMore}
            aria-busy={isLoadingMore || undefined}
          >
            주문 더 보기
          </Button>
        )}
      </>
    );
  }

  return (
    <main
      data-screen-id={SCREEN_ID}
      className={cx(
        CONSUMER_CONTAINER_CLASS,
        'flex flex-col gap-4 pt-4 pb-6 xl:gap-6 xl:pt-8 xl:pb-18',
      )}
    >
      <h1 className="text-h2 text-fg xl:text-h1">마이페이지</h1>
      {/* 데스크톱은 프로필 카드와 지킨 돈 카드가 1:1 두 칸에 같은 높이, 모바일은 위아래로 쌓는다(Figma 933:8254·933:8364). */}
      <div className="grid gap-4 xl:grid-cols-2">
        <ProfileCard profile={profile} onLogout={onLogout} />
        {savedMoney && <SavedMoneyCard {...savedMoney} />}
      </div>
      {renderOrders()}
    </main>
  );
}
