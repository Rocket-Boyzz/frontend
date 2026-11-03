import { describe, expect, it } from 'vitest';
import {
  MOCK_COMPANY_PRODUCTS,
  MOCK_DASHBOARD_PERIODS,
  MOCK_HELD_PRODUCT,
  MOCK_NO_DATA_PRODUCT,
  mockProductMetrics,
} from './dashboardMocks';

const [FIRST, SECOND] = MOCK_COMPANY_PRODUCTS;
const [ALL, , LAST_WEEK] = MOCK_DASHBOARD_PERIODS;

describe('ROC-57 목 표본 충분도·수집 기준', () => {
  it('표본 충분도는 30명 미만 판정 보류, 30~99명 예비, 100명 이상 판정 가능 3단계다(ADR-029 제안)', () => {
    const sampleOf = (id: string) => mockProductMetrics(id, ALL, 'week')!.proposed?.sample;
    expect(sampleOf(FIRST.id)).toMatchObject({
      judgement: { tone: 'positive', label: '판정 가능' },
      label: '표본 판정 가능 (100명 이상)',
    });
    expect(sampleOf(SECOND.id)?.judgement).toEqual({ tone: 'caution', label: '예비' });
    expect(sampleOf(MOCK_HELD_PRODUCT.id)).toMatchObject({
      judgement: { tone: 'negative', label: '판정 보류' },
      label: '표본 보류 (30명 미만)',
    });
  });

  it('수집 기준은 명세 문구이고, 30명 미만이면 core.smallSample이 true다', () => {
    const held = mockProductMetrics(MOCK_HELD_PRODUCT.id, ALL, 'week')!;
    expect(held.collection.basis).toBe('로그인한 소비자의 상세 조회·가상 구매');
    expect(held.core).toMatchObject({ uniqueViewers: 23, uniqueBuyers: 5, smallSample: true });
  });

  it('수집 데이터가 없는 상품은 core가 모두 0이고 추이·고객군이 비었다', () => {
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
    expect(empty.segments.ageGroup).toEqual([]);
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
    expect(proposed?.keyTargetGroups).toEqual(['20대', '20대·여']);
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
