import { Link } from 'react-router';
import { Skeleton } from '../ui';
import { cx, FOCUS_RING } from '../ui/classNames';
import { formatPrice } from './formatPrice';
import { productDetailPath } from './productPaths';
import { ProductImage } from './ProductImage';
import type { ProductSummary } from './productTypes';

/**
 * 상품 카드 목록 칸. Figma Product Card/Consumer(94:119) Size=S는 모바일 2열(173, 간격 12·20),
 * Size=L은 데스크톱 4열(276, 간격 16·24)이다. 1280px 이상에서 L 배치를 쓴다.
 */
export const PRODUCT_GRID_CLASS =
  'grid grid-cols-2 gap-x-3 gap-y-5 xl:grid-cols-4 xl:gap-x-4 xl:gap-y-6';

interface ProductCardProps {
  product: ProductSummary;
}

/**
 * 장보기·홈 상품 카드(94:119). 누르면 상품 상세 페이지로 간다.
 * Figma의 Type(출시 예정·기존 상품) 변형은 모양이 같고, 화면에서는 구분하지 않는다(D21).
 */
export function ProductCard({ product }: ProductCardProps) {
  return (
    <Link
      to={productDetailPath(product.id)}
      className={cx('flex flex-col gap-2 rounded-md', FOCUS_RING)}
    >
      {/* 상품명이 바로 아래에 있어 이미지는 장식으로 둔다. */}
      <ProductImage imageUrl={product.imageUrl} alt="" className="w-full" />
      <div className="flex flex-col gap-1 break-words">
        <p className="text-body-sm text-fg xl:text-body">{product.name}</p>
        <p className="text-caption text-cap">{product.unitLabel}</p>
        <p className="text-body-strong text-fg xl:text-h3">{formatPrice(product.price)}</p>
      </div>
    </Link>
  );
}

/**
 * 카드 자리표시(SCR-005 불러오는 중 199:2817·199:3103의 카드).
 * Figma 자리표시 막대의 높이 14.7·12.6px은 글자 높이를 비율로 줄인 값이라 가까운 4px 단위(14·12)로 맞췄다.
 */
export function ProductCardSkeleton() {
  return (
    <div className="flex flex-col gap-2">
      <div className="flex aspect-square w-full flex-col items-center justify-center gap-2 rounded-md bg-sunk">
        <Skeleton className="h-4 w-10" />
        <Skeleton className="h-3 w-19" />
      </div>
      <div className="flex flex-col gap-1">
        <Skeleton className="h-3.5 w-9/10" />
        <Skeleton className="h-3 w-10" />
        <Skeleton className="h-3.5 w-12.5 xl:h-4 xl:w-16" />
      </div>
    </div>
  );
}
