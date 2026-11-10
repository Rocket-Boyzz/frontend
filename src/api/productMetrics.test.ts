import { afterEach, describe, expect, it } from 'vitest';
import { errorBody, mockApi } from '../test/mockApi';
import { ApiError, CLIENT_ERROR_CODES } from './apiError';
import { proposedWire } from '../test/proposedWire';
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

  it('ROC-54: proposed가 없거나 null이거나 객체가 아니어도 지표는 받고 proposed만 비운다', async () => {
    for (const proposed of [undefined, null, 'x', [], 3]) {
      server?.restore();
      server = mockApi(() => ({ status: 200, data: { ...metricsBody(), proposed } }));

      const metrics = await getProductMetrics(PRODUCT_ID, QUERY);

      expect(metrics.proposed).toBeUndefined();
      expect(metrics.conversionRate).toBe(0.332);
    }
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

/*
 * ROC-54 서버 판정 proposed(backend ROC-138 ProductMetricsResponse.Proposed). 이름은 backend 구현을 따른다:
 * impression.uniqueImpressed(ADR-040 제안은 uniqueViewers), judgement.code, pricePosition.unitPrice·amountUnit.
 * 블록마다 따로 읽는다: null이거나 모양이 다른 블록은 그 블록만 비우고 지표 전체는 거절하지 않는다.
 * core·trend·segments가 틀리면 지금처럼 전체를 거절한다(위 describe).
 */
describe('getProductMetrics proposed (ROC-54)', () => {
  async function fetchProposed(proposed: unknown) {
    server?.restore();
    server = mockApi(() => ({ status: 200, data: { ...metricsBody(), proposed } }));
    return getProductMetrics(PRODUCT_ID, QUERY);
  }

  it('ROC-54: 서버가 보내는 판정 값을 이름 그대로 옮긴다', async () => {
    const { proposed } = await fetchProposed(proposedWire());

    expect(proposed?.conversionInterval).toEqual({ lower: 0.272, upper: 0.397 });
    expect(proposed?.previous).toEqual({
      conversionRate: 0.279,
      uniqueBuyers: 24,
      uniqueViewers: 86,
      viewRate: null,
    });
    expect(proposed?.impression).toEqual({ uniqueImpressed: 780, viewRate: 0.274 });
    expect(proposed?.pricePosition).toEqual({
      diffRate: 0.094,
      medianPrice: 4480,
      p25Price: 3900,
      p75Price: 5200,
      unitPrice: 4900,
      amountUnit: 'g',
    });
    expect(proposed?.sample).toEqual({
      judgement: { code: 'judgeable', tone: 'positive', label: '판정 가능' },
      label: '표본 판정 가능 (100명 이상)',
      shortLabel: '판정 가능',
    });
    expect(proposed?.keyTargetGroups).toEqual(['20대·여', '20대']);
    expect(proposed?.keyTargetGap).toEqual({
      first: '20대·여',
      second: '20대',
      diff: 0.091,
      code: 'distinct',
    });
    expect(proposed?.segmentRatios).toEqual(proposedWire().segmentRatios);
    expect(proposed?.judgements?.map((card) => card.key)).toEqual([
      'sample',
      'category',
      'trend',
      'target',
      'price',
    ]);
    // 카드 수가 바뀔 수 있어 인덱스가 아니라 key로 찾는다.
    expect(proposed?.judgements?.find((card) => card.key === 'target')).toEqual(
      proposedWire().judgements.find((card) => card.key === 'target'),
    );
  });

  it('ROC-59: categoryBaseline을 서버 값 그대로 읽는다(기존 평균·표본·ratio·판정·다른 기업 테스트 상품 평균)', async () => {
    const { proposed } = await fetchProposed(proposedWire());

    expect(proposed?.categoryBaseline).toEqual({
      categoryName: '비빔면',
      conversionRate: 0.22,
      conversionInterval: { lower: 0.19, upper: 0.254 },
      uniqueViewers: 640,
      smallSample: false,
      ratio: 1.51,
      judgement: { code: 'higher', tone: 'positive', label: '높음' },
      testProducts: {
        conversionRate: 0.239,
        conversionInterval: { lower: 0.2, upper: 0.283 },
        uniqueViewers: 402,
        smallSample: false,
      },
    });
  });

  it('ROC-59: 두 평균의 95% 구간(ROC-205)은 서버 값 그대로 읽는다(키 순서에 기대지 않는다)', async () => {
    const { categoryBaseline } = proposedWire();
    const { proposed } = await fetchProposed({
      ...proposedWire(),
      categoryBaseline: {
        testProducts: {
          smallSample: false,
          uniqueViewers: 402,
          conversionInterval: { upper: 0.283, lower: 0.2 },
          conversionRate: 0.239,
        },
        judgement: categoryBaseline.judgement,
        conversionInterval: { upper: 0.254, lower: 0.19 },
        ratio: 1.51,
        smallSample: false,
        uniqueViewers: 640,
        conversionRate: 0.22,
        categoryName: '비빔면',
      },
    });

    expect(proposed?.categoryBaseline?.conversionInterval).toEqual({ lower: 0.19, upper: 0.254 });
    expect(proposed?.categoryBaseline?.testProducts?.conversionInterval).toEqual({
      lower: 0.2,
      upper: 0.283,
    });
  });

  it('ROC-59: 평균 구간이 null(조회자 합 0)이거나 키가 없으면 구간 키를 두지 않고 나머지 평균은 그대로 받는다', async () => {
    const { categoryBaseline } = proposedWire();
    const { proposed } = await fetchProposed({
      ...proposedWire(),
      categoryBaseline: {
        ...categoryBaseline,
        conversionInterval: null,
        testProducts: { ...categoryBaseline.testProducts, conversionInterval: undefined },
      },
    });

    const baseline = proposed?.categoryBaseline;
    expect(baseline?.conversionRate).toBe(0.22);
    expect('conversionInterval' in (baseline ?? {})).toBe(false);
    expect('conversionInterval' in (baseline?.testProducts ?? {})).toBe(false);
    expect(baseline?.testProducts).toEqual({
      conversionRate: 0.239,
      uniqueViewers: 402,
      smallSample: false,
    });
  });

  it.each([
    ['하한이 상한보다 큼', { lower: 0.3, upper: 0.2 }],
    ['0~1을 벗어남', { lower: 0.1, upper: 1.5 }],
    ['문자열', { lower: '0.1', upper: '0.2' }],
    ['객체가 아님', 0.2],
  ])(
    'ROC-59: 평균 구간이 %s이면 그 구간만 비우고 평균 값과 이 상품 구간은 받는다',
    async (_, broken) => {
      const { categoryBaseline } = proposedWire();
      const { proposed } = await fetchProposed({
        ...proposedWire(),
        categoryBaseline: {
          ...categoryBaseline,
          conversionInterval: broken,
          testProducts: { ...categoryBaseline.testProducts, conversionInterval: broken },
        },
      });

      expect(proposed?.categoryBaseline?.conversionRate).toBe(0.22);
      expect(proposed?.categoryBaseline?.ratio).toBe(1.51);
      expect(proposed?.categoryBaseline?.conversionInterval).toBeUndefined();
      expect(proposed?.categoryBaseline?.testProducts).toEqual({
        conversionRate: 0.239,
        uniqueViewers: 402,
        smallSample: false,
      });
      expect(proposed?.conversionInterval).toEqual({ lower: 0.272, upper: 0.397 });
    },
  );

  it('ROC-59: 비교할 기존 상품이 없으면(conversionRate·ratio null, 조회자 0, 소표본, 판정 보류) 블록을 버리지 않고 null을 담는다', async () => {
    const { proposed } = await fetchProposed({
      ...proposedWire(),
      categoryBaseline: {
        categoryName: '파이/케익',
        conversionRate: null,
        uniqueViewers: 0,
        smallSample: true,
        ratio: null,
        judgement: { code: 'insufficient', tone: 'neutral', label: '판정 보류' },
        testProducts: null,
      },
    });

    expect(proposed?.categoryBaseline).toEqual({
      categoryName: '파이/케익',
      conversionRate: null,
      uniqueViewers: 0,
      smallSample: true,
      ratio: null,
      judgement: { code: 'insufficient', tone: 'neutral', label: '판정 보류' },
      testProducts: null,
    });
  });

  it('ROC-59: 전환율과 ratio가 1(100%)을 넘어도 그대로 받고, 소표본 값도 버리지 않는다', async () => {
    const { proposed } = await fetchProposed({
      ...proposedWire(),
      categoryBaseline: {
        ...proposedWire().categoryBaseline,
        conversionRate: 1.5,
        uniqueViewers: 12,
        smallSample: true,
        ratio: 12.5,
        testProducts: { conversionRate: 2, uniqueViewers: 8, smallSample: true },
      },
    });

    expect(proposed?.categoryBaseline).toMatchObject({
      conversionRate: 1.5,
      uniqueViewers: 12,
      smallSample: true,
      ratio: 12.5,
      testProducts: { conversionRate: 2, uniqueViewers: 8, smallSample: true },
    });
  });

  it.each([
    ['null(다른 기업 2곳 미만)', null],
    ['키가 없음', undefined],
    [
      '모양이 다름(조회자 수가 문자열)',
      { conversionRate: 0.2, uniqueViewers: '50', smallSample: false },
    ],
  ])(
    'ROC-59: testProducts가 %s이면 testProducts만 null이고 기존 평균 비교는 받는다',
    async (_, testProducts) => {
      const { proposed } = await fetchProposed({
        ...proposedWire(),
        categoryBaseline: { ...proposedWire().categoryBaseline, testProducts },
      });

      expect(proposed?.categoryBaseline?.testProducts).toBeNull();
      expect(proposed?.categoryBaseline?.ratio).toBe(1.51);
    },
  );

  it('ROC-59: categoryBaseline이 null이면(카테고리 없음·세부 카테고리 아님·기간이 운영 기간 밖) 키를 두지 않는다', async () => {
    const { proposed } = await fetchProposed({ ...proposedWire(), categoryBaseline: null });

    expect(proposed).toBeDefined();
    expect('categoryBaseline' in (proposed ?? {})).toBe(false);
  });

  it('ROC-59: 응답 최상위에 comparison이 와도 읽지 않는다(상품 간 비교는 proposed.categoryBaseline만 쓴다)', async () => {
    server?.restore();
    server = mockApi(() => ({
      status: 200,
      data: { ...metricsBody(), comparison: { anything: 1 }, proposed: proposedWire() },
    }));
    const metrics = await getProductMetrics(PRODUCT_ID, QUERY);

    expect('comparison' in metrics).toBe(false);
  });

  it('ROC-198: 한 줄 요약은 쓰지 않으므로 응답에 summary가 와도 읽지 않는다', async () => {
    const { proposed } = await fetchProposed({
      ...proposedWire(),
      summary: [{ text: '조회자 214명 중 ' }, { text: '33.2%', emphasis: true }],
    });

    expect(proposed).toBeDefined();
    expect(proposed).not.toHaveProperty('summary');
  });

  it('ROC-54: 추이·고객군 구간은 조회자 0명 칸(lower·upper null)을 빼고 나머지를 period·group으로 짝지을 수 있게 둔다', async () => {
    const { proposed } = await fetchProposed({
      ...proposedWire(),
      trendIntervals: [
        { period: '2026-10-05', lower: 0.239, upper: 0.422 },
        { period: '2026-10-12', lower: null, upper: null },
      ],
    });

    expect(proposed?.trendIntervals).toEqual([
      { period: '2026-10-05', lower: 0.239, upper: 0.422 },
    ]);
    expect(proposed?.segmentIntervals?.map((item) => item.group)).toEqual([
      '10대',
      '20대',
      '30대',
      '40대',
      '여',
      '남',
    ]);
  });

  it('ROC-54: 데이터 없음 응답처럼 블록이 null·빈 배열이어도 받는다(키는 남고 값만 비어 있다)', async () => {
    const { proposed } = await fetchProposed({
      conversionInterval: null,
      previous: null,
      impression: null,
      pricePosition: null,
      sample: proposedWire().sample,
      trendIntervals: [],
      segmentIntervals: [],
      segmentRatios: [],
      keyTargetGroups: [],
      keyTargetGap: null,
      judgements: proposedWire().judgements,
    });

    expect(proposed?.conversionInterval).toBeUndefined();
    expect(proposed?.previous).toBeUndefined();
    expect(proposed?.impression).toBeUndefined();
    expect(proposed?.pricePosition).toBeUndefined();
    expect(proposed?.trendIntervals).toEqual([]);
    expect(proposed?.segmentIntervals).toEqual([]);
    expect(proposed?.keyTargetGroups).toEqual([]);
    // 후보가 2개 미만이면 서버가 keyTargetGap을 null로 준다(키는 남는다). 블록만 비고 화면은 그리지 않는다.
    expect(proposed?.segmentRatios).toEqual([]);
    expect(proposed?.keyTargetGap).toBeUndefined();
    expect(proposed?.sample?.label).toBe('표본 판정 가능 (100명 이상)');
  });

  it('ROC-244: 고객군 배수는 값이 없는 칸(ratio null)을 남기고, 0·1 초과 배수도 받는다', async () => {
    const { proposed } = await fetchProposed({
      ...proposedWire(),
      segmentRatios: [
        { group: '10대', ratio: 0 },
        { group: '20대', ratio: 1.36 },
        { group: '40대', ratio: null },
        { group: '20대·여', ratio: 3 },
      ],
    });

    expect(proposed?.segmentRatios).toEqual([
      { group: '10대', ratio: 0 },
      { group: '20대', ratio: 1.36 },
      { group: '40대', ratio: null },
      { group: '20대·여', ratio: 3 },
    ]);
  });

  it('ROC-244: keyTargetGap은 동률(diff 0, close)도 받는다', async () => {
    const { proposed } = await fetchProposed({
      ...proposedWire(),
      keyTargetGap: { first: '20대', second: '30대', diff: 0, code: 'close' },
    });

    expect(proposed?.keyTargetGap).toEqual({
      first: '20대',
      second: '30대',
      diff: 0,
      code: 'close',
    });
  });

  it('ROC-54: 직전 칸 값이 일부 null이어도(조회자 0명 칸의 전환율, 칸별 노출 집계 없음) 받는다', async () => {
    const { proposed } = await fetchProposed({
      ...proposedWire(),
      previous: { conversionRate: null, uniqueBuyers: 0, uniqueViewers: 0, viewRate: null },
    });

    expect(proposed?.previous).toEqual({
      conversionRate: null,
      uniqueBuyers: 0,
      uniqueViewers: 0,
      viewRate: null,
    });
  });

  it('ROC-54: 가격 위치는 음수·1 초과 diffRate도 받는다(중앙값보다 싸면 음수, 3배면 2)', async () => {
    for (const diffRate of [-0.35, 2]) {
      const { proposed } = await fetchProposed({
        ...proposedWire(),
        pricePosition: { ...proposedWire().pricePosition, diffRate },
      });

      expect(proposed?.pricePosition?.diffRate).toBe(diffRate);
    }
  });

  it.each<[string, string, unknown]>([
    ['conversionInterval', '구간 값이 문자열', { lower: '0.2', upper: 0.4 }],
    ['conversionInterval', '구간 하한이 상한보다 큼', { lower: 0.5, upper: 0.4 }],
    ['conversionInterval', '구간이 0~1 밖', { lower: 0.2, upper: 1.4 }],
    ['previous', '조회자 수가 음수', { ...proposedWire().previous, uniqueViewers: -1 }],
    ['previous', '전환율이 문자열', { ...proposedWire().previous, conversionRate: '0.3' }],
    ['impression', '노출자 수가 소수', { uniqueImpressed: 1.5, viewRate: 0.2 }],
    [
      'impression',
      'ADR-040 제안 이름(uniqueViewers)만 있음',
      { uniqueViewers: 780, viewRate: 0.274 },
    ],
    ['impression', '조회율이 NaN', { uniqueImpressed: 10, viewRate: Number.NaN }],
    ['pricePosition', '중앙값이 문자열', { ...proposedWire().pricePosition, medianPrice: '4480' }],
    [
      'pricePosition',
      'ROC-200: 테스트 가격(unitPrice)이 없음',
      { ...proposedWire().pricePosition, unitPrice: undefined },
    ],
    [
      'pricePosition',
      'ROC-200: 테스트 가격이 소수',
      { ...proposedWire().pricePosition, unitPrice: 49.5 },
    ],
    ['pricePosition', '단위가 g·ml이 아님', { ...proposedWire().pricePosition, amountUnit: 'kg' }],
    ['pricePosition', 'diffRate가 NaN', { ...proposedWire().pricePosition, diffRate: Number.NaN }],
    [
      'sample',
      '판정 tone이 모르는 값',
      { ...proposedWire().sample, judgement: { code: 'x', tone: 'great', label: '좋음' } },
    ],
    ['sample', '문구가 없음', { judgement: proposedWire().sample.judgement }],
    ['trendIntervals', '배열이 아님', {}],
    ['trendIntervals', '칸의 기간 형식이 다름', [{ period: '10/5', lower: 0.1, upper: 0.2 }]],
    ['trendIntervals', '칸의 한쪽만 null', [{ period: '2026-10-05', lower: null, upper: 0.2 }]],
    ['segmentIntervals', '칸의 이름이 없음', [{ lower: 0.1, upper: 0.2 }]],
    [
      'categoryBaseline',
      '기존 조회자 수가 없음',
      { ...proposedWire().categoryBaseline, uniqueViewers: undefined },
    ],
    [
      'categoryBaseline',
      'smallSample이 불리언이 아님',
      { ...proposedWire().categoryBaseline, smallSample: 'false' },
    ],
    ['categoryBaseline', 'ratio가 음수', { ...proposedWire().categoryBaseline, ratio: -1 }],
    ['categoryBaseline', 'ratio가 문자열', { ...proposedWire().categoryBaseline, ratio: '1.5' }],
    [
      'categoryBaseline',
      'conversionRate가 문자열',
      { ...proposedWire().categoryBaseline, conversionRate: '0.2' },
    ],
    [
      'categoryBaseline',
      '판정 tone이 모르는 값',
      { ...proposedWire().categoryBaseline, judgement: { tone: 'great', label: '좋음' } },
    ],
    ['keyTargetGroups', '문자열이 아닌 값이 섞임', ['20대', 3]],
    ['segmentRatios', 'ROC-244: 배열이 아님', {}],
    ['segmentRatios', 'ROC-244: 칸의 이름이 없음', [{ ratio: 1.2 }]],
    ['segmentRatios', 'ROC-244: 배수가 문자열', [{ group: '20대', ratio: '1.2' }]],
    ['segmentRatios', 'ROC-244: 배수가 음수', [{ group: '20대', ratio: -0.5 }]],
    [
      'segmentRatios',
      'ROC-244: 한 칸이라도 틀리면 배열 전체를 비운다',
      [
        { group: '20대', ratio: 1.36 },
        { group: '30대', ratio: 'x' },
      ],
    ],
    ['keyTargetGap', 'ROC-244: 객체가 아님', ['20대·여', '20대']],
    ['keyTargetGap', 'ROC-244: 1위 이름이 없음', { second: '20대', diff: 0.09, code: 'distinct' }],
    [
      'keyTargetGap',
      'ROC-244: 차이가 문자열',
      { first: '20대·여', second: '20대', diff: '0.09', code: 'distinct' },
    ],
    [
      'keyTargetGap',
      'ROC-244: 차이가 0~1 밖',
      { first: '20대·여', second: '20대', diff: 9, code: 'distinct' },
    ],
    [
      'keyTargetGap',
      'ROC-244: 모르는 코드',
      { first: '20대·여', second: '20대', diff: 0.09, code: 'tie' },
    ],
    ['keyTargetGap', 'ROC-244: 코드가 없음', { first: '20대·여', second: '20대', diff: 0.09 }],
    ['judgements', '카드의 판정이 없음', [{ key: 'sample', label: '표본 충분도', basis: '근거' }]],
    [
      'judgements',
      '한 장이라도 모양이 다름',
      [proposedWire().judgements[0], { ...proposedWire().judgements[1], basis: 3 }],
    ],
  ])(
    'ROC-54: %s 블록이 틀리면(%s) 그 블록만 비우고 나머지와 지표는 받는다',
    async (block, _, value) => {
      const metrics = await fetchProposed({ ...proposedWire(), [block]: value });

      type Proposed = NonNullable<typeof metrics.proposed>;
      expect(metrics.proposed).toBeDefined();
      expect(metrics.proposed?.[block as keyof Proposed]).toBeUndefined();
      // 다른 블록은 그대로다
      for (const key of Object.keys(proposedWire()).filter((name) => name !== block)) {
        expect(metrics.proposed?.[key as keyof Proposed]).toBeDefined();
      }
      expect(metrics.core.uniqueViewers).toBe(214);
      expect(metrics.trend).toHaveLength(2);
    },
  );

  it('ROC-54: proposed가 맞아도 core가 틀리면 지금처럼 전체를 거절한다', async () => {
    server?.restore();
    server = mockApi(() => ({
      status: 200,
      data: { ...metricsBody(), core: undefined, proposed: proposedWire() },
    }));

    await expect(getProductMetrics(PRODUCT_ID, QUERY)).rejects.toMatchObject({
      code: CLIENT_ERROR_CODES.unexpectedResponse,
    });
  });
});
