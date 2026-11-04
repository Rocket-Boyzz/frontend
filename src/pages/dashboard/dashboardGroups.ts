import type { ProductMetrics, SegmentMetric, TrendPoint } from './dashboardTypes';

/*
 * 고객군 순서·칸 수(지표 정의 4절, ADR-027). 연령대 5구간, 성별 2, 연령대×성별 10칸.
 * 응답의 group 문자열과 같고, 화면 이름은 Figma 표기(성별은 "여성"·"남성")를 쓴다.
 */
export const AGE_GROUPS = ['10대', '20대', '30대', '40대', '50대+'] as const;
export const GENDERS = ['여', '남'] as const;
export type AgeGroup = (typeof AGE_GROUPS)[number];
export type Gender = (typeof GENDERS)[number];

export const GENDER_LABEL: Record<Gender, string> = { 여: '여성', 남: '남성' };

/** 연령대×성별 group 문자열 "30대·여" */
export function crossGroup(age: AgeGroup, gender: Gender): string {
  return `${age}·${gender}`;
}

/** 고유 조회자가 이보다 적으면 소표본(30명은 소표본 아님, BR-009·지표 정의 5.1) */
export const SMALL_SAMPLE_MIN_VIEWERS = 30;

/**
 * 고유 조회자가 이만큼 모이면 표본 충분도가 "판정 가능"이다(ADR-029 제안, 30~99명은 "표본 적음").
 * 판정은 서버 응답(proposed.sample)을 쓰고, 화면은 안내 문구에만 이 값을 쓴다.
 */
export const SAMPLE_DECISION_MIN_VIEWERS = 100;

/** 소표본 판단에 쓰는 값. 추이 칸·상품 전체(core)가 같은 모양이다. */
type SampleCount = Pick<TrendPoint, 'uniqueViewers'> & Partial<Pick<TrendPoint, 'smallSample'>>;

/**
 * 소표본 여부. 응답에 smallSample이 있으면 그 값을 쓰고, 없을 때만 화면 상수(30명 미만)로 판단한다.
 * 상품 전체(core.smallSample, ROC-57)와 추이 칸(trend[].smallSample, ROC-55)에 같이 쓴다.
 */
export function isSmallSample(sample: SampleCount): boolean {
  return sample.smallSample ?? sample.uniqueViewers < SMALL_SAMPLE_MIN_VIEWERS;
}

/**
 * 추이 칸 소표본 여부(Figma "빈 원 = 조회자 30명 미만"). 서버가 칸마다 trend[].smallSample을 보내므로 그 값을 쓰고,
 * 없을 때만 화면 상수로 판단한다(isSmallSample).
 */
export function isSmallTrendPoint(point: SampleCount): boolean {
  return isSmallSample(point);
}

/**
 * 수집된 반응이 있는지. 진열 전이거나 아직 아무도 상세를 열지 않았으면 응답 core가 모두 0이다(ROC-57, BE-API §10).
 */
export function hasCollectedData(core: ProductMetrics['core']): boolean {
  return core.views + core.purchases + core.uniqueViewers + core.uniqueBuyers > 0;
}

/** 순서를 고정해 고객군을 찾는다. 응답에 없으면 조회자 0명 칸으로 채운다. */
export function segmentOf(items: readonly SegmentMetric[], group: string): SegmentMetric {
  return (
    items.find((item) => item.group === group) ?? {
      group,
      uniqueViewers: 0,
      uniqueBuyers: 0,
      rate: null,
      smallSample: true,
    }
  );
}
