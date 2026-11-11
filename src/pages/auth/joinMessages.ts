/** 추가 정보 입력 가입 연동 문구. Figma에 없는 상태라 소셜 로그인 문구 말투에 맞춰 정했다(ROC-29). */
export const JOIN_MESSAGES = {
  /** 가입용 토큰(10분)이 없거나 만료·거절됨(401). 서버 문구는 일반 인증 문구라 쓰지 않는다. */
  signupExpired: '가입 시간이 지났어요. 소셜 로그인부터 다시 시도해 주세요.',
} as const;

/**
 * 가입 완료 버튼이 막혀 있는 이유(화면 읽기 프로그램용). 버튼은 포커스를 남기려고 aria-disabled로 막으므로,
 * 무엇이 비었는지를 버튼의 설명(aria-describedby)으로 이어 준다. 보이는 문구는 Figma 그대로 두고 따로 늘리지 않는다.
 * 비어 있는 항목이 없으면 null.
 */
export function joinMissingFieldsText(missing: readonly string[]): string | null {
  if (missing.length === 0) return null;
  return `가입을 끝내려면 모두 입력해야 해요. 아직 입력하지 않은 항목: ${missing.join(', ')}`;
}
