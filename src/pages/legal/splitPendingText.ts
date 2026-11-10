export interface PendingTextPart {
  text: string;
  /** 팀이 아직 채우지 않은 "[확인 필요]" 표시면 true. */
  isPending: boolean;
}

/** "[확인 필요]" 또는 "[확인 필요: 설명]". 설명 안에 대괄호는 없다. */
const PENDING_PATTERN = /(\[확인 필요[^\]]*\])/;

/**
 * 문서 문구를 "[확인 필요…]" 표시와 나머지 글로 나눈다. 이어 붙이면 원래 문구와 같다.
 * 문구 안에 표시를 그대로 적어 두므로 팀이 채울 때 데이터 파일의 글자만 고치면 된다.
 */
export function splitPendingText(text: string): PendingTextPart[] {
  return text
    .split(PENDING_PATTERN)
    .filter((part) => part !== '')
    .map((part) => ({ text: part, isPending: PENDING_PATTERN.test(part) }));
}
