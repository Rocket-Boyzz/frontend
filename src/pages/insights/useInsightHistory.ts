import { useCallback, useEffect, useRef, useState } from 'react';
import type { DashboardPeriod } from '../dashboard/dashboardTypes';
import type { AiError, InsightHistoryItem, InsightResult } from './insightTypes';
import { jobKey, toAiError } from './useInsightJob';

/**
 * 생성 기록 조회(ROC-229). 명세 미반영·제안 중, backend 작업 등록 후 확정.
 * 지금은 목(createMockInsightHistoryApi)을 넘기고, 연동 때 이 모양의 실제 API 함수로 바꾼다.
 */
export interface InsightHistoryApi {
  /** 제안: GET /api/v1/company/products/{productId}/insights?from&to. 고른 기간의 기록만 */
  list: (request: { productId: string; period: DashboardPeriod }) => Promise<InsightHistoryItem[]>;
  /** 제안: GET /api/v1/company/products/{productId}/insights/{insightId}. 작업 조회 result와 같은 모양 */
  get: (request: { productId: string; insightId: string }) => Promise<InsightResult>;
}

export type InsightHistoryResult =
  | { status: 'loading' }
  | { status: 'ready'; result: InsightResult }
  | { status: 'error'; error: AiError };

type ListEntry =
  { status: 'ready'; items: InsightHistoryItem[] } | { status: 'error'; error: AiError };

export interface InsightHistoryState {
  /** 목록 상태. 아직 응답이 없으면 loading */
  status: 'loading' | 'ready' | 'error';
  /** 최신순 */
  items: InsightHistoryItem[];
  error?: AiError;
  selectedId?: string;
  /** 고른 기록의 결과. 기록이 없으면 undefined */
  selected?: InsightHistoryResult;
  select: (insightId: string) => void;
  reload: () => void;
  /** 새로 만든 결과를 목록 맨 앞에 넣고 고른다. 같은 결과를 목록에서 다시 부르지 않게 결과도 함께 둔다. */
  add: (
    target: { productId: string; period: DashboardPeriod },
    item: InsightHistoryItem,
    result: InsightResult,
  ) => void;
}

/** 최신순(생성 시각 내림차순). 서버가 최신순으로 주기로 했지만 화면도 한 번 더 맞춘다. */
function newestFirst(items: readonly InsightHistoryItem[]): InsightHistoryItem[] {
  return [...items].sort((a, b) => Date.parse(b.generatedAt) - Date.parse(a.generatedAt));
}

/**
 * 고른 상품·기간의 생성 기록(최신순)을 불러와 가장 최신 기록의 결과를 고른다.
 * 상품·기간마다 목록과 고른 기록을 따로 기억해, 다른 조합으로 옮겼다 돌아와도 고른 기록이 남는다.
 * 결과는 기록 id로 한 번만 불러온다.
 */
export function useInsightHistory(
  api: InsightHistoryApi,
  productId: string | undefined,
  period: DashboardPeriod | undefined,
): InsightHistoryState {
  const key = productId !== undefined && period !== undefined ? jobKey(productId, period) : '';
  const [lists, setLists] = useState<Readonly<Record<string, ListEntry>>>({});
  const [selectedIds, setSelectedIds] = useState<Readonly<Record<string, string>>>({});
  const [results, setResults] = useState<Readonly<Record<string, InsightHistoryResult>>>({});
  // 목록 요청 번호(같은 조합을 다시 부르면 이전 응답을 버린다)와 결과 요청 중인 id. 화면에 그리지 않아 ref에 둔다.
  const listRunsRef = useRef(new Map<string, number>());
  const requestedResultsRef = useRef(new Set<string>());
  const isMountedRef = useRef(true);

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
    };
  }, []);

  const loadResult = useCallback(
    (targetProductId: string, insightId: string) => {
      if (requestedResultsRef.current.has(insightId)) return;
      requestedResultsRef.current.add(insightId);
      setResults((prev) => ({ ...prev, [insightId]: { status: 'loading' } }));
      api.get({ productId: targetProductId, insightId }).then(
        (result) => {
          if (isMountedRef.current) {
            setResults((prev) => ({ ...prev, [insightId]: { status: 'ready', result } }));
          }
        },
        (error: unknown) => {
          // 실패한 결과는 다시 고르면 다시 부를 수 있게 요청 기록에서 지운다.
          requestedResultsRef.current.delete(insightId);
          if (isMountedRef.current) {
            setResults((prev) => ({
              ...prev,
              [insightId]: { status: 'error', error: toAiError(error) },
            }));
          }
        },
      );
    },
    [api],
  );

  const loadList = useCallback(
    (targetProductId: string, targetPeriod: DashboardPeriod) => {
      const targetKey = jobKey(targetProductId, targetPeriod);
      const runId = (listRunsRef.current.get(targetKey) ?? 0) + 1;
      listRunsRef.current.set(targetKey, runId);
      const isStale = () => !isMountedRef.current || listRunsRef.current.get(targetKey) !== runId;
      api.list({ productId: targetProductId, period: targetPeriod }).then(
        (received) => {
          if (isStale()) return;
          const items = newestFirst(received);
          setLists((prev) => ({ ...prev, [targetKey]: { status: 'ready', items } }));
          const [latest] = items;
          if (!latest) return;
          setSelectedIds((prev) =>
            prev[targetKey] && items.some((item) => item.id === prev[targetKey])
              ? prev
              : { ...prev, [targetKey]: latest.id },
          );
          loadResult(targetProductId, latest.id);
        },
        (error: unknown) => {
          if (isStale()) return;
          setLists((prev) => ({
            ...prev,
            [targetKey]: { status: 'error', error: toAiError(error) },
          }));
        },
      );
    },
    [api, loadResult],
  );

  const hasList = key !== '' && lists[key] !== undefined;
  useEffect(() => {
    // 처음 보는 상품·기간이면 목록을 부른다(바깥 서버와 맞추기). 이미 받은 조합은 다시 부르지 않는다.
    if (productId === undefined || period === undefined || hasList) return;
    if (listRunsRef.current.has(jobKey(productId, period))) return;
    loadList(productId, period);
  }, [productId, period, hasList, loadList]);

  const entry = key ? lists[key] : undefined;
  const items = entry?.status === 'ready' ? entry.items : [];
  const selectedId = key ? selectedIds[key] : undefined;

  return {
    status: entry?.status ?? 'loading',
    items,
    ...(entry?.status === 'error' && { error: entry.error }),
    selectedId,
    selected: selectedId ? (results[selectedId] ?? { status: 'loading' }) : undefined,
    select: (insightId) => {
      if (!key || productId === undefined) return;
      setSelectedIds((prev) => ({ ...prev, [key]: insightId }));
      loadResult(productId, insightId);
    },
    reload: () => {
      if (productId === undefined || period === undefined) return;
      setLists((prev) => {
        const next = { ...prev };
        delete next[key];
        return next;
      });
      loadList(productId, period);
    },
    add: (target, item, result) => {
      const targetKey = jobKey(target.productId, target.period);
      requestedResultsRef.current.add(item.id);
      setResults((prev) => ({ ...prev, [item.id]: { status: 'ready', result } }));
      setLists((prev) => {
        const current = prev[targetKey];
        const previousItems = current?.status === 'ready' ? current.items : [];
        const nextItems = [item, ...previousItems.filter((record) => record.id !== item.id)];
        return { ...prev, [targetKey]: { status: 'ready', items: nextItems } };
      });
      setSelectedIds((prev) => ({ ...prev, [targetKey]: item.id }));
    },
  };
}
