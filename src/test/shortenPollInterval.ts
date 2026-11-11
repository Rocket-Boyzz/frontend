import { vi, type MockInstance } from 'vitest';
import { AI_JOB_POLL_INTERVAL_MS } from '../api/aiJobs';

/** 줄인 뒤의 작업 조회 간격(ms). 화면이 다음 조회를 기다리는 시간이 이 값이 된다. */
const SHORTENED_POLL_INTERVAL_MS = 50;

/**
 * AI 작업 조회 간격(2초)만 짧게 줄여 시나리오가 2초씩 기다리지 않게 한다.
 * 간격이 2초인 것은 각 작업 훅의 단위 테스트가 확인한다(AI_JOB_POLL_INTERVAL_MS).
 * 다른 대기(디바운스·재시도 등)는 그대로 둔다. 돌려받은 spy를 시나리오가 끝날 때 mockRestore()로 되돌린다.
 */
export function shortenPollInterval(): MockInstance<typeof setTimeout> {
  const realSetTimeout = globalThis.setTimeout;
  return vi
    .spyOn(globalThis, 'setTimeout')
    .mockImplementation(((handler: TimerHandler, delay?: number, ...args: unknown[]) =>
      realSetTimeout(
        handler,
        delay === AI_JOB_POLL_INTERVAL_MS ? SHORTENED_POLL_INTERVAL_MS : delay,
        ...args,
      )) as typeof setTimeout);
}
