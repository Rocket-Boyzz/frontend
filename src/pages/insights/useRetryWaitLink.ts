import { useId } from 'react';
import type { InsightFailureNoticeProps } from './InsightFailureNotice';

type FailureForWait = Omit<InsightFailureNoticeProps, 'canRetry' | 'lead'>;

/**
 * 지난 리포트를 보이는 중 새로 만들기가 실패해 30초 기다리는 동안(ROC-64)의 연결.
 * 머리의 새로 만들기와 안내 아래 다시 시도가 "잠시 후 다시 시도해 주세요." 한 문장을 같이 설명으로 쓰도록,
 * 문장을 가진 실패 안내(InsightFailureNotice)에 id를 내려 주고 같은 id를 머리에 넘긴다. 화면에는 그 문장이 한 번만 보인다.
 * 하루 한 번 제한(canCreateToday false)이 먼저라 그때는 대기를 보이지 않는다(머리가 제한 안내를 보인다).
 */
export function useRetryWaitLink(failure: FailureForWait | undefined, canCreateToday: boolean) {
  const retryHintId = useId();
  const isRetryWaiting = Boolean(
    failure && failure.view.kind === 'failed' && failure.isRetryWaiting && canCreateToday,
  );
  return {
    /** 머리의 새로 만들기에 넘긴다 */
    head: { isRetryWaiting, waitHintId: retryHintId },
    /** FailureBlock에 넘길 실패 안내 값 */
    failure: failure && { ...failure, retryHintId },
  };
}
