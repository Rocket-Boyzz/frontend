/**
 * 소비자 프로필(연령대·성별) 값. 추가 정보 입력(SCR-004)·내 정보 수정·홈 신상품 제목 등에서 같은 목록을 쓴다.
 * NFR-007·ADR-018: 소비자에게서 받는 개인 정보는 연령대와 성별뿐이다.
 */

/**
 * 연령대 5구간(사용자 결정, Figma Guide D20). 화면 표시값과 API로 보내는 값이 같은 문자열이다(공통 ADR-006).
 * Confluence FR-001과 백엔드는 아직 6구간이라, 문서가 고쳐질 때까지 서버 값과 다를 수 있다(ROC-28 보고 참고).
 */
export const AGE_GROUPS = ['10대', '20대', '30대', '40대', '50대+'] as const;
export type AgeGroup = (typeof AGE_GROUPS)[number];

/** 성별. API로 보내는 값이다. 화면에는 GENDER_LABEL(Figma 표기)로 보여 준다. */
export const GENDERS = ['여', '남'] as const;
export type Gender = (typeof GENDERS)[number];

/** 성별 화면 표기(Figma SCR-004 Select Tile). */
export const GENDER_LABEL: Record<Gender, string> = { 여: '여성', 남: '남성' };

export interface ConsumerProfile {
  ageGroup: AgeGroup;
  gender: Gender;
}

/** 소셜 제공자·서버에서 받은 값처럼 바깥에서 온 값이 연령대 목록에 있는지 확인한다. */
export function isAgeGroup(value: unknown): value is AgeGroup {
  return typeof value === 'string' && (AGE_GROUPS as readonly string[]).includes(value);
}

/** 바깥에서 온 값이 성별 값(여·남)인지 확인한다. 화면 표기(여성·남성)는 값이 아니다. */
export function isGender(value: unknown): value is Gender {
  return typeof value === 'string' && (GENDERS as readonly string[]).includes(value);
}

/** "30대·여성"처럼 연령대와 성별 표기를 이어 쓴다(내 정보 수정 저장 완료 안내 199:2188). */
export function profileSummaryLabel({ ageGroup, gender }: ConsumerProfile): string {
  return `${ageGroup}·${GENDER_LABEL[gender]}`;
}
