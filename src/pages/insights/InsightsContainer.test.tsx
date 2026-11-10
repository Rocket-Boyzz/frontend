import { QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { getInsightJob, submitInsight } from '../../api/insights';
import { serveDashboardMetrics } from '../../test/dashboardMetricsApi';
import { createTestQueryClient } from '../../test/renderWithRoute';
import { MOCK_COMPANY_PRODUCTS } from '../dashboard/dashboardMocks';
import type { DashboardPeriod } from '../dashboard/dashboardTypes';
import {
  createMockInsightApi,
  createMockInsightHistoryApi,
  createMockInsightRecords,
  MOCK_INSIGHT_HISTORY,
} from './insightMocks';
import { InsightsContainer } from './InsightsContainer';
import type { InsightHistoryList } from './insightTypes';
import { CREATE_RECHECK_INTERVAL_MS, type InsightHistoryApi } from './useInsightHistory';

/*
 * ROC-222 새로 만들기 가능 여부를 서버 응답(생성 기록 목록의 canCreateToday)으로 정하는 화면 연결.
 * 가짜 서버(serveDashboardMetrics)가 인사이트 요청에도 서버 응답 모양으로 답하고, 서버 시계(insightRecords.now)는
 * 브라우저 시계(목 기준일 2026-10-25 12:00 KST)와 따로 정한다.
 * TC 시나리오 없음: ROC-222 — 새로 만들기 잠금은 서버 canCreateToday만 따르고 같은 날 재요청(202 COMPLETED)은 결과와 잠금으로 보인다(qa 시나리오 추가 요청).
 */

const CREATED_TODAY_HINT = '오늘 이미 만들었어요. 자정(00:00) 이후 다시 만들 수 있어요.';

let server: ReturnType<typeof serveDashboardMetrics> | undefined;

afterEach(() => {
  server?.restore();
  server = undefined;
});

function renderInsights(props: Parameters<typeof InsightsContainer>[0] = {}) {
  return render(
    <QueryClientProvider client={createTestQueryClient()}>
      <MemoryRouter>
        <InsightsContainer {...props} />
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

async function panel() {
  return within(await screen.findByRole('region', { name: 'AI 인사이트 리포트' }));
}

/** 생성 기록을 불러와 고른 기록의 리포트까지 그려진 뒤의 새로 만들기 버튼 */
async function createButton() {
  const reportPanel = await panel();
  await screen.findByRole('region', { name: '한 줄 결론' });
  return reportPanel.getByRole('button', { name: '새로 만들기' });
}

describe('ROC-222 새로 만들기 버튼은 서버의 canCreateToday만 따른다(PC 시계가 틀려도)', () => {
  it('서버 시계로 오늘 기록이 없으면 켜지고, 브라우저 시계로는 오늘인 기록(2026-10-25)이 있어도 판단에 쓰지 않는다', async () => {
    // 브라우저(가짜 서버가 고정한 Date)는 2026-10-25라 10-25 기록이 "오늘"이다. 서버는 10-27이라 오늘 기록이 없다.
    server = serveDashboardMetrics(undefined, {
      insightRecords: createMockInsightRecords({ now: () => new Date('2026-10-27T03:00:00Z') }),
    });
    renderInsights();

    const button = await createButton();
    expect(button).toBeEnabled();
    expect(button).toHaveAccessibleDescription(
      '최신 데이터로 새 리포트를 만들 수 있어요. 하루에 한 번 만들 수 있어요.',
    );
  });

  it('서버 시계로 오늘 기록이 있으면 잠기고 자정 안내를 보인다(브라우저 시계가 하루 전이어도)', async () => {
    // 서버는 2026-10-26이라 10-26 09:12 기록이 오늘이다. 브라우저는 하루 전(10-25)이라 그 기록이 아직 오지 않은 날의 것이다.
    server = serveDashboardMetrics(undefined, {
      insightRecords: createMockInsightRecords({
        items: [MOCK_INSIGHT_HISTORY[0]],
        now: () => new Date('2026-10-26T03:00:00Z'),
      }),
    });
    renderInsights();

    const button = await createButton();
    expect(button).toBeDisabled();
    expect(button).toHaveAccessibleDescription(CREATED_TODAY_HINT);
  });
});

describe('ROC-222 같은 날 다시 요청하면 서버가 결과를 다시 쓰고(202 COMPLETED) 화면은 결과와 잠금을 보인다', () => {
  it('목록이 아직 true라고 알려 줘도, 접수 응답이 COMPLETED면 결과를 보이고 바로 비활성+안내로 바꾸고 목록을 다시 불러온다', async () => {
    // 서버에는 오늘(2026-10-26) 만든 기록이 있다. 다른 기기에서 만들어 이 화면의 목록은 아직 true라고 알고 있는 상황이다.
    const records = createMockInsightRecords({ now: () => new Date('2026-10-26T03:00:00Z') });
    const real = createMockInsightHistoryApi({ records });
    let listCalls = 0;
    const historyApi: InsightHistoryApi = {
      get: real.get,
      list: async (request) => {
        listCalls += 1;
        const list = await real.list(request);
        // 처음 한 번만 오래된 값(true)을 돌려주고, 다시 불러오면 서버 값을 준다.
        return listCalls === 1 ? { items: list.items, canCreateToday: true } : list;
      },
    };
    server = serveDashboardMetrics();
    renderInsights({
      insightApi: createMockInsightApi({ records }),
      insightHistoryApi: historyApi,
    });

    const button = await createButton();
    expect(button).toBeEnabled();
    expect(listCalls).toBe(1);

    fireEvent.click(button);

    // 접수 응답(COMPLETED)과 조회 결과로 기존 리포트가 다시 보이고, 버튼은 잠기고 안내가 보인다.
    await waitFor(() => expect(listCalls).toBeGreaterThanOrEqual(2));
    const reportPanel = await panel();
    await waitFor(() =>
      expect(reportPanel.getByRole('button', { name: '새로 만들기' })).toBeDisabled(),
    );
    expect(reportPanel.getByRole('button', { name: '새로 만들기' })).toHaveAccessibleDescription(
      CREATED_TODAY_HINT,
    );
    expect(reportPanel.getByText(CREATED_TODAY_HINT)).toBeInTheDocument();
    expect(reportPanel.getByText(/^3주 동안 조회자 214명 중 71명이/)).toBeInTheDocument();
    // 같은 결과를 다시 쓴 것이라 기록이 늘지 않는다.
    expect(reportPanel.getAllByRole('option')).toHaveLength(MOCK_INSIGHT_HISTORY.length);
    // 2초를 기다리는 중간 화면("만드는 중…")에 머물지 않는다.
    expect(reportPanel.queryByRole('button', { name: '만드는 중…' })).not.toBeInTheDocument();
  });

  it('가짜 서버(실제 API 함수 경유)도 같은 날 재요청을 202 COMPLETED + regenerableAt으로 돌려주고 첫 조회에서 결과를 준다', async () => {
    const records = createMockInsightRecords({ now: () => new Date('2026-10-26T03:00:00Z') });
    server = serveDashboardMetrics(undefined, { insightRecords: records });
    const period = { from: '2026-10-05', to: '2026-10-25' };

    const accepted = await submitInsight({ productId: MOCK_COMPANY_PRODUCTS[0].id, period });
    expect(accepted).toMatchObject({ status: 'COMPLETED', regenerableAt: '2026-10-26T15:00:00Z' });
    const job = await getInsightJob(accepted.jobId);
    expect(job).toMatchObject({
      status: 'COMPLETED',
      insightId: MOCK_INSIGHT_HISTORY[0].id,
      regenerableAt: '2026-10-26T15:00:00Z',
    });
    expect(job.result).toBeDefined();
    // 오류(409·429)가 아니라 정상 응답이다.
    expect(server.calls.filter((call) => call.method === 'POST')).toHaveLength(1);
  });
});

describe('ROC-222 자정이 지나면 서버에 다시 묻고, 서버가 풀면 화면을 켜 둔 채 버튼이 풀린다', () => {
  it('regenerableAt이 되면 목록을 다시 불러오고, 서버가 true로 바꾸면 버튼이 풀린다', async () => {
    server = serveDashboardMetrics();
    const records = createMockInsightRecords({ now: () => new Date('2026-10-26T03:00:00Z') });
    const real = createMockInsightHistoryApi({ records });
    let calls = 0;
    // 브라우저 시계는 가짜 서버가 2026-10-25 12:00 KST로 고정했다. 그보다 0.3초 뒤를 regenerableAt으로 주면 최소 지연(1분)이 적용된다.
    // 실제 1분을 기다릴 수 없어 그 지연(CREATE_RECHECK_INTERVAL_MS)으로 거는 타이머만 50ms로 줄인다.
    const regenerableAt = new Date(Date.now() + 300).toISOString();
    const realSetTimeout = globalThis.setTimeout;
    const timerSpy = vi
      .spyOn(globalThis, 'setTimeout')
      .mockImplementation(((handler: TimerHandler, delay?: number, ...args: unknown[]) =>
        realSetTimeout(
          handler,
          delay === CREATE_RECHECK_INTERVAL_MS ? 50 : delay,
          ...args,
        )) as typeof setTimeout);
    const historyApi: InsightHistoryApi = {
      get: real.get,
      list: async (request: { productId: string; period: DashboardPeriod }) => {
        calls += 1;
        const list = await real.list(request);
        const next: InsightHistoryList =
          calls === 1
            ? { items: list.items, canCreateToday: false, regenerableAt }
            : { items: list.items, canCreateToday: true };
        return next;
      },
    };
    renderInsights({ insightHistoryApi: historyApi });

    expect(await createButton()).toBeDisabled();
    await waitFor(() => expect(calls).toBe(2));
    const reportPanel = await panel();
    await waitFor(() =>
      expect(reportPanel.getByRole('button', { name: '새로 만들기' })).toBeEnabled(),
    );
    expect(reportPanel.queryByText(CREATED_TODAY_HINT)).not.toBeInTheDocument();
    timerSpy.mockRestore();
  });

  it('창이 포커스를 받으면 목록을 다시 불러와 다른 기기에서 바뀐 값을 따른다', async () => {
    server = serveDashboardMetrics();
    const records = createMockInsightRecords({ now: () => new Date('2026-10-26T03:00:00Z') });
    const real = createMockInsightHistoryApi({ records });
    let locked = false;
    const historyApi: InsightHistoryApi = {
      get: real.get,
      list: async (request) => {
        const list = await real.list(request);
        return locked ? list : { items: list.items, canCreateToday: true };
      },
    };
    renderInsights({ insightHistoryApi: historyApi });
    expect(await createButton()).toBeEnabled();

    locked = true;
    window.dispatchEvent(new Event('focus'));
    const reportPanel = await panel();
    await waitFor(() =>
      expect(reportPanel.getByRole('button', { name: '새로 만들기' })).toBeDisabled(),
    );
  });
});

describe('ROC-222 목록 조회 실패·로딩 중 버튼', () => {
  it('목록 조회가 실패하면 기록 없음 화면의 리포트 만들기는 켜 둔다(서버가 같은 날 결과를 재사용한다)', async () => {
    server = serveDashboardMetrics();
    const historyApi: InsightHistoryApi = {
      get: vi.fn(),
      list: vi.fn(async () => {
        throw new Error('network');
      }),
    };
    renderInsights({ insightHistoryApi: historyApi });
    const reportPanel = await panel();
    // 목록 오류는 다시 시도로 보이고 막지 않는다(새로 만들기 버튼은 이 화면에 없다).
    expect(await reportPanel.findByRole('alert')).toHaveTextContent(
      '생성 기록을 불러오지 못했어요.',
    );
    expect(reportPanel.getByRole('button', { name: '다시 시도' })).toBeEnabled();
  });
});
