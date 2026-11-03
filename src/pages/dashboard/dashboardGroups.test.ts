import { describe, expect, it } from 'vitest';
import {
  AGE_GROUPS,
  crossGroup,
  GENDERS,
  hasCollectedData,
  isSmallSample,
  isSmallTrendPoint,
  segmentOf,
} from './dashboardGroups';

describe('ROC-55 고객군 순서·소표본 기준(지표 정의 4·5절)', () => {
  it('연령대 5구간·성별 2·연령대×성별 "30대·여" 형식이다', () => {
    expect(AGE_GROUPS).toEqual(['10대', '20대', '30대', '40대', '50대+']);
    expect(GENDERS).toEqual(['여', '남']);
    expect(crossGroup('30대', '여')).toBe('30대·여');
  });

  it('고유 조회자 30명 미만이 소표본이다(30명은 아니다)', () => {
    expect(isSmallTrendPoint({ uniqueViewers: 29 })).toBe(true);
    expect(isSmallTrendPoint({ uniqueViewers: 30 })).toBe(false);
  });

  it('추이 칸에 서버 판정(smallSample)이 있으면 그 값을 쓴다', () => {
    expect(isSmallTrendPoint({ uniqueViewers: 10, smallSample: false })).toBe(false);
    expect(isSmallTrendPoint({ uniqueViewers: 80, smallSample: true })).toBe(true);
  });

  it('ROC-57: 상품 전체 표본도 응답 core.smallSample을 먼저 쓰고, 없으면 30명 미만으로 판단한다', () => {
    expect(isSmallSample({ uniqueViewers: 23 })).toBe(true);
    expect(isSmallSample({ uniqueViewers: 30 })).toBe(false);
    expect(isSmallSample({ uniqueViewers: 214, smallSample: true })).toBe(true);
  });

  it('ROC-57: core가 모두 0이면 수집된 반응이 없다', () => {
    const empty = { views: 0, purchases: 0, uniqueViewers: 0, uniqueBuyers: 0 };
    expect(hasCollectedData(empty)).toBe(false);
    expect(hasCollectedData({ ...empty, views: 1 })).toBe(true);
  });

  it('응답에 없는 고객군은 조회자 0명·전환율 없음·소표본 칸으로 채운다', () => {
    expect(segmentOf([], '50대+')).toEqual({
      group: '50대+',
      uniqueViewers: 0,
      uniqueBuyers: 0,
      rate: null,
      smallSample: true,
    });
  });
});
