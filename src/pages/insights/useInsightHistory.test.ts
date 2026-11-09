import { act, renderHook, waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { ApiError } from '../../api/apiError';
import type { DashboardPeriod } from '../dashboard/dashboardTypes';
import { MOCK_INSIGHT_RESULT } from './insightMocks';
import type { InsightHistoryItem, InsightHistoryList, InsightResult } from './insightTypes';
import { type InsightHistoryApi, useInsightHistory } from './useInsightHistory';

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
