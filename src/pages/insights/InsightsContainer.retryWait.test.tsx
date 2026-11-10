import { QueryClientProvider } from '@tanstack/react-query';
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiError } from '../../api/apiError';
import { serveDashboardMetrics } from '../../test/dashboardMetricsApi';
import { createTestQueryClient } from '../../test/renderWithRoute';
import { MOCK_COMPANY_PRODUCTS, MOCK_HELD_PRODUCT } from '../dashboard/dashboardMocks';
import { createMockInsightHistoryApi, createMockInsightRecords } from './insightMocks';
import { InsightsContainer } from './InsightsContainer';
import {
  AI_JOB_POLL_INTERVAL_MS,
  INSIGHT_POLL_TIMEOUT_MS,
  type InsightJobApi,
} from './useInsightJob';
import { INSIGHT_RETRY_WAIT_MS } from './useRetryCooldown';

/*
 * ROC-64 실패하면 같은 상품·기간의 다시 시도를 30초 동안 막는다(사용자 결정 2026-11-10).
 * TC 시나리오 없음: ROC-64 — 실패한 뒤 같은 상품·기간의 다시 시도는 30초 동안 막히고 "잠시 후 다시 시도해 주세요."를 보인다(qa 시나리오 추가 요청).
 */

const HELD = MOCK_HELD_PRODUCT; // 생성 기록이 없어 요청 전부터 "리포트 만들기"가 있다.
const OTHER = MOCK_COMPANY_PRODUCTS[1];
const WAIT_SENTENCE = '잠시 후 다시 시도해 주세요.';

let server: ReturnType<typeof serveDashboardMetrics> | undefined;

beforeEach(() => {
  server = serveDashboardMetrics();
  vi.useFakeTimers({ shouldAdvanceTime: true });
});
afterEach(() => {
  vi.useRealTimers();
  server?.restore();
  server = undefined;
});

/** 접수는 늘 받고, 조회하면 일반 실패(FAILED)로 끝나는 서버. 접수 횟수를 센다. */
function failingApi(): InsightJobApi & { submit: ReturnType<typeof vi.fn> } {
  let accepted = 0;
  return {
    submit: vi.fn(async () => {
      accepted += 1;
      return {
        jobId: `job-${accepted}`,
        type: 'insight' as const,
        status: 'CREATED' as const,
        statusUrl: '',
      };
    }),
    getJob: async (jobId) => ({
      jobId,
      type: 'insight',
      status: 'FAILED',
      traceId: 'run-1',
      error: { code: 'INSIGHT_FAILED', message: '서버 문구' },
    }),
  };
}

function renderAt(
  productId: string,
  insightApi: InsightJobApi,
  insightHistoryApi?: Parameters<typeof InsightsContainer>[0]['insightHistoryApi'],
) {
  return render(
    <QueryClientProvider client={createTestQueryClient()}>
      <MemoryRouter initialEntries={[`/biz/admin?tab=insights&product=${productId}`]}>
        <InsightsContainer insightApi={insightApi} insightHistoryApi={insightHistoryApi} />
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

async function panel() {
  return within(await screen.findByRole('region', { name: 'AI 인사이트 리포트' }));
}

/**
 * 지금 화면의 리포트 칸. 상태가 바뀌면(생성 중 → 실패) 칸이 다시 그려지므로 오래된 칸을 붙들지 않고 매번 새로 찾는다.
 */
function currentPanel() {
  return within(screen.getByRole('region', { name: 'AI 인사이트 리포트' }));
}

/** 칸이 다시 그려지는 것을 기다리며 실패 안내를 찾는다. */
function findFailureAlert() {
  return waitFor(() => currentPanel().getByRole('alert'));
}

function retryButtons() {
  return currentPanel().queryAllByRole<HTMLButtonElement>('button', { name: '다시 시도' });
}

const advance = (ms: number) => act(() => vi.advanceTimersByTimeAsync(ms));

/** 리포트 만들기를 눌러 첫 조회까지 지나 실패 화면이 뜨게 한다. */
async function createAndFail() {
  fireEvent.click(await (await panel()).findByRole('button', { name: '리포트 만들기' }));
  await advance(AI_JOB_POLL_INTERVAL_MS);
  await findFailureAlert();
}

describe('ROC-64 실패하면 같은 상품·기간의 다시 시도를 30초 동안 막는다', () => {
  it('실패하면 다시 시도가 막히고 안내를 보이며, 30초가 지나면 저절로 풀려 다시 시도할 수 있다', async () => {
    const api = failingApi();
    renderAt(HELD.id, api);
    await createAndFail();

    expect(await findFailureAlert()).toHaveTextContent(
      '리포트를 만들지 못했어요. 생성 중 오류가 발생했어요. 잠시 후 다시 시도해 주세요.',
    );
    // 실패 문구가 이미 그 문장을 담고 있어 같은 문장은 한 번만 보인다.
    expect(currentPanel().getAllByText(new RegExp(WAIT_SENTENCE))).toHaveLength(1);
    expect(retryButtons()).toHaveLength(2);
    for (const retry of retryButtons()) {
      expect(retry).toBeDisabled();
      expect(retry).toHaveAccessibleDescription(new RegExp(`${WAIT_SENTENCE}$`));
      fireEvent.click(retry);
    }
    expect(api.submit).toHaveBeenCalledTimes(1);

    // 실패를 안 시점(첫 조회)부터 30초다. 가짜 시계가 실제 시간도 따라가므로 경계에서 5초씩 여유를 둔다.
    await advance(INSIGHT_RETRY_WAIT_MS - 5000);
    expect(retryButtons()[0]).toBeDisabled();
    await advance(5000);
    for (const retry of retryButtons()) expect(retry).toBeEnabled();
    expect(retryButtons()[0]).not.toHaveAttribute('aria-describedby');

    fireEvent.click(retryButtons()[0]);
    expect(api.submit).toHaveBeenCalledTimes(2);
  });

  it('다른 상품을 봤다가 돌아와도 그 상품·기간의 남은 대기를 지키고, 다른 상품은 막지 않는다', async () => {
    const api = failingApi();
    renderAt(HELD.id, api);
    await createAndFail();
    await advance(10_000);

    fireEvent.change(screen.getByLabelText('상품'), { target: { value: OTHER.id } });
    await panel();
    // 다른 상품에는 실패 안내가 없어 막히는 다시 시도도 없다.
    expect(retryButtons()).toHaveLength(0);
    await advance(10_000);

    fireEvent.change(screen.getByLabelText('상품'), { target: { value: HELD.id } });
    // 실패를 안 지 20초가 지났다. 아직 10초쯤 남았다.
    expect(retryButtons()[0]).toBeDisabled();
    await advance(INSIGHT_RETRY_WAIT_MS - 20_000 + 2000);
    for (const retry of retryButtons()) expect(retry).toBeEnabled();
  });

  it('다시 시도했다가 또 실패하면 그 시점부터 30초를 다시 센다', async () => {
    const api = failingApi();
    renderAt(HELD.id, api);
    await createAndFail();
    await advance(INSIGHT_RETRY_WAIT_MS);
    fireEvent.click(retryButtons()[0]);
    await advance(AI_JOB_POLL_INTERVAL_MS);

    expect(api.submit).toHaveBeenCalledTimes(2);
    expect(retryButtons()[0]).toBeDisabled();
    await advance(INSIGHT_RETRY_WAIT_MS);
    expect(retryButtons()[0]).toBeEnabled();
  });

  it('요청 단계 실패(429)도 같은 다시 시도 버튼이라 30초 막고, 실패 문구에 없는 안내 문장을 한 번 보인다', async () => {
    const api = failingApi();
    api.submit = vi.fn(async () => {
      throw new ApiError({ status: 429, code: 'RATE_LIMITED', message: '요청이 너무 많아요.' });
    });
    renderAt(HELD.id, api);
    fireEvent.click(await (await panel()).findByRole('button', { name: '리포트 만들기' }));

    expect(await findFailureAlert()).toHaveTextContent(
      '리포트를 만들지 못했어요. 요청이 너무 많아요.',
    );
    expect(currentPanel().getAllByText(WAIT_SENTENCE)).toHaveLength(1);
    expect(retryButtons()[0]).toBeDisabled();
    await advance(INSIGHT_RETRY_WAIT_MS);
    expect(currentPanel().queryByText(WAIT_SENTENCE)).not.toBeInTheDocument();
    expect(retryButtons()[0]).toBeEnabled();
  });

  it('폴링 상한(5분)으로 멈춘 실패도 30초 막는다', async () => {
    const api = failingApi();
    api.getJob = async (jobId) => ({ jobId, type: 'insight', status: 'RUNNING' });
    renderAt(HELD.id, api);
    fireEvent.click(await (await panel()).findByRole('button', { name: '리포트 만들기' }));
    await advance(INSIGHT_POLL_TIMEOUT_MS + AI_JOB_POLL_INTERVAL_MS);

    expect(await findFailureAlert()).toHaveTextContent('생성이 오래 걸리고 있어요.');
    expect(retryButtons()[0]).toBeDisabled();
    await advance(INSIGHT_RETRY_WAIT_MS);
    expect(retryButtons()[0]).toBeEnabled();
  });

  it('표본 부족(NO_DATA)으로 끝난 "다시 만들기"는 막지 않는다', async () => {
    const api = failingApi();
    api.getJob = async (jobId) => ({
      jobId,
      type: 'insight',
      status: 'FAILED',
      error: { code: 'NO_DATA', message: '수집된 반응이 없어요.' },
    });
    renderAt(HELD.id, api);
    fireEvent.click(await (await panel()).findByRole('button', { name: '리포트 만들기' }));
    await advance(AI_JOB_POLL_INTERVAL_MS);

    await waitFor(() =>
      expect(currentPanel().getByRole('button', { name: '다시 만들기' })).toBeEnabled(),
    );
  });

  it('지난 리포트가 있는 상품에서 실패하면 머리의 새로 만들기도 30초 막히고, 풀리면 같이 켜진다', async () => {
    const api = failingApi();
    // 서버 시계가 하루 뒤라 오늘 만든 기록이 없어 새로 만들기가 켜져 있다.
    const records = createMockInsightRecords({ now: () => new Date('2026-10-27T03:00:00Z') });
    renderAt(MOCK_COMPANY_PRODUCTS[0].id, api, createMockInsightHistoryApi({ records }));
    const create = async () => (await panel()).findByRole('button', { name: '새로 만들기' });
    const button = await create();
    await waitFor(() => expect(button).toBeEnabled());
    fireEvent.click(button);
    await advance(AI_JOB_POLL_INTERVAL_MS);
    await findFailureAlert();

    const newReport = currentPanel().getByRole('button', { name: '새로 만들기' });
    expect(newReport).toBeDisabled();
    expect(newReport).toHaveAccessibleDescription(/잠시 후 다시 시도해 주세요\.$/);
    expect(retryButtons()[0]).toBeDisabled();
    expect(currentPanel().getAllByText(new RegExp(WAIT_SENTENCE))).toHaveLength(1);

    await advance(INSIGHT_RETRY_WAIT_MS);
    expect(currentPanel().getByRole('button', { name: '새로 만들기' })).toBeEnabled();
    expect(retryButtons()[0]).toBeEnabled();
  });
});
