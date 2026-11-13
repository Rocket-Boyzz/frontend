import { afterEach, describe, expect, it } from 'vitest';
import { mockApi } from '../test/mockApi';
import { proposedWire } from '../test/proposedWire';
import { getProductMetrics } from './productMetrics';

/*
 * ROC-201 지표 응답 proposed.priceSurvey(backend ROC-317·ADR 2026-11-12-price-survey) 읽기.
 * 서버는 늘 객체로 보내고, 응답이 없어도 모양이 같다(수 0·비율 null·smallSample true).
 * 다른 proposed 블록처럼 모양이 다르면 이 블록만 비우고 지표 전체는 거절하지 않는다.
 * TC 시나리오 없음: ROC-201 — 가격 평가 분포 응답(수·비율·소표본)을 읽고, 모양이 틀린 블록은 비운다
 */

const PRODUCT_ID = '2b6f0e10-0000-4000-8000-000000000001';
const QUERY = { from: '2026-10-05', to: '2026-10-25', unit: 'week' } as const;

function metricsBody(proposed: unknown) {
  return {
    productId: PRODUCT_ID,
    range: { from: '2026-10-05', to: '2026-10-25', unit: 'week', timezone: 'Asia/Seoul' },
    collection: {
      listedAt: '2026-10-04T15:00:00Z',
      basis: '로그인한 소비자의 상세 조회·가상 구매',
    },
    core: { views: 300, purchases: 80, uniqueViewers: 214, uniqueBuyers: 71, smallSample: false },
    conversionRate: 0.332,
    trend: [],
    segments: { ageGroup: [], gender: [], ageGroupGender: [] },
    proposed,
  };
}

/** backend ProductMetricsResponse.PriceSurvey: 52건(비싸다 15·적절하다 30·싸다 7). 비율은 셋째 자리 반올림, 끝의 0은 없다. */
function surveyWire(change: Record<string, unknown> = {}) {
  return {
    responses: 52,
    expensiveCount: 15,
    fairCount: 30,
    cheapCount: 7,
    expensiveRate: 0.288,
    fairRate: 0.577,
    cheapRate: 0.135,
    smallSample: false,
    ...change,
  };
}

/** 응답 0건: 수 0·비율 null·smallSample true(서버는 priceSurvey를 null로 주지 않는다). */
const EMPTY_SURVEY = {
  responses: 0,
  expensiveCount: 0,
  fairCount: 0,
  cheapCount: 0,
  expensiveRate: null,
  fairRate: null,
  cheapRate: null,
  smallSample: true,
};

let server: ReturnType<typeof mockApi> | undefined;

afterEach(() => {
  server?.restore();
  server = undefined;
});

async function fetchSurvey(priceSurvey: unknown) {
  server = mockApi(() => ({
    status: 200,
    data: metricsBody({ ...proposedWire(), priceSurvey }),
  }));
  return getProductMetrics(PRODUCT_ID, QUERY);
}

describe('getProductMetrics proposed.priceSurvey (ROC-201)', () => {
  it('ROC-201: 서버가 보내는 수·비율·소표본 여부를 이름 그대로 옮긴다', async () => {
    const { proposed } = await fetchSurvey(surveyWire());

    expect(proposed?.priceSurvey).toEqual(surveyWire());
  });

  it('ROC-201: 다른 proposed 블록은 그대로 읽는다', async () => {
    const { proposed } = await fetchSurvey(surveyWire());

    expect(proposed?.pricePosition?.unitPrice).toBe(942);
  });

  it('ROC-201: 응답 0건(수 0·비율 null·소표본)은 객체 그대로 받는다', async () => {
    const { proposed } = await fetchSurvey(EMPTY_SURVEY);

    expect(proposed?.priceSurvey).toEqual(EMPTY_SURVEY);
  });

  it('ROC-201: 30건 미만이면 비율을 그대로 받고 smallSample이 true다', async () => {
    const wire = surveyWire({
      responses: 8,
      expensiveCount: 4,
      fairCount: 3,
      cheapCount: 1,
      expensiveRate: 0.5,
      fairRate: 0.375,
      cheapRate: 0.125,
      smallSample: true,
    });
    const { proposed } = await fetchSurvey(wire);

    expect(proposed?.priceSurvey).toEqual(wire);
  });

  it('ROC-201: 비율은 서버 값 그대로 둔다(화면에서 다시 계산하지 않는다)', async () => {
    // 1 ÷ 3은 서버가 0.333으로 한 번 반올림한다. 세 비율의 합이 1이 아니어도 고치지 않는다.
    const wire = surveyWire({
      responses: 3,
      expensiveCount: 1,
      fairCount: 1,
      cheapCount: 1,
      expensiveRate: 0.333,
      fairRate: 0.333,
      cheapRate: 0.333,
      smallSample: true,
    });
    const { proposed } = await fetchSurvey(wire);

    expect(proposed?.priceSurvey).toEqual(wire);
  });

  it('ROC-201: priceSurvey가 없거나 null이면(옛 서버) 블록만 비우고 지표는 받는다', async () => {
    const missing = await fetchSurvey(undefined);
    const nulled = await fetchSurvey(null);

    expect(missing.proposed).not.toHaveProperty('priceSurvey');
    expect(nulled.proposed).not.toHaveProperty('priceSurvey');
    expect(nulled.core.uniqueViewers).toBe(214);
    expect(nulled.proposed?.pricePosition).toBeDefined();
  });

  it.each<[string, unknown]>([
    ['객체가 아님', 52],
    ['배열', [52, 15, 30, 7]],
    ['responses가 없음', surveyWire({ responses: undefined })],
    ['responses가 문자열', surveyWire({ responses: '52' })],
    ['responses가 음수', surveyWire({ responses: -1 })],
    ['건수가 소수', surveyWire({ expensiveCount: 15.5 })],
    ['건수가 문자열', surveyWire({ fairCount: '30' })],
    ['건수 합이 responses와 다름', surveyWire({ responses: 53 })],
    ['비율이 문자열', surveyWire({ expensiveRate: '0.288' })],
    ['비율이 1 초과', surveyWire({ fairRate: 1.2 })],
    ['비율이 음수', surveyWire({ cheapRate: -0.1 })],
    ['비율이 NaN', surveyWire({ cheapRate: Number.NaN })],
    ['비율 키가 없음', surveyWire({ fairRate: undefined })],
    ['응답이 있는데 비율이 null', surveyWire({ expensiveRate: null })],
    ['응답이 0건인데 비율이 0', { ...EMPTY_SURVEY, expensiveRate: 0, fairRate: 0, cheapRate: 0 }],
    ['smallSample이 불리언이 아님', surveyWire({ smallSample: 'false' })],
    ['smallSample이 없음', surveyWire({ smallSample: undefined })],
  ])('ROC-201: 모양이 틀리면(%s) priceSurvey 블록만 비운다', async (_reason, wire) => {
    const { proposed, core } = await fetchSurvey(wire);

    expect(proposed).not.toHaveProperty('priceSurvey');
    // 가격 평가는 보조 정보라 핵심 지표와 다른 블록은 그대로 받는다.
    expect(core.uniqueViewers).toBe(214);
    expect(proposed?.pricePosition?.unitPrice).toBe(942);
  });
});
