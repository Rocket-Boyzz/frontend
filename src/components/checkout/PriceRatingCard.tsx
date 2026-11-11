import { useId } from 'react';
import { formatPrice } from '../shop/formatPrice';
import { Icon, TabChip } from '../ui';
import { cx } from '../ui/classNames';
import type { PriceRating, PriceRatingItem } from './checkoutTypes';

/** 답 3개. 순서와 문구는 FR-028·Figma Price Rating(94:142). */
const PRICE_RATING_OPTIONS: ReadonlyArray<{ value: PriceRating; label: string }> = [
  { value: 'expensive', label: '비싸다' },
  { value: 'fair', label: '적절하다' },
  { value: 'cheap', label: '싸다' },
];

export interface PriceRatingCardProps {
  item: PriceRatingItem;
  /** 고른 답. 아직 답하지 않았으면 null. */
  value: PriceRating | null;
  onChange: (rating: PriceRating) => void;
  className?: string;
}

/**
 * 가격 평가 카드(Figma Price Rating 94:142). 미응답이어도 주문은 완료되고, 답한 뒤에도 다른 답으로 바꿀 수 있다.
 * 가상 주문 완료(SCR-010)와 마이페이지 미응답 가격 평가(SCR-012, D19)가 같이 쓴다.
 */
export function PriceRatingCard({ item, value, onChange, className }: PriceRatingCardProps) {
  const titleId = useId();
  const productId = useId();
  const isAnswered = value !== null;

  return (
    <div
      role="group"
      aria-labelledby={`${titleId} ${productId}`}
      className={cx('flex flex-col gap-2.5 rounded-md bg-tint p-4', className)}
    >
      <p id={titleId} className="text-body-strong text-fg">
        이 가격, 어떠세요? (선택)
      </p>
      <p id={productId} className="text-body-sm break-keep text-sub">
        {item.productName} · {formatPrice(item.price)}
      </p>
      <div className="flex flex-wrap gap-2">
        {PRICE_RATING_OPTIONS.map((option) => (
          <TabChip
            key={option.value}
            selected={value === option.value}
            onClick={() => onChange(option.value)}
          >
            {option.label}
          </TabChip>
        ))}
      </div>
      {/* 답을 고르면 바뀌는 안내라 화면 읽기 프로그램에 정중하게 알린다. */}
      <p aria-live="polite" className={cx('text-caption', isAnswered ? 'text-ok' : 'text-cap')}>
        {isAnswered ? (
          <span className="inline-flex items-center gap-1">
            <Icon name="check" size={14} />
            응답했어요. 다른 답으로 바꿀 수 있어요.
          </span>
        ) : (
          '응답하지 않아도 주문은 완료돼요. 응답은 이름 없이 집계돼요.'
        )}
      </p>
    </div>
  );
}
