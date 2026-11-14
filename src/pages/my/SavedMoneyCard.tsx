import type { VirtualOrderSummary } from '../../api/virtualOrderSummary';
import { formatPrice } from '../../components/shop/formatPrice';
import { type LoadError, LoadErrorNotice } from '../../components/shop/LoadErrorNotice';
import { Skeleton, SkeletonGroup } from '../../components/ui';
import { cx } from '../../components/ui/classNames';

const LABEL = '지킨 돈 (가상 결제 누적)';

/** 합계 조회 실패 안내의 제목. 주문 내역 오류와 구분한다. Figma에 없는 문구다. */
const LOAD_ERROR_TITLE = '지킨 돈을 불러오지 못했어요';

export interface SavedMoneyCardProps {
  /** 서버가 계산한 본인 가상 주문 합계. 없으면(로딩·오류) 금액을 그리지 않는다. */
  summary?: VirtualOrderSummary;
  /** 합계를 불러오는 중(Figma에 없는 상태). 금액·보조 줄 자리에 자리표시를 둔다. */
  isLoading?: boolean;
  /** 합계 조회 실패(Figma에 없는 상태). 카드 안에만 안내를 보이고 주문 내역은 막지 않는다. */
  error?: LoadError;
  onRetry?: () => void;
}

/**
 * SCR-011 지킨 돈 카드(Figma 기본 933:8254, 모바일 933:8364, 주문 없음 933:8467의 "Saved Money Card", Figma KPI Card 30:78).
 * 가상 결제로 실제 지출 없이 누적한 금액이다. 데스크톱은 프로필 카드와 1:1로 나란히 같은 높이, 모바일은 프로필 카드 아래다(배치는 MyPage).
 * 안쪽 여백 20은 프로필 카드와 같다. 금액이 0보다 크면 status/ok(text-ok) 초록, 0원이면 text/primary(text-fg)다. 상품 수는 보이지 않는다.
 * 비즈니스 쪽에는 공유 KpiCard 컴포넌트가 없고(화면마다 같은 모양을 직접 그린다) 소비자 화면 전용이라 이 화면 안에 둔다.
 * 로딩·오류는 Figma에 없어 공통 Skeleton·LoadErrorNotice로 만들었다.
 */
export function SavedMoneyCard({
  summary,
  isLoading = false,
  error,
  onRetry,
}: SavedMoneyCardProps) {
  function renderBody() {
    if (isLoading) {
      return (
        <SkeletonGroup label="지킨 돈을 불러오는 중" className="flex flex-col gap-0.5">
          {/* 금액(Number/KPI 28px, 줄 높이 33.6)과 보조 줄(13px, 줄 높이 19.5)의 줄 높이를 지켜 불러온 뒤 카드가 흔들리지 않게 한다. */}
          <div className="flex h-8.4 items-center">
            <Skeleton className="h-6 w-32" />
          </div>
          <div className="flex h-4.875 items-center">
            <Skeleton className="h-3 w-48 max-w-full" />
          </div>
        </SkeletonGroup>
      );
    }
    if (error) {
      return (
        <LoadErrorNotice
          error={{ ...error, title: LOAD_ERROR_TITLE }}
          onRetry={onRetry}
          className="mt-1"
        />
      );
    }
    if (!summary) return null;
    return (
      <>
        <p className={cx('text-kpi', summary.totalAmount > 0 ? 'text-ok' : 'text-fg')}>
          {formatPrice(summary.totalAmount)}
        </p>
        <p className="text-body-sm text-sub">
          가상 주문 {summary.orderCount}건 · 실제로 나간 돈은 0원이에요.
        </p>
      </>
    );
  }

  return (
    <section
      aria-label="지킨 돈"
      aria-busy={isLoading || undefined}
      className="flex flex-col justify-center gap-0.5 rounded-md border border-line bg-surface p-5"
    >
      <p className="text-caption text-cap">{LABEL}</p>
      {renderBody()}
    </section>
  );
}
