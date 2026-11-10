import { useCallback, useEffect, useRef, useState } from 'react';
import type { DashboardPeriod } from '../dashboard/dashboardTypes';
import type {
  AiError,
  InsightHistoryItem,
  InsightHistoryList,
  InsightResult,
} from './insightTypes';
import { jobKey, toAiError } from './useInsightJob';

/**
 * 생성 기록 조회(ROC-229 화면, ROC-62 연동). 실제 API는 api/insights.ts(insightHistoryApi), 목은 insightMocks.ts(createMockInsightHistoryApi, 테스트·미리보기용).
 */
export interface InsightHistoryApi {
  /** GET /api/v1/company/products/{productId}/insights?from&to. 고른 기간의 완료 리포트만(최신순)과 오늘 새로 만들 수 있는지(canCreateToday, ROC-222) */
  list: (request: { productId: string; period: DashboardPeriod }) => Promise<InsightHistoryList>;
  /** GET /api/v1/company/products/{productId}/insights/{insightId}. 작업 조회 result와 같은 모양 */
  get: (request: { productId: string; insightId: string }) => Promise<InsightResult>;
}

export type InsightHistoryResult =
  | { status: 'loading' }
  | { status: 'ready'; result: InsightResult }
  | { status: 'error'; error: AiError };

type ListEntry =
  { status: 'ready'; items: InsightHistoryItem[] } | { status: 'error'; error: AiError };

/**
 * 서버가 알려 준 "오늘 새로 만들 수 있는지"(ROC-222). 기록 목록과 따로 둔다:
 * 접수 응답이 같은 날 결과를 다시 썼다고 알리면 목록 응답을 기다리지 않고 바로 잠그고, 목록을 다시 불러온 응답이 이 값을 덮어쓴다.
 */
interface CreateState {
  canCreateToday: boolean;
  /** 새로 만들 수 있는 시각(다음 KST 자정, ISO UTC). 잠겼을 때만 있을 수 있다. */
  regenerableAt?: string;
}

/**
 * 목록을 부르는 때. initial은 처음 불러오기·다시 시도(실패하면 목록 오류로 보인다),
 * refresh는 이미 받은 값을 서버와 다시 맞추기(실패해도 받아 둔 목록·잠금을 그대로 둔다).
 */
type ListLoadMode = 'initial' | 'refresh';

/** 잠금을 서버에 다시 묻는 최소 지연. regenerableAt이 1분 안이거나 이미 지났거나 PC 시계가 빨라도 이보다 자주 묻지 않는다. */
export const CREATE_RECHECK_INTERVAL_MS = 60 * 1000;

/**
 * 잠금을 서버에 다시 묻는 최대 지연. setTimeout은 2^31-1ms(약 24.8일)를 넘기면 바로 울려 무한 재조회가 되므로,
 * regenerableAt이 아주 멀거나 잘못된 값이어도 이 안에서 다시 묻는다. 이때 서버가 아직 false면 남은 시간을 다시 계산해 이어서 기다린다.
 */
export const CREATE_RECHECK_MAX_DELAY_MS = 60 * 60 * 1000;

export interface InsightHistoryState {
  /** 목록 상태. 아직 응답이 없으면 loading */
  status: 'loading' | 'ready' | 'error';
  /** 최신순 */
  items: InsightHistoryItem[];
  /**
   * 고른 상품·기간으로 오늘 새로 만들 수 있는지. 서버 응답(canCreateToday)만 따르고 브라우저 시각으로 판단하지 않는다(ROC-222).
   * 아직 모르거나(불러오는 중) 목록을 못 불러왔으면 true다. 서버가 같은 날 결과를 다시 써서 중복 생성되지 않는다.
   */
  canCreateToday: boolean;
  error?: AiError;
  selectedId?: string;
  /** 고른 기록의 결과. 기록이 없으면 undefined */
  selected?: InsightHistoryResult;
  select: (insightId: string) => void;
  /** 목록을 다시 부른다(목록 조회 실패 후). 받은 뒤에는 아직 목록에 있는 고른 기록의 결과만 부른다. */
  reload: () => void;
  /** 고른 기록의 결과를 다시 부른다(결과 조회 실패 후) */
  retrySelected: () => void;
  /**
   * 오늘 이 상품·기간으로 이미 만들었다고 바로 잠그고(목록 응답을 기다리지 않음) 목록을 다시 불러와 서버가 판단하게 한다.
   * 접수 응답이 같은 날 결과를 다시 썼거나(COMPLETED) 새로 만든 결과가 완료됐을 때 부른다.
   */
  markCreatedToday: (
    target: { productId: string; period: DashboardPeriod },
    regenerableAt?: string,
  ) => void;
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
 * 잠금을 서버에 다시 물을 때까지의 지연(ms): regenerableAt까지 남은 시간을 1분 이상 1시간 이하로 맞춘다.
 * 이미 지났거나(PC 시계가 서버보다 빠름) 1분 안이면 1분이고, 읽을 수 없는 값도 1분이다.
 * 1시간을 넘게 남았으면 1시간 뒤에 물어보고, 서버가 아직 false라고 하면 그때 남은 시간으로 다시 계산한다.
 */
export function recheckDelay(regenerableAt: string): number {
  const remaining = Date.parse(regenerableAt) - Date.now();
  if (!Number.isFinite(remaining)) return CREATE_RECHECK_INTERVAL_MS;
  return Math.min(Math.max(remaining, CREATE_RECHECK_INTERVAL_MS), CREATE_RECHECK_MAX_DELAY_MS);
}

/**
 * 고른 상품·기간의 생성 기록(최신순)을 불러와 가장 최신 기록의 결과를 고른다.
 * 상품·기간마다 목록과 고른 기록을 따로 기억해, 다른 조합으로 옮겼다 돌아와도 고른 기록이 남는다.
 * 결과는 기록 id로 한 번만 불러온다.
 *
 * 오늘 새로 만들 수 있는지(canCreateToday, ROC-222)는 서버 응답만 따른다.
 * - 잠겼고(false) regenerableAt이 있으면, 브라우저 시각으로 그 시각이 되었을 때 목록을 다시 불러와 서버가 판단하게 한다.
 *   그래도 false면 남은 시간을 다시 계산해 이어서 묻는다. 지연은 최소 1분(regenerableAt이 1분 안이거나 이미 지났거나 PC 시계가 빨라도
 *   1분보다 자주 묻지 않는다), 최대 1시간(setTimeout 상한 때문에, 1시간 뒤 서버가 아직 false면 다시 계산)이다.
 *   regenerableAt이 없으면 타이머 없이 둔다. 화면을 떠나거나 상품·기간을 바꾸면 타이머를 지운다.
 * - 창이 다시 보이거나 포커스를 받으면 목록을 다시 불러온다(다른 기기에서 만들었거나 자정이 지났을 수 있다).
 * - 다시 불러오다 실패하면 받아 둔 목록과 잠금을 그대로 두고 타이머가 이어서 다시 묻는다.
 */
export function useInsightHistory(
  api: InsightHistoryApi,
  productId: string | undefined,
  period: DashboardPeriod | undefined,
): InsightHistoryState {
  const key = productId !== undefined && period !== undefined ? jobKey(productId, period) : '';
  const [lists, setLists] = useState<Readonly<Record<string, ListEntry>>>({});
  const [createStates, setCreateStates] = useState<Readonly<Record<string, CreateState>>>({});
  const [selectedIds, setSelectedIds] = useState<Readonly<Record<string, string>>>({});
  const [results, setResults] = useState<Readonly<Record<string, InsightHistoryResult>>>({});
  // 목록 요청 번호(같은 조합을 다시 부르면 이전 응답을 버린다), 목록 요청 중인 조합,
  // 결과 요청 중인 id, 목록 응답보다 먼저 넣은 새 기록, 고른 기록(목록 응답 처리에서 읽는다).
  // 화면에 그리지 않는 값이라 ref에 둔다.
  const listRunsRef = useRef(new Map<string, number>());
  const loadingListsRef = useRef(new Set<string>());
  const requestedResultsRef = useRef(new Set<string>());
  const addedRef = useRef(new Map<string, InsightHistoryItem[]>());
  const selectedIdsRef = useRef(new Map<string, string>());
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
    (targetProductId: string, targetPeriod: DashboardPeriod, mode: ListLoadMode = 'initial') => {
      const targetKey = jobKey(targetProductId, targetPeriod);
      const runId = (listRunsRef.current.get(targetKey) ?? 0) + 1;
      listRunsRef.current.set(targetKey, runId);
      const isStale = () => !isMountedRef.current || listRunsRef.current.get(targetKey) !== runId;
      loadingListsRef.current.add(targetKey);
      api.list({ productId: targetProductId, period: targetPeriod }).then(
        ({ items: received, canCreateToday, regenerableAt }) => {
          if (isStale()) return;
          loadingListsRef.current.delete(targetKey);
          // 서버 응답이 잠금을 정한다. regenerableAt이 없으면(true) 키도 없다.
          setCreateStates((prev) => ({
            ...prev,
            [targetKey]: { canCreateToday, ...(regenerableAt !== undefined && { regenerableAt }) },
          }));
          // 응답을 기다리는 사이 새로 만든 기록(add)이 있으면 응답에 없어도 남긴다.
          const added = addedRef.current.get(targetKey) ?? [];
          const items = newestFirst([
            ...added,
            ...received.filter((item) => !added.some((record) => record.id === item.id)),
          ]);
          setLists((prev) => ({ ...prev, [targetKey]: { status: 'ready', items } }));
          const [latest] = items;
          if (!latest) return;
          // 고른 기록이 아직 목록에 있으면 그대로 두고 그 결과만 부른다. 없으면 최신 기록을 고른다.
          const current = selectedIdsRef.current.get(targetKey);
          const selected =
            current && items.some((item) => item.id === current) ? current : latest.id;
          selectedIdsRef.current.set(targetKey, selected);
          setSelectedIds((prev) => ({ ...prev, [targetKey]: selected }));
          loadResult(targetProductId, selected);
        },
        (error: unknown) => {
          if (isStale()) return;
          loadingListsRef.current.delete(targetKey);
          if (mode === 'refresh') {
            // 받아 둔 잠금은 그대로 둔다. 타이머가 다시 묻도록 같은 값을 새 객체로 넣어 효과를 다시 건다.
            setCreateStates((prev) =>
              prev[targetKey] ? { ...prev, [targetKey]: { ...prev[targetKey] } } : prev,
            );
          }
          // 받아 둔 목록이 있으면 다시 맞추기 실패로 목록을 오류로 바꾸지 않는다(리포트가 사라지지 않게).
          setLists((prev) =>
            mode === 'refresh' && prev[targetKey]
              ? prev
              : { ...prev, [targetKey]: { status: 'error', error: toAiError(error) } },
          );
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

  const createState = key ? createStates[key] : undefined;
  useEffect(() => {
    // 잠긴 조합은 regenerableAt이 되었을 때(1분 안이거나 이미 지났으면 1분 뒤, 1시간을 넘게 남았으면 1시간 뒤) 서버에 다시 묻는다.
    // 응답마다 createState가 새 객체로 바뀌어, 서버가 아직 false라고 하면 남은 시간을 다시 계산해 다음 타이머가 걸린다.
    if (productId === undefined || period === undefined) return;
    if (!createState || createState.canCreateToday || createState.regenerableAt === undefined)
      return;
    const timer = setTimeout(
      () => loadList(productId, period, 'refresh'),
      recheckDelay(createState.regenerableAt),
    );
    return () => clearTimeout(timer);
  }, [createState, key, productId, period, loadList]);

  useEffect(() => {
    // 창이 다시 보이거나 포커스를 받으면 서버와 다시 맞춘다(바깥 서버와 맞추기).
    if (productId === undefined || period === undefined || !hasList) return;
    const refresh = () => {
      // 탭 전환 때 두 이벤트가 함께 오므로, 이미 부르는 중이면 한 번만 부른다.
      if (document.visibilityState === 'hidden' || loadingListsRef.current.has(key)) return;
      loadList(productId, period, 'refresh');
    };
    window.addEventListener('focus', refresh);
    document.addEventListener('visibilitychange', refresh);
    return () => {
      window.removeEventListener('focus', refresh);
      document.removeEventListener('visibilitychange', refresh);
    };
  }, [key, productId, period, hasList, loadList]);

  const entry = key ? lists[key] : undefined;
  const items = entry?.status === 'ready' ? entry.items : [];
  const selectedId = key ? selectedIds[key] : undefined;

  return {
    status: entry?.status ?? 'loading',
    items,
    canCreateToday: createState?.canCreateToday ?? true,
    ...(entry?.status === 'error' && { error: entry.error }),
    selectedId,
    selected: selectedId ? (results[selectedId] ?? { status: 'loading' }) : undefined,
    select: (insightId) => {
      if (!key || productId === undefined) return;
      selectedIdsRef.current.set(key, insightId);
      setSelectedIds((prev) => ({ ...prev, [key]: insightId }));
      loadResult(productId, insightId);
    },
    retrySelected: () => {
      // 실패한 결과는 요청 기록에서 지워져 있어 다시 부른다.
      if (productId !== undefined && selectedId) loadResult(productId, selectedId);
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
    markCreatedToday: (target, regenerableAt) => {
      const targetKey = jobKey(target.productId, target.period);
      setCreateStates((prev) => ({
        ...prev,
        [targetKey]: {
          canCreateToday: false,
          ...(regenerableAt !== undefined && { regenerableAt }),
        },
      }));
      // 이미 보낸 목록 요청의 늦은 응답이 이 잠금을 풀지 않게, 새 요청을 보내 이전 응답을 버린다.
      loadList(target.productId, target.period, 'refresh');
    },
    add: (target, item, result) => {
      const targetKey = jobKey(target.productId, target.period);
      requestedResultsRef.current.add(item.id);
      setResults((prev) => ({ ...prev, [item.id]: { status: 'ready', result } }));
      const added = addedRef.current.get(targetKey) ?? [];
      addedRef.current.set(targetKey, [item, ...added.filter((record) => record.id !== item.id)]);
      setLists((prev) => {
        const current = prev[targetKey];
        const previousItems = current?.status === 'ready' ? current.items : [];
        const nextItems = [item, ...previousItems.filter((record) => record.id !== item.id)];
        return { ...prev, [targetKey]: { status: 'ready', items: nextItems } };
      });
      selectedIdsRef.current.set(targetKey, item.id);
      setSelectedIds((prev) => ({ ...prev, [targetKey]: item.id }));
    },
  };
}
