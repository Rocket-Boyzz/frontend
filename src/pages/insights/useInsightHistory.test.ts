import { act, renderHook, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiError } from '../../api/apiError';
import type { DashboardPeriod } from '../dashboard/dashboardTypes';
import { MOCK_INSIGHT_RESULT } from './insightMocks';
import type { InsightHistoryItem, InsightHistoryList, InsightResult } from './insightTypes';
import {
  CREATE_RECHECK_INTERVAL_MS,
  CREATE_RECHECK_MAX_DELAY_MS,
  type InsightHistoryApi,
  recheckDelay,
  useInsightHistory,
} from './useInsightHistory';

const ALL: DashboardPeriod = { id: 'all', from: '2026-10-05', to: '2026-10-25' };
const LAST_WEEK: DashboardPeriod = { id: 'last-week', from: '2026-10-19', to: '2026-10-25' };

const OLD: InsightHistoryItem = {
  id: 'i-1',
  generatedAt: '2026-10-24T05:05:00Z',
  traceId: 'run-1',
};
const MID: InsightHistoryItem = {
  id: 'i-2',
  generatedAt: '2026-10-25T01:40:00Z',
  traceId: 'run-2',
};
const NEW: InsightHistoryItem = {
  id: 'i-3',
  generatedAt: '2026-10-26T00:12:00Z',
  traceId: 'run-3',
};

function resultOf(item: InsightHistoryItem): InsightResult {
  return { ...MOCK_INSIGHT_RESULT, traceId: item.traceId, generatedAt: item.generatedAt };
}

function fakeApi(lists: Record<string, InsightHistoryItem[]>) {
  const all = Object.values(lists).flat();
  const api = {
    list: vi.fn(async ({ productId, period }: { productId: string; period: DashboardPeriod }) => ({
      items: [...(lists[`${productId}|${period.id}`] ?? [])],
      canCreateToday: true,
    })),
    get: vi.fn(async ({ insightId }: { productId: string; insightId: string }) => {
      const item = all.find((record) => record.id === insightId);
      if (!item) throw new ApiError({ status: 404, code: 'NOT_FOUND', message: '없음' });
      return resultOf(item);
    }),
  } satisfies InsightHistoryApi;
  return api;
}

describe('ROC-229 생성 기록(useInsightHistory)', () => {
  it('고른 상품·기간의 기록을 최신순으로 불러오고 가장 최신 기록의 결과를 고른다', async () => {
    // 응답 순서가 섞여 와도 화면은 최신순이다.
    const api = fakeApi({ 'p1|all': [OLD, NEW, MID] });
    const { result } = renderHook(() => useInsightHistory(api, 'p1', ALL));
    expect(result.current.status).toBe('loading');

    await waitFor(() => expect(result.current.selected?.status).toBe('ready'));
    expect(result.current.items.map((item) => item.id)).toEqual(['i-3', 'i-2', 'i-1']);
    expect(result.current.selectedId).toBe('i-3');
    expect(result.current.selected).toEqual({ status: 'ready', result: resultOf(NEW) });
    expect(api.list).toHaveBeenCalledWith({ productId: 'p1', period: ALL });
    expect(api.get).toHaveBeenCalledWith({ productId: 'p1', insightId: 'i-3' });
  });

  it('기록이 없으면 ready·빈 목록이고 결과를 부르지 않는다', async () => {
    const api = fakeApi({});
    const { result } = renderHook(() => useInsightHistory(api, 'p1', ALL));
    await waitFor(() => expect(result.current.status).toBe('ready'));
    expect(result.current.items).toEqual([]);
    expect(result.current.selected).toBeUndefined();
    expect(api.get).not.toHaveBeenCalled();
  });

  it('다른 기록을 고르면 그 결과로 바꾸고, 한 번 불러온 결과는 다시 부르지 않는다', async () => {
    const api = fakeApi({ 'p1|all': [NEW, MID] });
    const { result } = renderHook(() => useInsightHistory(api, 'p1', ALL));
    await waitFor(() => expect(result.current.selected?.status).toBe('ready'));

    act(() => result.current.select('i-2'));
    expect(result.current.selectedId).toBe('i-2');
    await waitFor(() =>
      expect(result.current.selected).toEqual({ status: 'ready', result: resultOf(MID) }),
    );
    act(() => result.current.select('i-3'));
    expect(result.current.selected).toEqual({ status: 'ready', result: resultOf(NEW) });
    expect(api.get).toHaveBeenCalledTimes(2);
  });

  it('상품·기간을 바꾸면 그 조합의 기록만 불러오고, 돌아오면 고른 기록이 남아 있다', async () => {
    const api = fakeApi({ 'p1|all': [NEW, MID], 'p1|last-week': [OLD] });
    const { result, rerender } = renderHook(
      ({ period }: { period: DashboardPeriod }) => useInsightHistory(api, 'p1', period),
      { initialProps: { period: ALL } },
    );
    await waitFor(() => expect(result.current.selected?.status).toBe('ready'));
    act(() => result.current.select('i-2'));

    rerender({ period: LAST_WEEK });
    await waitFor(() => expect(result.current.selectedId).toBe('i-1'));
    expect(result.current.items).toEqual([OLD]);

    rerender({ period: ALL });
    expect(result.current.selectedId).toBe('i-2');
  });

  it('새로 만든 결과는 목록 맨 앞에 넣고 고른다', async () => {
    const api = fakeApi({ 'p1|all': [MID] });
    const { result } = renderHook(() => useInsightHistory(api, 'p1', ALL));
    await waitFor(() => expect(result.current.selected?.status).toBe('ready'));

    act(() => result.current.add({ productId: 'p1', period: ALL }, NEW, resultOf(NEW)));
    expect(result.current.items.map((item) => item.id)).toEqual(['i-3', 'i-2']);
    expect(result.current.selectedId).toBe('i-3');
    expect(result.current.selected).toEqual({ status: 'ready', result: resultOf(NEW) });
    expect(api.get).toHaveBeenCalledTimes(1);
  });

  it('목록을 불러오지 못하면 error이고 다시 불러올 수 있다', async () => {
    const api = fakeApi({ 'p1|all': [NEW] });
    api.list.mockRejectedValueOnce(
      new ApiError({ status: 500, code: 'INTERNAL_ERROR', message: '오류', requestId: 'req_1' }),
    );
    const { result } = renderHook(() => useInsightHistory(api, 'p1', ALL));
    await waitFor(() => expect(result.current.status).toBe('error'));
    expect(result.current.error?.requestId).toBe('req_1');

    act(() => result.current.reload());
    await waitFor(() => expect(result.current.selected?.status).toBe('ready'));
  });

  it('지난 기록의 결과를 불러오지 못해도 다시 부르면 그 기록이 보이고, 실패 뒤 다른 기록도 고를 수 있다', async () => {
    const api = fakeApi({ 'p1|all': [NEW, MID, OLD] });
    const { result } = renderHook(() => useInsightHistory(api, 'p1', ALL));
    await waitFor(() => expect(result.current.selected?.status).toBe('ready'));

    api.get.mockRejectedValueOnce(
      new ApiError({ status: 500, code: 'INTERNAL_ERROR', message: '오류', requestId: 'req_2' }),
    );
    act(() => result.current.select('i-2'));
    await waitFor(() => expect(result.current.selected?.status).toBe('error'));
    // 목록은 그대로라 기록 고르기는 계속 보인다.
    expect(result.current.status).toBe('ready');

    act(() => result.current.retrySelected());
    await waitFor(() =>
      expect(result.current.selected).toEqual({ status: 'ready', result: resultOf(MID) }),
    );
    expect(result.current.selectedId).toBe('i-2');

    api.get.mockRejectedValueOnce(new ApiError({ status: 500, code: 'X', message: '오류' }));
    act(() => result.current.select('i-1'));
    await waitFor(() => expect(result.current.selected?.status).toBe('error'));
    act(() => result.current.select('i-3'));
    expect(result.current.selected).toEqual({ status: 'ready', result: resultOf(NEW) });
  });

  it('목록을 다시 불러오면 아직 목록에 있는 고른 기록의 결과만 부르고 최신 기록을 다시 부르지 않는다', async () => {
    const api = fakeApi({ 'p1|all': [NEW, MID] });
    api.get.mockRejectedValueOnce(new ApiError({ status: 500, code: 'X', message: '오류' }));
    const { result } = renderHook(() => useInsightHistory(api, 'p1', ALL));
    await waitFor(() => expect(result.current.selected?.status).toBe('error'));
    act(() => result.current.select('i-2'));
    await waitFor(() => expect(result.current.selected?.status).toBe('ready'));
    expect(api.get).toHaveBeenCalledTimes(2);

    act(() => result.current.reload());
    await waitFor(() => expect(api.list).toHaveBeenCalledTimes(2));
    await waitFor(() => expect(result.current.status).toBe('ready'));
    expect(result.current.selectedId).toBe('i-2');
    expect(api.get).toHaveBeenCalledTimes(2);
  });

  it('목록 응답보다 새로 만든 결과가 먼저 들어와도 늦게 온 목록이 그 결과를 지우지 않고 고른 채로 둔다', async () => {
    let resolveList: (items: InsightHistoryItem[]) => void = () => {};
    const api = fakeApi({});
    api.list.mockImplementationOnce(
      () =>
        new Promise<InsightHistoryList>(
          (resolve) => (resolveList = (items) => resolve({ items, canCreateToday: true })),
        ),
    );
    const { result } = renderHook(() => useInsightHistory(api, 'p1', ALL));
    act(() => result.current.add({ productId: 'p1', period: ALL }, NEW, resultOf(NEW)));
    await act(async () => resolveList([MID]));

    expect(result.current.items.map((item) => item.id)).toEqual(['i-3', 'i-2']);
    expect(result.current.selectedId).toBe('i-3');
    expect(result.current.selected).toEqual({ status: 'ready', result: resultOf(NEW) });
  });

  it('상품·기간이 없으면 부르지 않는다', () => {
    const api = fakeApi({});
    const { result } = renderHook(() => useInsightHistory(api, undefined, undefined));
    expect(result.current.status).toBe('loading');
    expect(api.list).not.toHaveBeenCalled();
  });
});

describe('ROC-222 오늘 새로 만들 수 있는지는 서버 응답(canCreateToday)만 따른다', () => {
  const NOW = new Date('2026-10-26T03:00:00Z');
  const MIDNIGHT = '2026-10-26T15:00:00Z';
  const LOCKED = { items: [NEW], canCreateToday: false, regenerableAt: MIDNIGHT };
  const OPEN = { items: [NEW], canCreateToday: true };

  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(NOW);
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  /** 요청마다 정한 응답을 차례로 돌려주고, 다 쓰면 마지막 응답을 반복한다. Error는 실패로 돌려준다. */
  function scriptedApi(...responses: (InsightHistoryList | Error)[]) {
    let calls = 0;
    const api = {
      list: vi.fn(async () => {
        const response = responses[Math.min(calls, responses.length - 1)];
        calls += 1;
        if (response instanceof Error) throw response;
        return { ...response, items: [...response.items] };
      }),
      get: vi.fn(async ({ insightId }: { productId: string; insightId: string }) => {
        const item = [OLD, MID, NEW].find((record) => record.id === insightId);
        if (!item) throw new ApiError({ status: 404, code: 'NOT_FOUND', message: '없음' });
        return resultOf(item);
      }),
    } satisfies InsightHistoryApi;
    return api;
  }

  /** 대기 중인 응답·타이머를 흘려보낸다. */
  async function advance(ms: number) {
    await act(async () => {
      await vi.advanceTimersByTimeAsync(ms);
    });
  }

  async function renderLoaded(api: InsightHistoryApi) {
    const view = renderHook(
      ({ period }: { period: DashboardPeriod }) => useInsightHistory(api, 'p1', period),
      { initialProps: { period: ALL } },
    );
    await advance(0);
    return view;
  }

  it('불러오는 중에는 true(버튼을 켜 둔다), 응답이 false면 false이고 true면 true다', async () => {
    const locked = scriptedApi(LOCKED);
    const view = renderHook(() => useInsightHistory(locked, 'p1', ALL));
    expect(view.result.current.status).toBe('loading');
    expect(view.result.current.canCreateToday).toBe(true);
    await advance(0);
    expect(view.result.current.canCreateToday).toBe(false);
    view.unmount();

    const open = await renderLoaded(scriptedApi(OPEN));
    expect(open.result.current.canCreateToday).toBe(true);
  });

  it('PC 시계가 하루 앞서거나 뒤처져도 서버 값 그대로다(오늘 기록이 있어도 서버가 true면 true, 없어도 false면 false)', async () => {
    for (const clock of ['2026-10-27T03:00:00Z', '2026-10-25T03:00:00Z', '2030-01-01T00:00:00Z']) {
      vi.setSystemTime(new Date(clock));
      // regenerableAt이 없는 false라 시계와 무관하게 타이머도 없다.
      const locked = await renderLoaded(scriptedApi({ items: [OLD], canCreateToday: false }));
      expect(locked.result.current.canCreateToday).toBe(false);
      locked.unmount();

      // NEW(2026-10-26 09:12 KST)는 시계에 따라 오늘일 수도 아닐 수도 있지만 판단에 쓰지 않는다.
      const open = await renderLoaded(scriptedApi(OPEN));
      expect(open.result.current.canCreateToday).toBe(true);
      open.unmount();
    }
  });

  it('목록을 불러오지 못하면 목록 오류이고 버튼은 켜 둔다(서버가 같은 날 결과를 다시 써서 중복 생성되지 않는다)', async () => {
    const api = scriptedApi(new ApiError({ status: 500, code: 'INTERNAL_ERROR', message: '오류' }));
    const { result } = await renderLoaded(api);
    expect(result.current.status).toBe('error');
    expect(result.current.canCreateToday).toBe(true);
  });

  it('기간을 바꾸면 그 기간의 값을 따르고, 돌아오면 다시 부르지 않고 그 기간의 값이 남아 있다', async () => {
    const api = {
      list: vi.fn(async ({ period }: { productId: string; period: DashboardPeriod }) =>
        period.id === 'all'
          ? { items: [NEW], canCreateToday: false, regenerableAt: MIDNIGHT }
          : { items: [OLD], canCreateToday: true },
      ),
      get: scriptedApi(OPEN).get,
    } satisfies InsightHistoryApi;
    const { result, rerender } = await renderLoaded(api);
    expect(result.current.canCreateToday).toBe(false);

    rerender({ period: LAST_WEEK });
    await advance(0);
    expect(result.current.canCreateToday).toBe(true);

    rerender({ period: ALL });
    expect(result.current.canCreateToday).toBe(false);
    expect(api.list).toHaveBeenCalledTimes(2);
  });

  it('잠겼고 regenerableAt이 있으면, 그 시각이 되면 목록을 다시 불러오고 서버가 풀면 켜진다', async () => {
    // regenerableAt은 지금부터 10분 뒤
    const api = scriptedApi(
      { items: [NEW], canCreateToday: false, regenerableAt: '2026-10-26T03:10:00Z' },
      OPEN,
    );
    const { result } = await renderLoaded(api);
    expect(result.current.canCreateToday).toBe(false);

    await advance(10 * 60 * 1000 - 1);
    expect(api.list).toHaveBeenCalledTimes(1);
    expect(result.current.canCreateToday).toBe(false);
    await advance(1);
    expect(api.list).toHaveBeenCalledTimes(2);
    expect(result.current.canCreateToday).toBe(true);

    // 풀린 뒤에는 더 묻지 않는다.
    await advance(24 * 60 * 60 * 1000);
    expect(api.list).toHaveBeenCalledTimes(2);
  });

  it('서버가 아직 false라고 하면 1분 간격으로 다시 묻는다(그보다 자주 묻지 않는다)', async () => {
    const stillLocked = {
      items: [NEW],
      canCreateToday: false,
      regenerableAt: '2026-10-26T03:10:00Z',
    };
    const api = scriptedApi(stillLocked, stillLocked, stillLocked, OPEN);
    const { result } = await renderLoaded(api);
    await advance(10 * 60 * 1000);
    expect(api.list).toHaveBeenCalledTimes(2);

    await advance(59_999);
    expect(api.list).toHaveBeenCalledTimes(2);
    await advance(1);
    expect(api.list).toHaveBeenCalledTimes(3);
    expect(result.current.canCreateToday).toBe(false);

    await advance(60_000);
    expect(api.list).toHaveBeenCalledTimes(4);
    expect(result.current.canCreateToday).toBe(true);
  });

  it('regenerableAt이 이미 지났다고 PC 시계가 말해도(시계가 빠름) 첫 재조회는 1분 뒤다', async () => {
    const api = scriptedApi(LOCKED, OPEN);
    // 서버의 자정은 아직인데 이 PC는 자정을 5분 넘긴 시각이다.
    vi.setSystemTime(new Date('2026-10-26T15:05:00Z'));
    const { result } = await renderLoaded(api);
    await advance(59_999);
    expect(api.list).toHaveBeenCalledTimes(1);
    await advance(1);
    expect(api.list).toHaveBeenCalledTimes(2);
    expect(result.current.canCreateToday).toBe(true);
  });

  it('regenerableAt이 없는데 false면 타이머 없이 둔다', async () => {
    const api = scriptedApi({ items: [NEW], canCreateToday: false });
    const { result } = await renderLoaded(api);
    await advance(24 * 60 * 60 * 1000);
    expect(api.list).toHaveBeenCalledTimes(1);
    expect(result.current.canCreateToday).toBe(false);
  });

  it('화면을 떠나면 타이머를 지우고, 기간을 바꾸면 이전 기간의 타이머는 더 울리지 않는다', async () => {
    const left = scriptedApi(LOCKED, OPEN);
    const view = await renderLoaded(left);
    view.unmount();
    await advance(24 * 60 * 60 * 1000);
    expect(left.list).toHaveBeenCalledTimes(1);

    const api = scriptedApi(LOCKED, OPEN);
    const { rerender } = await renderLoaded(api);
    rerender({ period: LAST_WEEK });
    await advance(0);
    expect(api.list).toHaveBeenCalledTimes(2);
    // LAST_WEEK 응답(OPEN)은 타이머가 없고, ALL의 타이머는 지워졌다.
    await advance(24 * 60 * 60 * 1000);
    expect(api.list).toHaveBeenCalledTimes(2);
  });

  it('창이 포커스를 받거나 다시 보이면 목록을 다시 불러온다(두 이벤트가 함께 와도 한 번)', async () => {
    const api = scriptedApi(LOCKED, OPEN);
    const { result } = await renderLoaded(api);
    expect(result.current.canCreateToday).toBe(false);

    act(() => {
      window.dispatchEvent(new Event('focus'));
      document.dispatchEvent(new Event('visibilitychange'));
    });
    await advance(0);
    expect(api.list).toHaveBeenCalledTimes(2);
    expect(result.current.canCreateToday).toBe(true);
    // 고른 기록의 결과는 다시 부르지 않는다.
    expect(api.get).toHaveBeenCalledTimes(1);
  });

  it('다시 불러오다 실패하면 받아 둔 목록·잠금을 그대로 두고, 타이머가 이어서 다시 묻는다', async () => {
    const api = scriptedApi(
      { items: [NEW], canCreateToday: false, regenerableAt: '2026-10-26T03:10:00Z' },
      new ApiError({ status: 500, code: 'INTERNAL_ERROR', message: '오류' }),
      OPEN,
    );
    const { result } = await renderLoaded(api);
    act(() => {
      window.dispatchEvent(new Event('focus'));
    });
    await advance(0);
    expect(api.list).toHaveBeenCalledTimes(2);
    // 실패해도 리포트가 사라지지 않고(목록 오류 아님) 잠금도 그대로다.
    expect(result.current.status).toBe('ready');
    expect(result.current.items.map((item) => item.id)).toEqual(['i-3']);
    expect(result.current.canCreateToday).toBe(false);

    // 원래 정한 시각(10분 뒤)에 다시 묻는다.
    await advance(10 * 60 * 1000);
    expect(api.list).toHaveBeenCalledTimes(3);
    expect(result.current.canCreateToday).toBe(true);
  });

  it('markCreatedToday는 목록 응답을 기다리지 않고 바로 잠그고, 먼저 보낸 요청의 늦은 응답이 풀지 못한다', async () => {
    let resolveFirst: (list: InsightHistoryList) => void = () => {};
    const api = scriptedApi({ items: [NEW], canCreateToday: false, regenerableAt: MIDNIGHT });
    api.list.mockImplementationOnce(
      () => new Promise<InsightHistoryList>((resolve) => (resolveFirst = resolve)),
    );
    const { result } = renderHook(() => useInsightHistory(api, 'p1', ALL));
    expect(result.current.canCreateToday).toBe(true);

    act(() => result.current.markCreatedToday({ productId: 'p1', period: ALL }, MIDNIGHT));
    expect(result.current.canCreateToday).toBe(false);
    // 늦게 도착한 첫 응답(잠금 전에 만든 응답이라 true)은 버린다.
    await act(async () => resolveFirst(OPEN));
    await advance(0);
    expect(result.current.canCreateToday).toBe(false);
    expect(api.list).toHaveBeenCalledTimes(2);
  });

  it('markCreatedToday 뒤 목록을 다시 불러온 응답이 서버 판단이다(true로 오면 풀린다)', async () => {
    const api = scriptedApi(OPEN, OPEN);
    const { result } = await renderLoaded(api);
    act(() => result.current.markCreatedToday({ productId: 'p1', period: ALL }));
    expect(result.current.canCreateToday).toBe(false);
    await advance(0);
    expect(api.list).toHaveBeenCalledTimes(2);
    expect(result.current.canCreateToday).toBe(true);
  });
});

describe('ROC-222 잠금을 다시 묻는 지연은 최소 1분 최대 1시간이다', () => {
  const NOW = new Date('2026-10-26T03:00:00Z');

  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(NOW);
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  const at = (ms: number) => new Date(NOW.getTime() + ms).toISOString();

  it('recheckDelay: 남은 시간을 1분 이상 1시간 이하로 맞추고, 읽을 수 없는 값은 1분이다', () => {
    expect(recheckDelay(at(10 * 60 * 1000))).toBe(10 * 60 * 1000);
    expect(recheckDelay(at(30 * 1000))).toBe(CREATE_RECHECK_INTERVAL_MS);
    expect(recheckDelay(at(0))).toBe(CREATE_RECHECK_INTERVAL_MS);
    expect(recheckDelay(at(-5 * 60 * 1000))).toBe(CREATE_RECHECK_INTERVAL_MS);
    expect(recheckDelay(at(CREATE_RECHECK_MAX_DELAY_MS * 5))).toBe(CREATE_RECHECK_MAX_DELAY_MS);
    // setTimeout 상한(2^31-1ms)을 넘는 값도 1시간으로 막는다.
    expect(recheckDelay(at(2 ** 31 * 2))).toBe(CREATE_RECHECK_MAX_DELAY_MS);
    expect(recheckDelay('not-a-date')).toBe(CREATE_RECHECK_INTERVAL_MS);
  });

  function scripted(...lists: InsightHistoryList[]) {
    let calls = 0;
    return {
      list: vi.fn(async () => lists[Math.min(calls++, lists.length - 1)]),
      get: vi.fn(async () => resultOf(NEW)),
    } satisfies InsightHistoryApi;
  }

  async function advance(ms: number) {
    await act(async () => {
      await vi.advanceTimersByTimeAsync(ms);
    });
  }

  it('regenerableAt이 1분 안에 있어도 첫 재조회는 1분 뒤다(최소 지연 1분)', async () => {
    const api = scripted(
      { items: [NEW], canCreateToday: false, regenerableAt: at(10_000) },
      {
        items: [NEW],
        canCreateToday: true,
      },
    );
    const { result } = renderHook(() => useInsightHistory(api, 'p1', ALL));
    await advance(0);
    await advance(59_999);
    expect(api.list).toHaveBeenCalledTimes(1);
    await advance(1);
    expect(api.list).toHaveBeenCalledTimes(2);
    expect(result.current.canCreateToday).toBe(true);
  });

  it('regenerableAt이 setTimeout 상한보다 멀어도 즉시 반복해서 묻지 않고, 1시간 뒤 한 번 묻고 서버가 false면 남은 시간으로 다시 계산한다', async () => {
    const far = at(2 ** 31 * 2);
    const locked = { items: [NEW], canCreateToday: false, regenerableAt: far };
    const api = scripted(locked, locked, { items: [NEW], canCreateToday: true });
    const { result } = renderHook(() => useInsightHistory(api, 'p1', ALL));
    await advance(0);
    // 즉시 울려 무한 재조회가 되지 않는다.
    await advance(CREATE_RECHECK_MAX_DELAY_MS - 1);
    expect(api.list).toHaveBeenCalledTimes(1);
    await advance(1);
    expect(api.list).toHaveBeenCalledTimes(2);
    expect(result.current.canCreateToday).toBe(false);
    // 다시 1시간을 기다린 뒤 묻는다(남은 시간은 여전히 멀다).
    await advance(CREATE_RECHECK_MAX_DELAY_MS - 1);
    expect(api.list).toHaveBeenCalledTimes(2);
    await advance(1);
    expect(api.list).toHaveBeenCalledTimes(3);
    expect(result.current.canCreateToday).toBe(true);
  });
});
