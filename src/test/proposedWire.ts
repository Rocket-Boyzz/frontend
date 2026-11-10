/**
 * 서버가 보내는 proposed(서버 판정 묶음)의 실제 모양. backend develop ProductMetricsResponse.Proposed·
 * ProposedMetricsBuilder(ROC-138)와 ADR `2026-11-03-dashboard-judgements`를 옮겼다.
 * categoryBaseline·판정 카드 category·price는 backend ADR 2026-11-04-dashboard-category-baseline(ROC-199)의 모양이고,
 * 두 평균의 conversionInterval은 backend ADR 2026-11-05-category-baseline-interval(ROC-205)의 모양이다.
 * 판정 카드는 5장(sample → category → trend → target → price)이고, 판정에는 code가 더해져 있다.
 * 값은 214명·71명 상품의 주별(3주) 지표(src/pages/dashboard/dashboardMocks.ts 첫 상품)와 맞춘다.
 */
export function proposedWire() {
  return {
    conversionInterval: { lower: 0.272, upper: 0.397 },
    previous: { conversionRate: 0.279, uniqueBuyers: 24, uniqueViewers: 86, viewRate: null },
    impression: { uniqueImpressed: 780, viewRate: 0.274 },
    categoryBaseline: {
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
    },
    pricePosition: {
      diffRate: 0.094,
      medianPrice: 4480,
      p25Price: 3900,
      p75Price: 5200,
      unitPrice: 4900,
      amountUnit: 'g',
    },
    sample: {
      judgement: { code: 'judgeable', tone: 'positive', label: '판정 가능' },
      label: '표본 판정 가능 (100명 이상)',
      shortLabel: '판정 가능',
    },
    trendIntervals: [
      { period: '2026-10-05', lower: 0.239, upper: 0.422 },
      { period: '2026-10-12', lower: 0.195, upper: 0.376 },
      { period: '2026-10-19', lower: 0.145, upper: 0.337 },
    ],
    segmentIntervals: [
      { group: '10대', lower: 0.1, upper: 0.4 },
      { group: '20대', lower: 0.3, upper: 0.5 },
      { group: '30대', lower: 0.2, upper: 0.4 },
      { group: '40대', lower: 0.1, upper: 0.3 },
      { group: '50대+', lower: null, upper: null },
      { group: '여', lower: 0.2, upper: 0.4 },
      { group: '남', lower: 0.2, upper: 0.4 },
    ],
    // 고객군 비교값(ROC-244, backend ROC-212): 전체 대비 배수 17칸, 전환율 높은 순 후보, 1·2위 차이
    segmentRatios: [
      { group: '10대', ratio: 0.84 },
      { group: '20대', ratio: 1.36 },
      { group: '30대', ratio: 0.88 },
      { group: '40대', ratio: 0.71 },
      { group: '50대+', ratio: 0.55 },
      { group: '여', ratio: 1.12 },
      { group: '남', ratio: 0.85 },
      { group: '10대·여', ratio: 0.9 },
      { group: '10대·남', ratio: 0.75 },
      { group: '20대·여', ratio: 1.63 },
      { group: '20대·남', ratio: 0.98 },
      { group: '30대·여', ratio: 1 },
      { group: '30대·남', ratio: 0.75 },
      { group: '40대·여', ratio: 0.67 },
      { group: '40대·남', ratio: 0.75 },
      { group: '50대+·여', ratio: 0.25 },
      { group: '50대+·남', ratio: 0.9 },
    ],
    keyTargetGroups: ['20대·여', '20대'],
    keyTargetGap: { first: '20대·여', second: '20대', diff: 0.091, code: 'distinct' },
    judgements: [
      {
        key: 'sample',
        label: '표본 충분도',
        judgement: { code: 'judgeable', tone: 'positive', label: '판정 가능' },
        basis:
          '고른 기간의 고유 조회자 214명입니다. 30명 미만은 판정 보류, 30명 이상 100명 미만은 예비, 100명 이상은 판정 가능입니다.',
      },
      {
        key: 'category',
        label: '카테고리 대비 반응',
        judgement: { code: 'higher', tone: 'positive', label: '높음' },
        basis:
          '이 상품 전환율 33.2%의 95% 구간(27.2~39.7%) 하한이 같은 카테고리 기존 상품 평균(22.0%)보다 높습니다.',
      },
      {
        key: 'trend',
        label: '기간 추이',
        judgement: { code: 'flat', tone: 'neutral', label: '변화 판정 없음' },
        basis:
          '첫 주(2026-10-05 주) 32.3%(23.9~42.2%)와 마지막 주(2026-10-19 주) 22.9%(14.5~33.7%)의 전환율 95% 구간이 겹쳐 변화를 판정하지 않습니다.',
      },
      {
        key: 'target',
        label: '핵심 타깃',
        judgement: { code: 'candidates', tone: 'positive', label: '후보 2개' },
        basis:
          '20대·여, 20대: 조회자 30명 이상, 전체 전환율 대비 1.2배 이상, 95% 구간 하한이 전체 전환율(33.2%)보다 높습니다. 상위 두 후보의 전환율 차이가 기준 1%p 이상이라 차이가 있습니다.',
      },
      {
        key: 'price',
        label: '가격 검토 방향',
        judgement: { code: 'no_signal', tone: 'neutral', label: '점검 신호 없음' },
        basis: '카테고리 대비 반응이 낮지 않아 가격 점검 신호가 없습니다.',
      },
    ],
  };
}
