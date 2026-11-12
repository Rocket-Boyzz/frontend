import { useId } from 'react';
import type { PriceRating } from '../../api/virtualOrders';
import { Icon, TabChip } from '../ui';
import { cx } from '../ui/classNames';

/** 답 3개. 순서와 문구는 FR-028·Figma Price Rating(94:142)·Price Rating Row(ROC-315). */
const PRICE_RATING_OPTIONS: ReadonlyArray<{ value: PriceRating; label: string }> = [
  { value: 'expensive', label: '비싸다' },
  { value: 'fair', label: '적절하다' },
  { value: 'cheap', label: '싸다' },
];

/** 한 줄의 진행 상태. idle=아직 고르지 않음, submitting=보내는 중, confirmed=저장됨(곧 사라짐), error=저장하지 못함(다시 고를 수 있음). */
export type PriceRatingStatus = 'idle' | 'submitting' | 'confirmed' | 'error';

export interface PriceRatingCardProps {
  productName: string;
  /** 고른 답(보내는 중·저장됨 동안 눌린 칩). 아직 고르지 않았으면 null. */
  value: PriceRating | null;
  status?: PriceRatingStatus;
  /** 저장하지 못했을 때 보일 안내. status가 'error'일 때만 쓴다. */
  errorMessage?: string;
  /** 답을 고르면 바로 제출한다. 보내는 중·저장된 뒤에는 부르지 않는다. */
  onSelect: (rating: PriceRating) => void;
  className?: string;
}

const SUBMITTING_MESSAGE = '보내는 중…';
const CONFIRMED_MESSAGE = '응답했어요';

/**
 * 가격 평가 한 줄(Figma Price Rating Row, ROC-315): 상품 이름 + 답 3개. 마이페이지 배송 완료 주문 카드 하단이 쓴다(공통 ADR-071 결정 10).
 * 데스크톱(xl 이상)은 이름 · 안내 문구 · 답 3개가 한 줄이고, 좁은 화면은 이름 위·답 3개 아래·안내 문구가 그 아래다(Figma 제출 직후 모바일).
 * 답을 고르면 바로 제출한다(고른 칩은 눌린 모양). 보내는 중에는 칩이 aria-disabled라 포커스를 잃지 않고, 저장됐다는 확인은 화면 읽기 프로그램에 알린다.
 * 안내 문구 "응답하지 않아도 주문은 완료돼요. 응답은 이름 없이 집계돼요."는 없앴다(ROC-315).
 */
export function PriceRatingCard({
  productName,
  value,
  status = 'idle',
  errorMessage,
  onSelect,
  className,
}: PriceRatingCardProps) {
  const nameId = useId();
  const isLocked = status === 'submitting' || status === 'confirmed';

  function handleSelect(rating: PriceRating) {
    if (isLocked) return;
    onSelect(rating);
  }

  return (
    <div
      role="group"
      aria-labelledby={nameId}
      aria-busy={status === 'submitting' || undefined}
      className={cx('flex flex-col gap-2 xl:flex-row xl:items-center xl:gap-3', className)}
    >
      <p id={nameId} className="text-body-sm min-w-0 break-keep text-fg2 xl:order-1 xl:flex-1">
        {productName}
      </p>
      {/* 비어 있으면(empty:hidden) 간격도 차지하지 않는다. 답을 고르면 바뀌는 안내라 정중하게 알린다. */}
      <p
        aria-live="polite"
        className={cx(
          'text-caption empty:hidden max-xl:order-3 xl:order-2',
          status === 'confirmed' ? 'text-ok' : 'text-cap',
        )}
      >
        {status === 'submitting' && SUBMITTING_MESSAGE}
        {status === 'confirmed' && (
          <span className="inline-flex items-center gap-1">
            <Icon name="check" size={14} />
            {CONFIRMED_MESSAGE}
          </span>
        )}
      </p>
      {status === 'error' && (
        <p role="alert" className="text-caption text-err max-xl:order-3 xl:order-2">
          {errorMessage}
        </p>
      )}
      <div className="flex flex-wrap gap-2 max-xl:order-2 xl:order-3">
        {PRICE_RATING_OPTIONS.map((option) => (
          <TabChip
            key={option.value}
            selected={value === option.value}
            aria-disabled={isLocked || undefined}
            className={cx(status === 'submitting' && 'cursor-wait')}
            onClick={() => handleSelect(option.value)}
          >
            {option.label}
          </TabChip>
        ))}
      </div>
    </div>
  );
}
