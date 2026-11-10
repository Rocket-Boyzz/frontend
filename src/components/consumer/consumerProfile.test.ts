import { describe, expect, it } from 'vitest';
import {
  AGE_GROUPS,
  GENDER_LABEL,
  GENDERS,
  isAgeGroup,
  isGender,
  profileSummaryLabel,
} from './consumerProfile';

describe('consumerProfile (ROC-28 연령대·성별 값)', () => {
  it('ROC-28 — 연령대는 5구간이고 화면 표시값과 보낼 값이 같다(Figma Guide D20)', () => {
    expect(AGE_GROUPS).toEqual(['10대', '20대', '30대', '40대', '50대+']);
  });

  it('ROC-28 — 성별 보낼 값은 여·남이고 화면에는 여성·남성으로 보인다', () => {
    expect(GENDERS).toEqual(['여', '남']);
    expect(GENDERS.map((gender) => GENDER_LABEL[gender])).toEqual(['여성', '남성']);
  });

  it('ROC-28 — 바깥에서 받은 값(제공자·서버)이 목록에 있는지 확인한다', () => {
    expect(isAgeGroup('50대+')).toBe(true);
    expect(isAgeGroup('60대 이상')).toBe(false);
    expect(isAgeGroup(null)).toBe(false);
    expect(isGender('여')).toBe(true);
    expect(isGender('여성')).toBe(false);
  });

  it('ROC-28 — 저장 완료 안내에 쓰는 요약은 "연령대·성별" 모양이다', () => {
    expect(profileSummaryLabel({ ageGroup: '30대', gender: '여' })).toBe('30대·여성');
  });
});
