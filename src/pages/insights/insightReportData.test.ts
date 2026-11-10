import { describe, expect, it } from 'vitest';
import {
  MOCK_COMPANY_PRODUCTS,
  MOCK_DASHBOARD_PERIODS,
  mockProductMetrics,
} from '../dashboard/dashboardMocks';
import type { ProductMetrics, SegmentMetric } from '../dashboard/dashboardTypes';
import {
  compareBars,
  heroStats,
  priceCards,
  rateBarMax,
  sampleMeter,
  segmentLabel,
  splitConclusion,
  representativeKeyTarget,
  targetBars,
  weeklyTrend,
} from './insightReportData';

const [PRODUCT] = MOCK_COMPANY_PRODUCTS;
const [ALL] = MOCK_DASHBOARD_PERIODS;
const METRICS = mockProductMetrics(PRODUCT.id, ALL, 'week')!;

function segment(group: string, uniqueViewers: number, rate: number | null): SegmentMetric {
  return { group, uniqueViewers, uniqueBuyers: 0, rate, smallSample: uniqueViewers < 30 };
}

describe('ROC-229 AI 인사이트 v2 화면 값', () => {
  describe('한 줄 결론 나누기(최대 2문장, 첫 문장이 제목)', () => {
    it('두 문장이면 첫 문장은 제목, 나머지는 설명이다', () => {
      expect(splitConclusion('반응이 높습니다. 다만 3주 더 확인하세요.')).toEqual({
        title: '반응이 높습니다.',
        description: '다만 3주 더 확인하세요.',
      });
    });

    it('소수점(33.2%)에서는 나누지 않는다', () => {
      expect(splitConclusion('전환율 33.2%로 높습니다. 더 확인하세요.')).toEqual({
        title: '전환율 33.2%로 높습니다.',
        description: '더 확인하세요.',
      });
    });

    it('한 문장이면 설명이 없다', () => {
      expect(splitConclusion('반응이 높습니다.')).toEqual({ title: '반응이 높습니다.' });
      expect(splitConclusion('  마침표 없는 결론  ')).toEqual({ title: '마침표 없는 결론' });
    });

    it('ROC-219 강조(**…**) 안의 문장 끝에서는 나누지 않는다(제목·설명에 짝 없는 별표가 갈라지지 않게)', () => {
      expect(splitConclusion('**표본 부족. 보류**입니다. 다음 문장입니다.')).toEqual({
        title: '**표본 부족. 보류**입니다.',
        description: '다음 문장입니다.',
      });
      expect(splitConclusion('**표본 부족. 보류**')).toEqual({ title: '**표본 부족. 보류**' });
      expect(splitConclusion('앞 문장입니다. **둘째. 강조** 끝.')).toEqual({
        title: '앞 문장입니다.',
        description: '**둘째. 강조** 끝.',
      });
    });

    it('ROC-219 짝이 맞지 않는 별표 뒤의 문장 끝에서는 지금처럼 나눈다', () => {
      expect(splitConclusion('열린 **별표입니다. 다음입니다.')).toEqual({
        title: '열린 **별표입니다.',
        description: '다음입니다.',
      });
    });

    it('세 문장 이상이 와도 첫 문장 뒤는 모두 설명으로 둔다(문장을 버리지 않는다)', () => {
      expect(splitConclusion('하나. 둘. 셋.')).toEqual({ title: '하나.', description: '둘. 셋.' });
    });
  });

  it('고객군 이름: 연령대×성별은 "20대 여성", 연령대는 "20대 전체", 성별은 "여성 전체"', () => {
    expect(segmentLabel('20대·여')).toBe('20대 여성');
    expect(segmentLabel('50대+·남')).toBe('50대+ 남성');
    expect(segmentLabel('20대')).toBe('20대 전체');
    expect(segmentLabel('여')).toBe('여성 전체');
  });

  describe('결론 옆 핵심 수치(Figma 507:4868)', () => {
    it('전환율·기존 카테고리 대비 배수·핵심 타깃 고객군(전환율이 가장 높은 후보)을 보인다', () => {
      // 목 지표의 keyTargetGroups는 서버처럼 전환율 높은 순(['20대·여', '20대'])이고 keyTargetGap.first가 20대 여성이다.
      expect(heroStats(METRICS)).toEqual([
        {
          key: 'conversion',
          label: '가상 구매 전환율',
          value: '33.2%',
          description: '조회자 214명 중 71명',
        },
        {
          key: 'category',
          label: '기존 비빔면 대비',
          value: '1.51배',
          description: '기존 평균 22.0%',
        },
        { key: 'target', label: '20대 여성', value: '54.2%', description: '조회자 48명' },
      ]);
    });

    it('값이 없는 수치는 빼고, 고객군에서 찾지 못한 타깃은 보이지 않는다', () => {
      const metrics: ProductMetrics = {
        ...METRICS,
        conversionRate: null,
        proposed: { keyTargetGroups: ['없는 고객군'] },
      };
      expect(heroStats(metrics)).toEqual([]);
    });
  });

  describe('대표 핵심 타깃 고르기(ROC-244: 서버가 정한 순서·1위를 그대로 쓴다)', () => {
    const base: ProductMetrics = {
      ...METRICS,
      segments: {
        ageGroup: [segment('20대', 102, 0.451), segment('30대', 80, 0.451)],
        gender: [],
        ageGroupGender: [segment('20대·여', 48, 0.542), segment('40대·남', 0, null)],
      },
    };
    const gap = (first: string, second: string) => ({
      first,
      second,
      diff: 0,
      code: 'close' as const,
    });
    const withTargets = (
      groups: string[],
      keyTargetGap?: ReturnType<typeof gap>,
    ): ProductMetrics => ({
      ...base,
      proposed: { keyTargetGroups: groups, ...(keyTargetGap && { keyTargetGap }) },
    });

    it('keyTargetGap.first가 있으면 그 고객군이고, 화면이 전환율을 비교해 다시 고르지 않는다', () => {
      // 서버는 전환율이 낮은 20대를 1위로 줬다(서버 순위는 서버 값 기준). 화면이 최대값을 다시 고르면 20대·여가 된다.
      expect(
        representativeKeyTarget(withTargets(['20대', '20대·여'], gap('20대', '20대·여')))?.group,
      ).toBe('20대');
    });

    it('반올림 전 값은 B가 크지만 보이는 값이 같아 서버가 A를 1위로 준 경우, A가 대표 핵심 타깃이고 막대도 A가 먼저다', () => {
      // 서버 rate는 소수 셋째 자리라 실제 응답에서는 이 둘이 같은 값(동률)이다. 동률 순서는 backend가 정한다(연령대 → 성별 → 교차).
      // 여기서 rate를 0.4506·0.4514로 다르게 둔 것은 "화면이 전환율을 다시 비교하지 않고 서버 순서·1위를 그대로 쓴다"를 고정하려는 것이다.
      // 옛 화면 계산(최대값 고르기·재정렬)이면 30대가 앞서 이 테스트가 실패한다.
      const metrics: ProductMetrics = {
        ...base,
        conversionRate: 0.332,
        segments: {
          ...base.segments,
          ageGroup: [segment('20대', 102, 0.4506), segment('30대', 80, 0.4514)],
        },
        proposed: { keyTargetGroups: ['20대', '30대'], keyTargetGap: gap('20대', '30대') },
      };
      expect(representativeKeyTarget(metrics)?.group).toBe('20대');
      expect(targetBars(metrics).map((bar) => bar.key)).toEqual(['20대', '30대', 'overall']);
    });

    it('keyTargetGap이 없으면(후보 1개·블록이 틀려 비움) keyTargetGroups의 첫 고객군이다', () => {
      expect(representativeKeyTarget(withTargets(['30대']))?.group).toBe('30대');
      expect(representativeKeyTarget(withTargets(['30대', '20대']))?.group).toBe('30대');
    });

    it('대표 고객군이 응답 고객군에 없거나 전환율이 없으면 다른 후보로 넘어가지 않고 없다', () => {
      expect(representativeKeyTarget(withTargets(['40대·남', '20대']))).toBeUndefined();
      expect(representativeKeyTarget(withTargets(['없는 고객군']))).toBeUndefined();
      expect(representativeKeyTarget({ ...base, proposed: {} })).toBeUndefined();
    });
  });

  describe('1. 가상 구매 전환율 비교 막대', () => {
    it('이 상품·다른 테스트 상품 평균·기존 카테고리 평균 순서다', () => {
      expect(compareBars(METRICS)).toEqual([
        { key: 'product', label: '이 상품', rate: 0.332 },
        { key: 'testProducts', label: '다른 테스트 상품 평균', rate: 0.239 },
        { key: 'baseline', label: '기존 비빔면 평균', rate: 0.22 },
      ]);
    });

    it('비교할 평균이 하나도 없으면 막대를 그리지 않는다', () => {
      expect(compareBars({ ...METRICS, proposed: {} })).toEqual([]);
    });
  });

  it('막대 끝은 60%, 넘는 값이 있으면 20%p 단위로 올린다', () => {
    expect(rateBarMax([0.332, 0.22])).toBe(0.6);
    expect(rateBarMax([0.71])).toBe(0.8);
  });

  describe('2. 고객군별 막대(ROC-214: 다른 테스트 상품·기존 평균 막대 없음)', () => {
    const metrics: ProductMetrics = {
      ...METRICS,
      conversionRate: 0.332,
      segments: {
        ageGroup: [segment('20대', 102, 0.451)],
        gender: [],
        ageGroupGender: [segment('20대·여', 48, 0.542), segment('20대·남', 54, 0.324)],
      },
      proposed: { keyTargetGroups: ['20대·여', '20대'] },
    };

    it('서버 후보 순서 그대로, 전체는 전환율 위치에 끼워 보인다', () => {
      expect(targetBars(metrics)).toEqual([
        { key: '20대·여', label: '20대 여성', rate: 0.542 },
        { key: '20대', label: '20대 전체', rate: 0.451 },
        { key: 'overall', label: '전체', rate: 0.332 },
      ]);
    });

    it('최대 4개까지 보인다', () => {
      const many: ProductMetrics = {
        ...metrics,
        segments: {
          ...metrics.segments,
          ageGroup: [segment('20대', 102, 0.451), segment('30대', 80, 0.4)],
          gender: [segment('여', 120, 0.41)],
        },
        proposed: { keyTargetGroups: ['20대·여', '20대', '여', '30대'] },
      };
      expect(targetBars(many).map((bar) => bar.label)).toEqual([
        '20대 여성',
        '20대 전체',
        '여성 전체',
        '30대 전체',
      ]);
    });

    it('후보끼리는 다시 정렬하지 않는다: 서버 순서가 전환율 순서와 달라도 서버 순서를 따른다(ROC-244)', () => {
      // 서버 순위는 보이는 값 기준이다. 응답 rate의 소수점 아래 차이로 화면이 순서를 바꾸지 않는다.
      const reordered: ProductMetrics = {
        ...metrics,
        proposed: { keyTargetGroups: ['20대', '20대·여'] },
      };
      expect(targetBars(reordered).map((bar) => bar.key)).toEqual(['20대', '20대·여', 'overall']);
    });

    it('전체는 전환율이 낮은 첫 후보 앞에 들어가고, 값이 같으면 후보 뒤에 온다', () => {
      const low: ProductMetrics = { ...metrics, conversionRate: 0.5 };
      expect(targetBars(low).map((bar) => bar.key)).toEqual(['20대·여', 'overall', '20대']);
      const tie: ProductMetrics = { ...metrics, conversionRate: 0.451 };
      expect(targetBars(tie).map((bar) => bar.key)).toEqual(['20대·여', '20대', 'overall']);
    });

    it('핵심 타깃이 없으면 막대를 그리지 않는다', () => {
      expect(targetBars({ ...metrics, proposed: {} })).toEqual([]);
    });
  });

  describe('3. 100g당 가격 카드', () => {
    const price = {
      diffRate: 0.083,
      medianPrice: 870,
      p25Price: 760,
      p75Price: 1010,
      unitPrice: 942,
      amountUnit: 'g' as const,
    };

    it('테스트 상품 단위 가격·카테고리 중앙값·카테고리 절반가량 범위를 보인다', () => {
      expect(priceCards(price, 4900)).toEqual([
        { key: 'unit', label: '테스트 상품 100g당', value: '942원', description: '4,900원' },
        {
          key: 'median',
          label: '카테고리 100g당 중앙값',
          value: '870원',
          description: '중앙값보다 8.3% 높음',
        },
        {
          key: 'range',
          label: '카테고리 절반가량',
          value: '760~1,010원',
          description: '100g당 가격 범위',
        },
      ]);
    });

    it('중앙값보다 낮거나 같으면 그대로 적는다', () => {
      const lower = priceCards({ ...price, diffRate: -0.05 }, 4900);
      expect(lower.map((card) => card.key)).toEqual(['unit', 'median', 'range']);
      expect(lower[1].description).toBe('중앙값보다 5.0% 낮음');
      expect(priceCards({ ...price, diffRate: 0 }, 4900)[1].description).toBe('중앙값과 같음');
    });

    it('단위가 없으면 "100g당"을 붙이지 않는다', () => {
      const cards = priceCards({ ...price, amountUnit: undefined }, 4900);
      expect(cards.map((card) => card.label)).toEqual([
        '테스트 상품 단위 가격',
        '카테고리 중앙값',
        '카테고리 절반가량',
      ]);
      expect(cards[2].description).toBe('가격 범위');
    });

    it('가격 위치가 없으면 카드가 없다', () => {
      expect(priceCards(undefined, 4900)).toEqual([]);
    });
  });

  it('5. 표본 미터: 연령대×성별 칸 중 조회자 30명 이상 칸 수', () => {
    const metrics: ProductMetrics = {
      ...METRICS,
      segments: {
        ...METRICS.segments,
        ageGroupGender: [
          segment('20대·여', 48, 0.5),
          segment('20대·남', 30, 0.3),
          segment('30대·남', 29, 0.2),
          segment('40대·여', 0, null),
        ],
      },
    };
    expect(sampleMeter(metrics)).toEqual({ passed: 2, total: 4 });
    expect(
      sampleMeter({ ...METRICS, segments: { ...METRICS.segments, ageGroupGender: [] } }),
    ).toBeUndefined();
  });

  describe('4. 주별 전환율 선 차트', () => {
    it('주마다 전환율과 주차 이름을, 첫 주·마지막 주만 95% 구간을 둔다', () => {
      const trend = weeklyTrend(METRICS);
      expect(trend?.baseline).toBe(0.22);
      expect(trend?.points.map((point) => [point.label, point.range, point.rate])).toEqual([
        ['1주차', '10/05~11', 0.323],
        ['2주차', '10/12~18', 0.279],
        ['3주차', '10/19~25', 0.229],
      ]);
      expect(trend?.points.map((point) => point.interval !== undefined)).toEqual([
        true,
        false,
        true,
      ]);
    });

    it('달이 바뀌는 주는 끝 날짜에 달을 붙인다', () => {
      const metrics: ProductMetrics = {
        ...METRICS,
        trend: [{ ...METRICS.trend[0], period: '2026-10-26' }],
      };
      expect(weeklyTrend(metrics)?.points[0].range).toBe('10/26~11/01');
    });

    it('전환율이 있는 주가 없으면 차트를 그리지 않는다', () => {
      expect(weeklyTrend({ ...METRICS, trend: [] })).toBeUndefined();
    });
  });
});
