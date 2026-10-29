/**
 * 폼 제출 값을 FormData에서 꺼낸다. 입력칸 name은 API 명세 필드 이름과 같게 둔다.
 * 비밀번호·사업자등록번호 원문은 이 값으로만 넘기고 콘솔·로그에 남기지 않는다(ADR-019).
 */
export function readFormValues<K extends string>(
  form: HTMLFormElement,
  names: readonly K[],
): Record<K, string> {
  const data = new FormData(form);
  const values = {} as Record<K, string>;
  for (const name of names) {
    const value = data.get(name);
    values[name] = typeof value === 'string' ? value : '';
  }
  return values;
}

/** 서버 오류 응답의 필드별 오류(details.fields)를 화면에 넘기는 형태. 문구는 서버 message를 그대로 쓴다. */
export type FieldErrors<K extends string> = Partial<Record<K, string>>;
