import { useId } from 'react';
import { Link } from 'react-router';
import { EmptyState } from '../../components/shop/EmptyState';
import { formatPrice } from '../../components/shop/formatPrice';
import { ProductImage } from '../../components/shop/ProductImage';
import { buttonClassName, SelectField, Skeleton, TabChip } from '../../components/ui';
import { cx } from '../../components/ui/classNames';
import { ROUTES } from '../../routes/paths';
import { formatPeriod, PRODUCT_STATUS_LABEL } from './dashboardFormat';
import type { CompanyProduct, DashboardPeriod, TrendUnit } from './dashboardTypes';

/*
 * SCR-023 상품 요약·조건 선택 줄. 수요 검증 대시보드(Figma 116:1969)와 AI 인사이트 탭(119:2034)이 같이 쓴다.
 * AI 인사이트 탭은 추이 단위 선택이 없다.
 */

const UNIT_OPTIONS: readonly { unit: TrendUnit; label: string }[] = [
  { unit: 'day', label: '일별' },
  { unit: 'week', label: '주별' },
];

/**
 * 기간 선택 칸 id. 고른 기간 반응 없음 안내의 "전체 기간 보기"를 누르면 안내 박스가 사라지므로
 * 포커스를 이 칸으로 옮긴다(ROC-181). 대시보드·AI 인사이트 탭은 한 번에 하나만 그려져 id가 겹치지 않는다.
 */
export const PERIOD_SELECT_ID = 'dashboard-period-select';

export interface DashboardProductBarProps {
  product: CompanyProduct;
  products: readonly CompanyProduct[];
  onProductChange: (productId: string) => void;
  periods: readonly DashboardPeriod[];
  selectedPeriodId: string;
  onPeriodChange: (periodId: string) => void;
  /** 추이 단위. 없으면 추이 단위 선택을 두지 않는다(AI 인사이트 탭, Figma 119:2034). */
  unit?: TrendUnit;
  onUnitChange?: (unit: TrendUnit) => void;
}

export function DashboardProductBar({
  product,
  products,
  onProductChange,
  periods,
  selectedPeriodId,
  onPeriodChange,
  unit,
  onUnitChange,
}: DashboardProductBarProps) {
  const unitLabelId = useId();
  const price = formatPrice(product.price);
  const status = PRODUCT_STATUS_LABEL[product.status];
  const category = product.categoryPath;
  // 모바일은 대분류를 빼고 "테스트 가격"도 뺀다(Figma 123:2363).
  const shortCategory = category?.split(' > ').slice(1).join(' > ');
  const meta = [category, `테스트 가격 ${price}`, status].filter(Boolean).join(' · ');
  const shortMeta = [shortCategory, price, status].filter(Boolean).join(' · ');

  return (
    <div className="flex flex-col gap-4 pt-2 xl:flex-row xl:items-end xl:justify-between">
      <div className="flex min-w-0 items-center gap-3.5">
        <ProductImage
          imageUrl={product.mainImageUrl ?? ''}
          alt=""
          size="S"
          className="size-16 shrink-0"
        />
        <div className="flex min-w-0 flex-col gap-1">
          <h2 className="text-body-strong break-keep text-fg xl:text-h3">{product.name}</h2>
          <p className="text-body-sm text-sub max-xl:hidden">{meta}</p>
          <p className="text-body-sm text-sub xl:hidden">{shortMeta}</p>
        </div>
      </div>

      <div className="flex flex-wrap items-end gap-3">
        <div className="w-full xl:w-50">
          <SelectField
            label="상품"
            value={product.id}
            onChange={(event) => onProductChange(event.target.value)}
            labelHiddenBelow="xl"
          >
            {products.map((item) => (
              <option key={item.id} value={item.id}>
                {item.name}
              </option>
            ))}
          </SelectField>
        </div>
        <div className="min-w-0 flex-1 xl:w-60 xl:flex-none">
          <SelectField
            id={PERIOD_SELECT_ID}
            label="기간"
            value={selectedPeriodId}
            onChange={(event) => onPeriodChange(event.target.value)}
            labelHiddenBelow="xl"
          >
            {periods.map((period) => (
              <option key={period.id} value={period.id}>
                {formatPeriod(period)}
              </option>
            ))}
          </SelectField>
        </div>
        {unit !== undefined && onUnitChange && (
          <div className="flex flex-col gap-1.5">
            <span id={unitLabelId} className="text-body-sm-strong text-fg max-xl:sr-only">
              추이 단위
            </span>
            <div role="group" aria-labelledby={unitLabelId} className="flex gap-1">
              {UNIT_OPTIONS.map((option) => (
                <TabChip
                  key={option.unit}
                  selected={unit === option.unit}
                  onClick={() => onUnitChange(option.unit)}
                >
                  {option.label}
                </TabChip>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

/** 입력칸 자리(Figma 200:4267): 레이블 막대 + 테두리 칸 안의 글줄 막대. */
function SkeletonField({ className }: { className: string }) {
  return (
    <div className={cx('flex flex-col gap-1.5', className)}>
      <Skeleton className="h-3 w-8 max-xl:hidden" />
      <div className="flex h-11 items-center rounded-sm border border-line-control bg-surface px-3">
        <Skeleton className="h-3 w-4/5" />
      </div>
    </div>
  );
}

/** 상품 요약·조건 선택 자리(Figma 200:4267의 같은 부분). hasUnit이 false면 추이 단위 자리를 두지 않는다. */
export function DashboardProductBarSkeleton({ hasUnit = true }: { hasUnit?: boolean }) {
  return (
    <div className="flex flex-col gap-4 pt-2 xl:flex-row xl:items-end xl:justify-between">
      <div className="flex items-center gap-3.5">
        <Skeleton className="size-16 shrink-0" />
        <div className="flex flex-col gap-2">
          <Skeleton className="h-4 w-32" />
          <Skeleton className="h-3 w-60 max-w-full" />
        </div>
      </div>
      <div className="flex flex-wrap items-end gap-3">
        <SkeletonField className="w-full xl:w-50" />
        <SkeletonField className="min-w-0 flex-1 xl:w-60 xl:flex-none" />
        {hasUnit && (
          <div className="flex flex-col gap-1.5">
            <Skeleton className="h-3 w-14 max-xl:hidden" />
            <div className="flex gap-1">
              <div className="flex h-9 w-14 items-center justify-center rounded-pill border border-line-control bg-surface">
                <Skeleton className="h-3 w-6" />
              </div>
              <Skeleton className="h-9 w-14 rounded-pill" />
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

/** 진열한 상품이 없을 때(Figma에 없음, ROC-53). 상품 생성 도우미로 보낸다. */
export function NoListedProducts() {
  return (
    <EmptyState
      borderTone="default"
      title="아직 진열된 상품이 없어요"
      description="상품을 만들어 진열 요청하고 운영자 승인을 받으면 이곳에서 소비자 반응을 볼 수 있어요."
    >
      <Link to={ROUTES.bizCreate.path} className={buttonClassName({ variant: 'point' })}>
        상품 생성 도우미로 가기
      </Link>
    </EmptyState>
  );
}
