import { describe, expect, it } from 'vitest';
import { AGE_GROUPS, crossGroup, GENDERS, isSmallTrendPoint, segmentOf } from './dashboardGroups';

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
