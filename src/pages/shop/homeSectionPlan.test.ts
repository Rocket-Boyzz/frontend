import { describe, expect, it } from 'vitest';
import { ApiError, CLIENT_ERROR_CODES } from '../../api/apiError';
import {
  advanceSectionPlan,
  EMPTY_SECTION_PLAN,
  HOME_SECTION_MAX_AUTO_REFETCHES,
  isTransientSectionError,
  sectionPhase,
  visibleSectionIds,
  type ObservedSection,
  type SectionPlan,
  type SectionQueryState,
} from './homeSectionPlan';

/*
 * TC 시나리오 없음: ROC-192 — 홈 섹션 구성은 같은 화면에서 고정이고, 데이터 없는 후보가 0개·실패로 확정될 때만 다음 후보로 바꾼다.
 */

const ORDER = [10, 20, 30, 40, 50];
const COUNT = 2;
const PRODUCT = {
  id: 'p',
  name: '상품',
  price: 1000,
  unitLabel: '1개',
  imageUrl: '',
  categoryId: 1,
};

function apiError(status: number | null, isTimeout = false) {
  return new ApiError({
    status,
    code: status === null ? CLIENT_ERROR_CODES.network : 'ERR',
    message: 'm',
    isTimeout,
  });
}

function advance(plan: SectionPlan, observed: Record<number, ObservedSection>) {
  return advanceSectionPlan(plan, ORDER, observed, COUNT);
}

describe('자동 재조회 대상 (ROC-192)', () => {
  it('ROC-192: 연결 실패(시간 초과 포함)와 5xx만 다시 받을 수 있다', () => {
    expect(isTransientSectionError(apiError(null))).toBe(true);
    expect(isTransientSectionError(apiError(null, true))).toBe(true);
    expect(isTransientSectionError(apiError(500))).toBe(true);
    expect(isTransientSectionError(apiError(503))).toBe(true);
  });

  it('ROC-192: 4xx(401 포함)·형식 오류(200)·ApiError가 아닌 오류는 다시 받지 않는다', () => {
    for (const status of [400, 401, 403, 404, 409, 429, 200]) {
      expect(isTransientSectionError(apiError(status))).toBe(false);
    }
    expect(isTransientSectionError(new Error('x'))).toBe(false);
    expect(isTransientSectionError(undefined)).toBe(false);
  });
});

describe('섹션 후보 단계 (ROC-192)', () => {
  const pending = { status: 'pending', errorUpdateCount: 0, error: null } as const;

  it('ROC-192: 상품을 받았으면 ready, 0개로 받았으면 empty다', () => {
    expect(sectionPhase([PRODUCT], { ...pending, status: 'success' })).toBe('ready');
    expect(sectionPhase([], { ...pending, status: 'success' })).toBe('empty');
  });

  it('ROC-192: 처음 받는 중은 loading이고, 실패한 뒤 다시 받는 중(status가 pending으로 돌아와도)은 retrying이다', () => {
    expect(sectionPhase(undefined, pending)).toBe('loading');
    expect(sectionPhase(undefined, { ...pending, errorUpdateCount: 1 })).toBe('retrying');
  });

  it('ROC-192: 일시적 실패는 상한 전까지 retrying, 상한에 닿거나 4xx이면 failed다', () => {
    const failing = { status: 'error', errorUpdateCount: 1, error: apiError(503) } as const;

    expect(sectionPhase(undefined, failing)).toBe('retrying');
    expect(
      sectionPhase(undefined, {
        ...failing,
        errorUpdateCount: HOME_SECTION_MAX_AUTO_REFETCHES - 1,
      }),
    ).toBe('retrying');
    expect(
      sectionPhase(undefined, { ...failing, errorUpdateCount: HOME_SECTION_MAX_AUTO_REFETCHES }),
    ).toBe('failed');
    expect(sectionPhase(undefined, { ...failing, error: apiError(404) })).toBe('failed');
  });

  it('ROC-192: 이 값이 쓰는 상태 모양을 따른다', () => {
    const state: SectionQueryState = { status: 'error', errorUpdateCount: 1, error: apiError(404) };
    expect(sectionPhase(undefined, state)).toBe('failed');
  });
});

describe('섹션 구성 계획 (ROC-192)', () => {
  it('ROC-192: 처음에는 앞의 두 후보를 조회하기로 한다', () => {
    const plan = advance(EMPTY_SECTION_PLAN, {});

    expect(plan.touched).toEqual([10, 20]);
    expect(visibleSectionIds(plan, COUNT)).toEqual([10, 20]);
  });

  it('ROC-192: 바뀐 것이 없으면 같은 계획을 돌려준다(상태 갱신이 반복되지 않는다)', () => {
    const plan = advance(EMPTY_SECTION_PLAN, {});

    expect(advance(plan, { 10: { phase: 'loading' }, 20: { phase: 'loading' } })).toBe(plan);
  });

  it('ROC-192: 받는 중인 후보는 자리를 지키고, 0개로 온 후보는 다음 후보로 바꾼다', () => {
    let plan = advance(EMPTY_SECTION_PLAN, {});

    plan = advance(plan, { 10: { phase: 'empty' }, 20: { phase: 'loading' } });

    expect(plan.touched).toEqual([10, 20, 30]);
    expect(plan.dead).toEqual([10]);
    expect(visibleSectionIds(plan, COUNT)).toEqual([20, 30]);
  });

  it('ROC-192: 실패로 확정된 후보(4xx·상한)도 다음 후보로 바꾸고, 실패 오류는 간직한다', () => {
    const error = apiError(404);
    let plan = advance(EMPTY_SECTION_PLAN, {});

    plan = advance(plan, { 10: { phase: 'failed', error }, 20: { phase: 'ready' } });

    expect(visibleSectionIds(plan, COUNT)).toEqual([20, 30]);
    expect(plan.errors[10]).toBe(error);
  });

  it('ROC-192: 다시 받는 중인(retrying) 후보는 바꾸지 않고, 오류를 간직해 둔다', () => {
    const error = apiError(503);
    let plan = advance(EMPTY_SECTION_PLAN, {});

    plan = advance(plan, { 10: { phase: 'retrying', error }, 20: { phase: 'loading' } });
    // 다시 받는 동안 조회 상태의 오류는 지워지지만 계획에는 남는다.
    plan = advance(plan, { 10: { phase: 'retrying' }, 20: { phase: 'loading' } });

    expect(visibleSectionIds(plan, COUNT)).toEqual([10, 20]);
    expect(plan.errors[10]).toBe(error);
  });

  it('ROC-192: 바뀐 후보는 나중에 상품을 받아도 되살리지 않는다', () => {
    let plan = advance(EMPTY_SECTION_PLAN, {});
    plan = advance(plan, { 10: { phase: 'empty' }, 20: { phase: 'ready' } });
    plan = advance(plan, {
      10: { phase: 'empty' },
      20: { phase: 'ready' },
      30: { phase: 'ready' },
    });

    plan = advance(plan, {
      10: { phase: 'ready' },
      20: { phase: 'ready' },
      30: { phase: 'ready' },
    });

    expect(visibleSectionIds(plan, COUNT)).toEqual([20, 30]);
  });

  it('ROC-192: 상품을 받은 후보는 나중에 0개가 돼도 다른 후보로 바꾸지 않는다', () => {
    let plan = advance(EMPTY_SECTION_PLAN, {});
    plan = advance(plan, { 10: { phase: 'ready' }, 20: { phase: 'ready' } });

    const next = advance(plan, { 10: { phase: 'empty' }, 20: { phase: 'ready' } });

    expect(visibleSectionIds(next, COUNT)).toEqual([10, 20]);
    expect(next.touched).toEqual([10, 20]);
  });

  it('ROC-192: 후보가 다 떨어지면 그만큼 섹션이 줄고, 모두 0개·실패면 쓸 섹션이 없다', () => {
    let plan = advance(EMPTY_SECTION_PLAN, {});
    const everyEmpty = Object.fromEntries(
      ORDER.map((id) => [id, { phase: 'empty' } as ObservedSection]),
    );

    for (let round = 0; round < ORDER.length; round += 1) plan = advance(plan, everyEmpty);

    expect(plan.touched).toEqual(ORDER);
    expect(visibleSectionIds(plan, COUNT)).toEqual([]);

    const short = advanceSectionPlan(EMPTY_SECTION_PLAN, [10], {}, COUNT);
    expect(visibleSectionIds(short, COUNT)).toEqual([10]);
  });

  it('ROC-192: 분류 목록에서 사라진 후보는 쓰지 않고 다음 후보로 바꾼다', () => {
    let plan = advance(EMPTY_SECTION_PLAN, {});

    plan = advanceSectionPlan(plan, [20, 30, 40], { 20: { phase: 'ready' } }, COUNT);

    expect(visibleSectionIds(plan, COUNT)).toEqual([20, 30]);
  });
});
