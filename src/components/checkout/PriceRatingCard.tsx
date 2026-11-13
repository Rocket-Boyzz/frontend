import { useId } from 'react';
import type { PriceRating } from '../../api/virtualOrders';
import { Icon } from '../ui';
import { cx } from '../ui/classNames';
import { tabChipClassName } from '../ui/tabChipStyles';

/** 답 3개. 순서는 FR-028·Figma Price Rating Bundle(ROC-315), 문구 "비싸요/적당해요/싸요"는 2026-11-12 사용자 결정이다(PoC 문구와 같다, Guide D19의 "비싸다/적절하다/싸다 통일"을 바꿈). */
const PRICE_RATING_OPTIONS: ReadonlyArray<{ value: PriceRating; label: string }> = [
  { value: 'expensive', label: '비싸요' },
  { value: 'fair', label: '적당해요' },
  { value: 'cheap', label: '싸요' },
];

/** 묶음 하나의 진행 상태. idle=아직 고르지 않음, submitting=보내는 중, confirmed=저장됨(곧 사라짐), error=저장하지 못함(다시 고를 수 있음). */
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
 * 가격 평가 묶음(Figma Price Rating Bundle 791:258, ROC-315): 상품 이름 + 답 3개. 마이페이지 배송 완료 주문 카드 하단이 상품마다 하나씩 가로로 나열한다(공통 ADR-071 결정 10).
 * 폭 240(w-60)·안쪽 여백 12·bg/sunken의 작은 타일이라 부르는 쪽(OrderPriceRatings)이 가로 스크롤 영역 안에 줄지어 놓는다.
 * 타일 맨 아래 안내 자리(최소 높이 18)는 늘 비워 두고 보내는 중·저장됨·실패 안내를 보인다. 자리가 이미 있어 안내가 나타나도 높이가 바뀌지 않는다.
 * 실패 안내는 안쪽 폭 216 안에 한 줄로 들어가는 짧은 문구여야 한다(두 줄이 되면 높이가 바뀐다). break-keep으로 단어 중간에서 끊기지 않게 한다.
 * 답을 고르면 바로 제출한다(고른 칩은 눌린 모양). 칩은 토글이 아니라 일반 버튼이라 aria-pressed를 쓰지 않는다(radio로도 하지 않는다: 방향키만으로 고르면 바로 제출된다).
 * 칩의 접근 가능한 이름은 "비싸요, 상품 이름"처럼 보이는 글자로 시작해 상품을 덧붙인다(WCAG 2.5.3). 어떤 답을 골랐는지는 안내 영역의 "보내는 중…"·"응답했어요"가 알린다.
 * 보내는 중에는 칩이 aria-disabled라 포커스를 잃지 않는다. 칩 세 개는 줄바꿈 없이 한 줄이다(Figma options 791:236).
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
      className={cx('flex w-60 shrink-0 flex-col gap-2 rounded-md bg-sunk p-3', className)}
    >
      <p id={nameId} className="text-body-sm break-keep text-fg2">
        {productName}
      </p>
      <div className="flex gap-2">
        {PRICE_RATING_OPTIONS.map((option) => (
          <button
            key={option.value}
            type="button"
            aria-label={`${option.label}, ${productName}`}
            aria-disabled={isLocked || undefined}
            className={tabChipClassName({
              selected: value === option.value,
              className: cx(status === 'submitting' && 'cursor-wait'),
            })}
            onClick={() => handleSelect(option.value)}
          >
            {option.label}
          </button>
        ))}
      </div>
      <div className="min-h-4.5">
        {/* 답을 고르면 바뀌는 안내라 정중하게 알린다. 안내가 없으면 비어 있다. */}
        <p
          aria-live="polite"
          className={cx('text-caption', status === 'confirmed' ? 'text-ok' : 'text-cap')}
        >
          {status === 'submitting' && SUBMITTING_MESSAGE}
          {status === 'confirmed' && (
            <span className="flex items-center gap-1">
              <Icon name="check" size={14} />
              {CONFIRMED_MESSAGE}
            </span>
          )}
        </p>
        {status === 'error' && (
          <p role="alert" className="text-caption break-keep text-err">
            {errorMessage}
          </p>
        )}
      </div>
    </div>
  );
}
