import { Button, Skeleton, SkeletonGroup } from '../../components/ui';
import {
  insufficientText,
  PRICE_REFERENCE_ERROR_TEXT,
  PRICE_REFERENCE_IDLE_TEXT,
  PRICE_REFERENCE_LOADING_LABEL,
  PRICE_REFERENCE_NOT_FOUND_TEXT,
  priceStatsText,
} from './priceReferenceText';
import type { PriceReferenceState } from './productCreateTypes';

type TextState = Exclude<PriceReferenceState, { status: 'loading' } | { status: 'error' }>;

function referenceText(state: TextState): string {
  switch (state.status) {
    case 'idle':
      return PRICE_REFERENCE_IDLE_TEXT;
    case 'ok':
      return priceStatsText(state.stats);
    case 'insufficient':
      return insufficientText(state.sampleCount);
    case 'not-found':
      return PRICE_REFERENCE_NOT_FOUND_TEXT;
  }
}

interface PriceReferenceProps {
  /** 테스트 가격 입력칸의 aria-describedby로 연결할 id. */
  id: string;
  state: PriceReferenceState;
  onRetry?: () => void;
}

/**
 * 테스트 가격 칸 아래 가격 참고(FR-007). Figma는 테스트 가격 Field의 도움말 자리(Caption, text/caption)에 보인다.
 * 서버가 계산한 값만 보여 주고, 참고 가격을 테스트 가격으로 채우지 않는다(BR-015·ADR-014).
 */
export function PriceReference({ id, state, onRetry }: PriceReferenceProps) {
  switch (state.status) {
    case 'loading':
      // Figma에 없는 상태. 도움말 한 줄(Caption, 줄 높이 18px)에 맞춘 Skeleton.
      return (
        <SkeletonGroup label={PRICE_REFERENCE_LOADING_LABEL} className="py-0.75">
          <Skeleton className="h-3 w-full" />
        </SkeletonGroup>
      );
    case 'error':
      // Figma에 없는 상태. 다시 시도 버튼은 공통 Button(default, S).
      return (
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
          <p id={id} className="text-caption text-cap">
            {state.error.message || PRICE_REFERENCE_ERROR_TEXT}
          </p>
          {onRetry && (
            <Button size="sm" onClick={onRetry} aria-describedby={id}>
              다시 시도
            </Button>
          )}
        </div>
      );
    default:
      return (
        <p id={id} className="text-caption text-cap">
          {referenceText(state)}
        </p>
      );
  }
}
