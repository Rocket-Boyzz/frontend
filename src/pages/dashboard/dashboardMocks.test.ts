import { describe, expect, it } from 'vitest';
import {
  MOCK_COMPANY_PRODUCTS,
  MOCK_DASHBOARD_PERIODS,
  MOCK_HELD_PRODUCT,
  MOCK_NO_DATA_PRODUCT,
  MOCK_TODAY,
  mockEmptyPeriodMetrics,
  mockProductMetrics,
  segmentRatioOf,
} from './dashboardMocks';
import { periodOptions } from './dashboardPeriods';

const [FIRST, SECOND] = MOCK_COMPANY_PRODUCTS;
const [ALL, , LAST_WEEK] = MOCK_DASHBOARD_PERIODS;
const [HELD_ALL] = periodOptions(MOCK_HELD_PRODUCT.listedAt, MOCK_TODAY);

describe('ROC-57 목 표본 충분도·수집 기준', () => {
  it('표본 충분도는 30명 미만 판정 보류, 30~99명 표본 적음, 100명 이상 판정 가능이다(ADR-029 제안, ROC-53 표기)', () => {
    const sampleOf = (id: string) => mockProductMetrics(id, ALL, 'week')!.proposed?.sample;
    expect(sampleOf(FIRST.id)).toMatchObject({
      judgement: { tone: 'positive', label: '판정 가능' },
      label: '표본 판정 가능 (100명 이상)',
    });
    expect(sampleOf(SECOND.id)).toEqual({
      judgement: { tone: 'caution', label: '표본 적음' },
      label: '표본 적음 (100명 미만)',
      shortLabel: '표본 적음',
    });
    expect(sampleOf(MOCK_HELD_PRODUCT.id)).toMatchObject({
      judgement: { tone: 'negative', label: '판정 보류' },
      label: '표본 보류 (30명 미만)',
    });
  });

  it('수집 기준은 명세 문구이고, 30명 미만이면 core.smallSample이 true다', () => {
    const held = mockProductMetrics(MOCK_HELD_PRODUCT.id, HELD_ALL, 'week')!;
    expect(held.collection.basis).toBe('로그인한 소비자의 상세 조회·가상 구매');
    expect(held.core).toMatchObject({ uniqueViewers: 23, uniqueBuyers: 5, smallSample: true });
  });

  it('판정 보류 상품은 기간 2026-10-20 ~ 2026-10-25(Figma 122:2433)이고 추이 칸이 core와 맞는다', () => {
    expect(HELD_ALL).toEqual({ id: 'all', from: '2026-10-20', to: '2026-10-25' });
    const week = mockProductMetrics(MOCK_HELD_PRODUCT.id, HELD_ALL, 'week')!;
    expect(week.trend).toHaveLength(1);
    expect(week.trend[0]).toMatchObject({
      period: '2026-10-19',
      uniqueViewers: 23,
      uniqueBuyers: 5,
    });
    const day = mockProductMetrics(MOCK_HELD_PRODUCT.id, HELD_ALL, 'day')!;
    expect(day.trend.map((point) => point.period)).toEqual([
      '2026-10-20',
      '2026-10-21',
      '2026-10-22',
      '2026-10-23',
      '2026-10-24',
      '2026-10-25',
    ]);
    // 하루 고유 조회자는 기간 전체 고유 조회자보다 클 수 없고, 하루 구매자 합은 기간 구매자와 같다(목 가정)
    for (const point of day.trend) expect(point.uniqueViewers).toBeLessThanOrEqual(23);
    expect(day.trend.reduce((sum, point) => sum + point.uniqueBuyers, 0)).toBe(5);
  });

  it('판정 보류 상품의 연령대·성별·연령대×성별 칸 조회자·구매자 합이 core(23명·5명)와 같고 전환율은 칸 값으로 계산한다', () => {
    const { core, segments } = mockProductMetrics(MOCK_HELD_PRODUCT.id, HELD_ALL, 'week')!;
    const sums = (items: { uniqueViewers: number; uniqueBuyers: number }[]) => [
      items.reduce((sum, item) => sum + item.uniqueViewers, 0),
      items.reduce((sum, item) => sum + item.uniqueBuyers, 0),
    ];
    for (const items of [segments.ageGroup, segments.gender, segments.ageGroupGender]) {
      expect(sums(items)).toEqual([core.uniqueViewers, core.uniqueBuyers]);
    }
    for (const item of [...segments.ageGroup, ...segments.gender, ...segments.ageGroupGender]) {
      const expected =
        item.uniqueViewers === 0
          ? null
          : Math.round((item.uniqueBuyers / item.uniqueViewers) * 1000) / 1000;
      expect(item.rate).toBe(expected);
      expect(item.smallSample).toBe(true);
    }
  });

  it('수집 데이터가 없는 상품은 core가 모두 0이고 추이는 비고, 고객군은 칸 수를 고정해 0명 칸으로 채운다', () => {
    const empty = mockProductMetrics(MOCK_NO_DATA_PRODUCT.id, ALL, 'week')!;
    expect(empty.core).toEqual({
      views: 0,
      purchases: 0,
      uniqueViewers: 0,
      uniqueBuyers: 0,
      smallSample: true,
    });
    expect(empty.conversionRate).toBeNull();
    expect(empty.trend).toEqual([]);
    expect(empty.segments.ageGroup).toHaveLength(5);
    expect(empty.segments.gender).toHaveLength(2);
    expect(empty.segments.ageGroupGender).toHaveLength(10);
    expect(empty.segments.ageGroup[0]).toEqual({
      group: '10대',
      uniqueViewers: 0,
      uniqueBuyers: 0,
      rate: null,
      smallSample: true,
    });
  });

  it('ROC-181 고른 기간 반응 없음 목: 앞선 기간에 반응이 있던 상품도 고른 기간 core가 모두 0이고 진열일은 그대로다', () => {
    const empty = mockEmptyPeriodMetrics(FIRST.id, LAST_WEEK, 'week')!;
    expect(empty.range).toMatchObject({ from: '2026-10-19', to: '2026-10-25', unit: 'week' });
    expect(empty.collection.listedAt).toBe(FIRST.listedAt);
    expect(empty.core).toEqual({
      views: 0,
      purchases: 0,
      uniqueViewers: 0,
      uniqueBuyers: 0,
      smallSample: true,
    });
    expect(empty.trend).toEqual([]);
    expect(mockEmptyPeriodMetrics('없는-상품', LAST_WEEK, 'week')).toBeUndefined();
  });

  it('목 상품은 배열 위치가 아니라 id로 찾는다(순서를 바꿔도 같은 상품)', () => {
    expect(MOCK_HELD_PRODUCT.name).toBe('들기름 메밀 막국수');
    expect(MOCK_NO_DATA_PRODUCT.name).toBe('현미 누룽지 스낵');
  });
});

describe('ROC-55 목 추이·고객군(Figma 예시 숫자)', () => {
  it('주별 3칸이 1주차 96명·31명·32.3%, 윌슨 구간 23.8~42.2%다', () => {
    const metrics = mockProductMetrics(FIRST.id, ALL, 'week')!;
    expect(metrics.trend.map((point) => point.period)).toEqual([
      '2026-10-05',
      '2026-10-12',
      '2026-10-19',
    ]);
    expect(metrics.trend[0]).toMatchObject({
      uniqueViewers: 96,
      uniqueBuyers: 31,
      conversionRate: 0.323,
    });
    expect(metrics.proposed?.trendIntervals?.[0]).toEqual({
      period: '2026-10-05',
      lower: 0.238,
      upper: 0.422,
    });
    expect(metrics.proposed?.conversionInterval).toEqual({ lower: 0.272, upper: 0.397 });
  });

  it('일별은 21칸이고 기간을 바꾸면 그 안의 칸만 남는다', () => {
    expect(mockProductMetrics(FIRST.id, ALL, 'day')!.trend).toHaveLength(21);
    expect(mockProductMetrics(FIRST.id, LAST_WEEK, 'day')!.trend[0].period).toBe('2026-10-19');
    expect(mockProductMetrics(FIRST.id, LAST_WEEK, 'week')!.trend).toHaveLength(1);
  });

  it('진열일보다 앞선 칸은 없다(10/12 진열 상품은 2주차부터)', () => {
    expect(mockProductMetrics(SECOND.id, ALL, 'week')!.trend[0].period).toBe('2026-10-12');
  });

  it('고객군은 연령대 5·성별 2·연령대×성별 10칸이 고정 순서이고, 핵심 타깃 후보는 소표본이 아닌 칸만이다', () => {
    const { segments, proposed } = mockProductMetrics(FIRST.id, ALL, 'week')!;
    expect(segments.ageGroup.map((item) => item.group)).toEqual([
      '10대',
      '20대',
      '30대',
      '40대',
      '50대+',
    ]);
    expect(segments.gender.map((item) => item.group)).toEqual(['여', '남']);
    expect(segments.ageGroupGender).toHaveLength(10);
    expect(segments.ageGroup[1]).toMatchObject({
      uniqueViewers: 82,
      rate: 0.451,
      smallSample: false,
    });
    expect(segments.ageGroup[0]).toMatchObject({ uniqueViewers: 18, smallSample: true });
    expect(segments.ageGroupGender.find((item) => item.group === '30대·여')).toMatchObject({
      uniqueViewers: 30,
      smallSample: false,
    });
    // ROC-244: 서버처럼 전환율 높은 순(20대 여성 54.2% → 20대 45.1%)이고 1·2위 차이는 보이는 값끼리 뺀다.
    expect(proposed?.keyTargetGroups).toEqual(['20대·여', '20대']);
    expect(proposed?.keyTargetGap).toEqual({
      first: '20대·여',
      second: '20대',
      diff: 0.091,
      code: 'distinct',
    });
  });

  it('ROC-244: 전체 대비 배수는 연령대 5 → 성별 2 → 교차 10칸이고 정확한 분수를 한 번만 반올림한다', () => {
    const { proposed } = mockProductMetrics(FIRST.id, ALL, 'week')!;
    const ratios = proposed?.segmentRatios ?? [];
    expect(ratios).toHaveLength(17);
    expect(ratios.slice(0, 7).map((item) => item.group)).toEqual([
      '10대',
      '20대',
      '30대',
      '40대',
      '50대+',
      '여',
      '남',
    ]);
    // 20대: (37 × 214) ÷ (82 × 71) = 1.36. 보이는 전환율 45.1% ÷ 33.2%(1.358)와 같은 값이 아니라 서버 방식이다.
    expect(ratios.find((item) => item.group === '20대')?.ratio).toBe(1.36);
    expect(ratios.find((item) => item.group === '20대·여')?.ratio).toBe(1.63);
  });

  it('ROC-244: 배수는 정확한 분수를 정수 연산으로 HALF_UP 반올림한다(1.005 → 1.01, 1.0045 → 1)', () => {
    const overall = { viewers: 100, buyers: 200 };
    // 201 × 100 ÷ (100 × 200) = 1.005. 부동소수로 Math.round(x * 100) / 100 하면 1이 된다.
    expect(segmentRatioOf({ uniqueViewers: 100, uniqueBuyers: 201 }, overall)).toBe(1.01);
    expect(segmentRatioOf({ uniqueViewers: 1000, uniqueBuyers: 2009 }, overall)).toBe(1);
    // 구매자 0명이면 0이고(값은 있다), 조회자 0명이거나 전체 구매자가 0명이면 값이 없다.
    expect(segmentRatioOf({ uniqueViewers: 10, uniqueBuyers: 0 }, overall)).toBe(0);
    expect(segmentRatioOf({ uniqueViewers: 0, uniqueBuyers: 0 }, overall)).toBeNull();
    expect(
      segmentRatioOf({ uniqueViewers: 10, uniqueBuyers: 3 }, { viewers: 100, buyers: 0 }),
    ).toBeNull();
  });

  it('ROC-244: 핵심 타깃 카드 근거는 서버 규칙이다(후보는 keyTargetGroups 순서, 1·2위 결과 문장이 끝에 붙고 keyTargetGap.code와 맞다)', () => {
    const { proposed } = mockProductMetrics(FIRST.id, ALL, 'week')!;
    const basis = proposed?.judgements?.find((card) => card.key === 'target')?.basis ?? '';
    expect(basis.startsWith(`${proposed?.keyTargetGroups?.join(', ')}: `)).toBe(true);
    const sentence =
      proposed?.keyTargetGap?.code === 'close'
        ? '상위 두 후보의 전환율 차이가 기준 1%p 미만이라 근소합니다.'
        : '상위 두 후보의 전환율 차이가 기준 1%p 이상이라 차이가 있습니다.';
    expect(basis.endsWith(` ${sentence}`)).toBe(true);
  });

  it('ROC-244: 후보가 2개 미만이면 keyTargetGap이 없다', () => {
    const [, second] = MOCK_COMPANY_PRODUCTS;
    const { proposed } = mockProductMetrics(second.id, ALL, 'week')!;
    expect(proposed?.keyTargetGroups?.length ?? 0).toBeLessThan(2);
    expect(proposed?.keyTargetGap).toBeUndefined();
  });

  it('연령대×성별 전환율이 Figma 표(사용자 결정 기준, 소수 첫째 자리)와 같다', () => {
    const { ageGroupGender } = mockProductMetrics(FIRST.id, ALL, 'week')!.segments;
    expect(ageGroupGender.map((item) => [item.group, item.rate])).toEqual([
      ['10대·여', 0.3],
      ['10대·남', 0.25],
      ['20대·여', 0.542],
      ['20대·남', 0.324],
      ['30대·여', 0.333],
      ['30대·남', 0.25],
      ['40대·여', 0.222],
      ['40대·남', 0.25],
      ['50대+·여', 0.083],
      ['50대+·남', 0.3],
    ]);
  });
});

describe('ROC-59 목 categoryBaseline(backend ADR 2026-11-04-dashboard-category-baseline 모양)', () => {
  const baselineOf = (id: string, period = ALL) =>
    mockProductMetrics(id, period, 'week')!.proposed?.categoryBaseline;

  it('첫 상품: 기존 평균·조회자·ratio(둘째 자리)·판정·다른 기업 테스트 상품 평균을 서버 모양으로 준다', () => {
    expect(baselineOf(FIRST.id)).toEqual({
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

  it('두 평균의 95% 구간은 Figma 117:2049 예시(기존 19.0~25.4%, 다른 테스트 20.0~28.3%)와 같고, 다른 기업이 적으면 기존 평균 구간만 온다(ROC-205)', () => {
    const first = baselineOf(FIRST.id);
    expect(first?.conversionInterval).toEqual({ lower: 0.19, upper: 0.254 });
    expect(first?.testProducts?.conversionInterval).toEqual({ lower: 0.2, upper: 0.283 });

    const second = baselineOf(SECOND.id);
    expect(second?.conversionInterval).toBeDefined();
    expect(second?.testProducts).toBeNull();
  });

  it('다른 기업이 2곳 미만이면 testProducts가 null이고, 이 상품 구간이 평균을 걸치면 비슷이다', () => {
    expect(baselineOf(SECOND.id)).toMatchObject({
      testProducts: null,
      judgement: { code: 'similar', tone: 'neutral', label: '비슷' },
    });
  });

  it('이 상품이 소표본이면 판정 보류(neutral)이고, 기존 평균이 소표본이면 smallSample이지만 값은 온다', () => {
    expect(baselineOf(MOCK_HELD_PRODUCT.id, HELD_ALL)).toMatchObject({
      conversionRate: 0.22,
      uniqueViewers: 24,
      smallSample: true,
      conversionInterval: expect.objectContaining({ lower: expect.any(Number) }),
      testProducts: {
        uniqueViewers: 12,
        smallSample: true,
        conversionInterval: expect.objectContaining({ upper: expect.any(Number) }),
      },
      judgement: { code: 'insufficient', tone: 'neutral', label: '판정 보류' },
    });
  });

  it('카테고리 비교가 없는 상품은 categoryBaseline 키가 없다', () => {
    expect(baselineOf(MOCK_COMPANY_PRODUCTS[2].id)).toBeUndefined();
  });
});
