import { ApiError } from '../../api/apiError';
import type { ProductSummary } from '../../components/shop/productTypes';

/**
 * 받지 못한 섹션을 자동으로 다시 받는 간격. 요청 하나가 실패하면 먼저 TanStack Query 재시도(연결 실패·5xx 2번, 지수 대기)를 거치고,
 * 그래도 실패한 섹션만 이 간격으로 다시 받는다. 구현 기본값이다(결정자 확인 전).
 */
export const HOME_SECTION_AUTO_REFETCH_INTERVAL_MS = 10_000;

/**
 * 섹션 하나가 실패로 끝난 횟수가 이 값이 되면 간격 재조회를 멈추고 그 후보는 실패로 확정한다(다음 후보로 바꿔 채운다).
 * 구현 기본값이다(결정자 확인 전).
 */
export const HOME_SECTION_MAX_AUTO_REFETCHES = 5;

/**
 * 다시 보내면 성공할 수 있는 실패인지. 연결 실패(응답 없음, 시간 초과 포함)와 5xx만 그렇다.
 * 4xx(401 포함. 401은 apiClient가 이미 토큰을 갱신해 한 번 다시 보냈다)나 형식 오류는 다시 보내도 같은 결과라 자동 재조회하지 않는다.
 */
export function isTransientSectionError(error: unknown): boolean {
  if (!(error instanceof ApiError)) return false;
  return error.status === null || error.status >= 500;
}

/** 섹션 후보 하나의 조회 상태에서 이 계획이 쓰는 값. */
export interface SectionQueryState {
  status: 'pending' | 'error' | 'success';
  /** 실패로 끝난 누적 횟수. 성공하기 전까지 줄지 않는다. */
  errorUpdateCount: number;
  error: unknown;
}

/**
 * 섹션 후보 하나의 단계.
 * - loading: 처음 받는 중(아직 실패한 적 없음)
 * - retrying: 실패했고 자동으로 다시 받는 중이거나 다음 시도를 기다린다(데이터 없음)
 * - ready: 상품을 받았다
 * - empty: 상품이 0개로 왔다
 * - failed: 다시 받아도 소용없다고 확정된 실패(4xx, 상한까지 실패)
 */
export type SectionPhase = 'loading' | 'retrying' | 'ready' | 'empty' | 'failed';

export function sectionPhase(
  products: readonly ProductSummary[] | undefined,
  state: SectionQueryState,
): SectionPhase {
  if (products !== undefined) return products.length > 0 ? 'ready' : 'empty';
  if (state.status === 'error') {
    const isFinal =
      state.errorUpdateCount >= HOME_SECTION_MAX_AUTO_REFETCHES ||
      !isTransientSectionError(state.error);
    return isFinal ? 'failed' : 'retrying';
  }
  // 다시 받는 동안에는 status가 pending으로 돌아오므로 실패한 적이 있는지로 처음 받는 중과 가른다.
  return state.errorUpdateCount > 0 ? 'retrying' : 'loading';
}

/**
 * 홈에 그릴 섹션을 정하는 계획. 후보 id(categoryId)의 기록이다. 상태에 담아 두고 다시 그려도 구성이 바뀌지 않게 한다.
 * - touched: 지금까지 조회하기로 한 후보(순서대로). 앞에서부터 쓴다.
 * - dead: 받은 적 없이 0개이거나 실패로 확정돼 다음 후보로 바뀐 후보. 나중에 상품을 받아도 되살리지 않는다.
 * - ready: 상품을 받은 적이 있는 후보. 나중에 0개가 돼도 다른 후보로 바꾸지 않는다.
 * - errors: 후보별 마지막 실패. 다시 받는 동안 조회 상태에서는 오류가 지워지므로 따로 간직해 오류 안내를 유지한다.
 */
export interface SectionPlan {
  touched: readonly number[];
  dead: readonly number[];
  ready: readonly number[];
  errors: Readonly<Record<number, unknown>>;
}

export const EMPTY_SECTION_PLAN: SectionPlan = { touched: [], dead: [], ready: [], errors: {} };

export interface ObservedSection {
  phase: SectionPhase;
  /** 조회 상태의 오류(없으면 undefined). */
  error?: unknown;
}

/**
 * 조회 결과를 보고 계획을 한 걸음 진행한다. 바뀐 것이 없으면 받은 계획을 그대로 돌려준다(상태 갱신이 반복되지 않는다).
 *
 * 1. 상품을 받은 적 없는 후보가 0개이거나 실패로 확정되면 dead로 돌린다. 상품을 받은 적 있는 후보는 그대로 둔다.
 * 2. 쓸 수 있는(dead가 아닌) 후보가 count개 미만이면 아직 조회하지 않은 다음 후보를 순서대로 더한다.
 *    후보가 모자라면 count개보다 적게 쓴다.
 * 이미 정한 구성은 데이터가 바뀌어도 흔들리지 않는다. 구성이 바뀌는 때는 데이터 없는 후보가 0개·실패로 확정될 때뿐이다.
 */
export function advanceSectionPlan(
  plan: SectionPlan,
  orderedIds: readonly number[],
  observed: Readonly<Record<number, ObservedSection | undefined>>,
  count: number,
): SectionPlan {
  let { touched, dead, ready, errors } = plan;

  for (const id of plan.touched) {
    const section = observed[id];
    // 후보에서 사라진 id(분류 목록이 바뀜)는 쓸 수 없다.
    if (!section) {
      if (!orderedIds.includes(id) && !dead.includes(id) && !ready.includes(id)) {
        dead = [...dead, id];
      }
      continue;
    }
    if (section.phase === 'ready' && !ready.includes(id)) ready = [...ready, id];
    if (
      (section.phase === 'empty' || section.phase === 'failed') &&
      !ready.includes(id) &&
      !dead.includes(id)
    ) {
      dead = [...dead, id];
    }
    const isFailure = section.phase === 'retrying' || section.phase === 'failed';
    if (isFailure && section.error != null && errors[id] !== section.error) {
      errors = { ...errors, [id]: section.error };
    }
  }

  const live = touched.filter((id) => !dead.includes(id)).length;
  if (live < count) {
    const next = orderedIds.filter((id) => !touched.includes(id)).slice(0, count - live);
    if (next.length > 0) touched = [...touched, ...next];
  }

  const isSame =
    touched === plan.touched &&
    dead === plan.dead &&
    ready === plan.ready &&
    errors === plan.errors;
  return isSame ? plan : { touched, dead, ready, errors };
}

/** 지금 그릴 섹션의 후보 id(앞에서부터 count개). dead가 아닌 후보를 조회하기로 한 순서대로 쓴다. */
export function visibleSectionIds(plan: SectionPlan, count: number): number[] {
  return plan.touched.filter((id) => !plan.dead.includes(id)).slice(0, count);
}
