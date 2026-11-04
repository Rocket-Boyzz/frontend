import { afterEach, describe, expect, it } from 'vitest';
import { errorBody, mockApi } from '../test/mockApi';
import { ApiError, CLIENT_ERROR_CODES } from './apiError';
import { getProductMetrics, productMetricsPath } from './productMetrics';

const PRODUCT_ID = '2b6f0e10-0000-4000-8000-000000000001';
const QUERY = { from: '2026-10-05', to: '2026-10-25', unit: 'week' } as const;

/** backend develop ProductMetricsResponse 모양(데이터 있음). 비율은 0~1 JSON 숫자, 날짜는 Asia/Seoul YYYY-MM-DD. */
function metricsBody() {
  return {
    productId: PRODUCT_ID,
    range: { from: '2026-10-05', to: '2026-10-25', unit: 'week', timezone: 'Asia/Seoul' },
    collection: {
      listedAt: '2026-10-04T15:00:00Z',
      basis: '로그인한 소비자의 상세 조회·가상 구매',
    },
    core: { views: 300, purchases: 80, uniqueViewers: 214, uniqueBuyers: 71, smallSample: false },
    conversionRate: 0.332,
    trend: [
      {
        period: '2026-10-05',
        days: 7,
        views: 120,
        purchases: 30,
        uniqueViewers: 90,
        uniqueBuyers: 27,
        conversionRate: 0.3,
        smallSample: false,
      },
      {
        period: '2026-10-12',
        days: 7,
        views: 10,
        purchases: 0,
        uniqueViewers: 0,
        uniqueBuyers: 0,
        conversionRate: null,
        smallSample: true,
      },
    ],
    segments: {
      ageGroup: [
        { group: '20대', uniqueViewers: 60, uniqueBuyers: 21, rate: 0.35, smallSample: false },
      ],
      gender: [{ group: '여', uniqueViewers: 20, uniqueBuyers: 0, rate: null, smallSample: true }],
      ageGroupGender: [
        { group: '20대·여', uniqueViewers: 25, uniqueBuyers: 9, rate: 0.36, smallSample: true },
      ],
    },
  };
}

/** 데이터 없음: core 0, conversionRate null, trend 빈 배열, segments는 빈 배열 세 개(backend ProductMetricsResponse.Segments.EMPTY). */
function noDataBody() {
  return {
    ...metricsBody(),
    core: { views: 0, purchases: 0, uniqueViewers: 0, uniqueBuyers: 0, smallSample: true },
    conversionRate: null,
    trend: [],
    segments: { ageGroup: [], gender: [], ageGroupGender: [] },
  };
}

let server: ReturnType<typeof mockApi> | undefined;

afterEach(() => {
  server?.restore();
  server = undefined;
});

describe('getProductMetrics (ROC-58)', () => {
  it('ROC-58: GET /company/products/{id}/metrics에 from·to·unit을 쿼리로 보낸다', async () => {
    server = mockApi(() => ({ status: 200, data: metricsBody() }));

    await getProductMetrics(PRODUCT_ID, QUERY);

    expect(server.calls).toHaveLength(1);
    expect(server.calls[0].method).toBe('GET');
    expect(server.calls[0].url).toBe(
      `/company/products/${PRODUCT_ID}/metrics?from=2026-10-05&to=2026-10-25&unit=week`,
    );
  });

  it('ROC-58: 상품 id는 경로 조각으로 인코딩해 넣는다', () => {
    expect(productMetricsPath('a/b', QUERY)).toBe(
      '/company/products/a%2Fb/metrics?from=2026-10-05&to=2026-10-25&unit=week',
    );
  });

  it('ROC-58: 수집 기준·고른 기간·핵심 지표·소표본 판정을 그대로 옮긴다', async () => {
    server = mockApi(() => ({ status: 200, data: metricsBody() }));

    const metrics = await getProductMetrics(PRODUCT_ID, QUERY);

    expect(metrics.productId).toBe(PRODUCT_ID);
    expect(metrics.range).toEqual({
      from: '2026-10-05',
      to: '2026-10-25',
      unit: 'week',
      timezone: 'Asia/Seoul',
    });
    expect(metrics.collection).toEqual({
      listedAt: '2026-10-04T15:00:00Z',
      basis: '로그인한 소비자의 상세 조회·가상 구매',
    });
    expect(metrics.core).toEqual({
      views: 300,
      purchases: 80,
      uniqueViewers: 214,
      uniqueBuyers: 71,
      smallSample: false,
    });
    expect(metrics.conversionRate).toBe(0.332);
  });

  it('ROC-56: 추이 칸과 고객군 칸을 값 그대로 옮긴다(비율은 다시 반올림하지 않는다)', async () => {
    server = mockApi(() => ({ status: 200, data: metricsBody() }));

    const metrics = await getProductMetrics(PRODUCT_ID, QUERY);

    expect(metrics.trend).toHaveLength(2);
    expect(metrics.trend[0]).toEqual(metricsBody().trend[0]);
    expect(metrics.trend[1].conversionRate).toBeNull();
    expect(metrics.trend[1].smallSample).toBe(true);
    expect(metrics.segments.ageGroup[0]).toEqual({
      group: '20대',
      uniqueViewers: 60,
      uniqueBuyers: 21,
      rate: 0.35,
      smallSample: false,
    });
    expect(metrics.segments.gender[0].rate).toBeNull();
    expect(metrics.segments.ageGroupGender[0].group).toBe('20대·여');
  });

  it('ROC-58: 데이터 없음 응답(core 0, trend·segments 빈 배열)도 받는다', async () => {
    server = mockApi(() => ({ status: 200, data: noDataBody() }));

    const metrics = await getProductMetrics(PRODUCT_ID, QUERY);

    expect(metrics.core).toMatchObject({ views: 0, uniqueViewers: 0, smallSample: true });
    expect(metrics.conversionRate).toBeNull();
    expect(metrics.trend).toEqual([]);
    expect(metrics.segments).toEqual({ ageGroup: [], gender: [], ageGroupGender: [] });
  });

  it('ROC-58: 서버가 보내지 않는 선택 필드(core.smallSample, trend의 days·smallSample)는 없어도 받는다', async () => {
    const body = metricsBody();
    const core: Partial<typeof body.core> = { ...body.core };
    delete core.smallSample;
    const point: Partial<(typeof body.trend)[number]> = { ...body.trend[0] };
    delete point.days;
    delete point.smallSample;
    server = mockApi(() => ({ status: 200, data: { ...body, core, trend: [point] } }));

    const metrics = await getProductMetrics(PRODUCT_ID, QUERY);

    expect(metrics.core.smallSample).toBeUndefined();
    expect(metrics.trend[0].days).toBeUndefined();
    expect(metrics.trend[0].smallSample).toBeUndefined();
  });

  it('ROC-58: 서버에 없는 proposed(ADR-040 서버 판정)는 응답에 있어도 옮기지 않는다', async () => {
    server = mockApi(() => ({
      status: 200,
      data: { ...metricsBody(), proposed: { conversionInterval: { lower: 0.2, upper: 0.4 } } },
    }));

    const metrics = await getProductMetrics(PRODUCT_ID, QUERY);

    expect(metrics.proposed).toBeUndefined();
  });

  it.each([1.5, 10])(
    'ROC-58: 전환율 %f처럼 1을 넘는 값도 받는다(조회 범위 밖에서 조회한 구매자 때문에 구매자가 조회자보다 많을 수 있다)',
    async (rate) => {
      const body = metricsBody();
      server = mockApi(() => ({
        status: 200,
        data: {
          ...body,
          core: { ...body.core, uniqueViewers: 2, uniqueBuyers: 3 },
          conversionRate: rate,
          segments: {
            ...body.segments,
            ageGroup: [
              { ...body.segments.ageGroup[0], uniqueViewers: 1, uniqueBuyers: 3, rate: 3 },
            ],
          },
        },
      }));

      const metrics = await getProductMetrics(PRODUCT_ID, QUERY);

      expect(metrics.conversionRate).toBe(rate);
      expect(metrics.segments.ageGroup[0].rate).toBe(3);
    },
  );

  it.each([
    ['핵심 지표가 빠짐', { ...metricsBody(), core: undefined }],
    ['핵심 지표가 음수', { ...metricsBody(), core: { ...metricsBody().core, views: -1 } }],
    ['핵심 지표가 소수', { ...metricsBody(), core: { ...metricsBody().core, uniqueBuyers: 1.5 } }],
    ['전환율이 문자열', { ...metricsBody(), conversionRate: '0.332' }],
    ['전환율이 음수', { ...metricsBody(), conversionRate: -0.1 }],
    ['전환율이 NaN', { ...metricsBody(), conversionRate: Number.NaN }],
    ['전환율이 Infinity', { ...metricsBody(), conversionRate: Number.POSITIVE_INFINITY }],
    [
      '고객군 rate가 음수',
      {
        ...metricsBody(),
        segments: {
          ...metricsBody().segments,
          ageGroup: [{ ...metricsBody().segments.ageGroup[0], rate: -1 }],
        },
      },
    ],
    [
      '고객군 rate가 문자열',
      {
        ...metricsBody(),
        segments: {
          ...metricsBody().segments,
          gender: [{ ...metricsBody().segments.gender[0], rate: '1.5' }],
        },
      },
    ],
    [
      '추이 칸 전환율이 1 초과(추이는 칸의 조회자 안에서만 세어 1을 넘지 않는다)',
      { ...metricsBody(), trend: [{ ...metricsBody().trend[0], conversionRate: 1.5 }] },
    ],
    ['전환율 키가 없음(null이 아님)', { ...metricsBody(), conversionRate: undefined }],
    [
      '단위가 day·week가 아님',
      { ...metricsBody(), range: { ...metricsBody().range, unit: 'month' } },
    ],
    ['수집 시작 시각이 비어 있음', { ...metricsBody(), collection: { listedAt: '', basis: 'x' } }],
    ['추이가 배열이 아님', { ...metricsBody(), trend: {} }],
    [
      '추이 칸의 기간 형식이 다름',
      { ...metricsBody(), trend: [{ ...metricsBody().trend[0], period: '10/5' }] },
    ],
    [
      '고객군 칸의 이름이 없음',
      { ...metricsBody(), segments: { ...metricsBody().segments, gender: [{ uniqueViewers: 1 }] } },
    ],
    ['고객군 배열이 빠짐', { ...metricsBody(), segments: { ageGroup: [], gender: [] } }],
    ['본문이 객체가 아님', 'ok'],
  ])('ROC-58: 응답 형식이 맞지 않으면(%s) UNEXPECTED_RESPONSE 오류로 거절한다', async (_, data) => {
    server = mockApi(() => ({ status: 200, data }));

    await expect(getProductMetrics(PRODUCT_ID, QUERY)).rejects.toMatchObject({
      status: 200,
      code: CLIENT_ERROR_CODES.unexpectedResponse,
    });
  });

  it.each([
    [403, 'FORBIDDEN'],
    [403, 'FORBIDDEN_COMPANY'],
    [404, 'PRODUCT_NOT_FOUND'],
    [400, 'INVALID_RANGE'],
    [400, 'INVALID_INPUT'],
  ])('ROC-58: %i %s는 ApiError(상태·코드·requestId)로 던진다', async (status, code) => {
    server = mockApi(() => ({ status, data: errorBody(code, '서버 문구') }));

    const error = await getProductMetrics(PRODUCT_ID, QUERY).catch((reason: unknown) => reason);

    expect(error).toBeInstanceOf(ApiError);
    expect(error).toMatchObject({ status, code, message: '서버 문구', requestId: 'req_test' });
  });

  it('ROC-58: 연결 실패는 NETWORK_ERROR다', async () => {
    server = mockApi(() => 'network-error');

    await expect(getProductMetrics(PRODUCT_ID, QUERY)).rejects.toMatchObject({
      status: null,
      code: CLIENT_ERROR_CODES.network,
    });
  });
});
