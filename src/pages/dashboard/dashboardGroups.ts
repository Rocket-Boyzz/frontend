import type { SegmentMetric, TrendPoint } from './dashboardTypes';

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
 * 추이 칸 소표본 여부(Figma "빈 원 = 조회자 30명 미만"). 응답에 smallSample이 있으면 그 값을 쓰고,
 * 없을 때만 화면 상수(30명 미만)로 판단한다.
 * TODO: trend[].smallSample 서버 판정 필드 요청(지표 문서 8절). 받으면 화면 판단을 지운다.
 */
export function isSmallTrendPoint(
  point: Pick<TrendPoint, 'uniqueViewers'> & Partial<Pick<TrendPoint, 'smallSample'>>,
): boolean {
  return point.smallSample ?? point.uniqueViewers < SMALL_SAMPLE_MIN_VIEWERS;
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
