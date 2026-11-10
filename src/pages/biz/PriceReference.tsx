import { Button, Skeleton, SkeletonGroup } from '../../components/ui';
import {
  insufficientText,
  PRICE_REFERENCE_ERROR_TEXT,
  PRICE_REFERENCE_IDLE_TEXT,
  PRICE_REFERENCE_LOADING_LABEL,
  PRICE_REFERENCE_NOT_FOUND_TEXT,
  priceStatsShortText,
  priceStatsText,
} from './priceReferenceText';
import type { PriceReferenceState } from './productCreateTypes';

type TextState = Exclude<
  PriceReferenceState,
  { status: 'loading' } | { status: 'error' } | { status: 'ok' }
>;

function referenceText(state: TextState): string {
  switch (state.status) {
    case 'idle':
      return PRICE_REFERENCE_IDLE_TEXT;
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
      // 입력칸의 aria-describedby가 로딩 중에도 이 id를 가리키므로 같은 id로 감싼다(읽히는 내용은 로딩 안내).
      return (
        <div id={id}>
          <SkeletonGroup label={PRICE_REFERENCE_LOADING_LABEL} className="py-0.75">
            <Skeleton className="h-3 w-full" />
          </SkeletonGroup>
        </div>
      );
    case 'error':
      // Figma에 없는 상태. 오류는 Notice(error)처럼 role="alert"로 알리고 요청 ID를 함께 보인다.
      // 다시 시도 버튼은 공통 Button(default, S).
      return (
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
          <div id={id} role="alert" className="text-caption text-cap">
            <p>{state.error.message || PRICE_REFERENCE_ERROR_TEXT}</p>
            {state.error.requestId && (
              <dl className="flex flex-wrap gap-1">
                <dt>요청 ID</dt>
                <dd className="break-all">{state.error.requestId}</dd>
              </dl>
            )}
          </div>
          {onRetry && (
            <Button size="sm" onClick={onRetry} aria-describedby={id}>
              다시 시도
            </Button>
          )}
        </div>
      );
    case 'ok':
      // 사용자 결정: 모바일은 Figma 우선(53:1312 짧은 문구), 데스크톱은 FR-007 전체 문구(비교 기준·갱신 시점).
      return (
        <p id={id} className="text-caption text-cap">
          <span className="xl:hidden">{priceStatsShortText(state.stats)}</span>
          <span className="max-xl:hidden">{priceStatsText(state.stats)}</span>
        </p>
      );
    default:
      return (
        <p id={id} className="text-caption text-cap">
          {referenceText(state)}
        </p>
      );
  }
}
