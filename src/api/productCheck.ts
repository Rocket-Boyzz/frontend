/*
 * 문구 검사(금지어·실제 상표명) 결과. backend productCheck 응답 모양 그대로다
 * (contentcheck.ContentHit, productdraft.dto.ProductCheckResponse).
 * 판매자 최종 미리보기(SCR-020)와 운영자 검토(SCR-026)가 함께 쓴다.
 */

/**
 * 걸린 표현 하나.
 * field는 name·description 등 칸 이름이고, 키워드는 keywords[0]처럼 원소 위치가 붙는다.
 * start·end는 원문 문자열 기준 위치(UTF-16 인덱스, start 포함·end 제외)다.
 */
export interface ContentHit {
  text: string;
  field: string;
  start: number;
  end: number;
}

/** 최신 수정본 문구 검사. 걸린 표현이 없으면 pass, 하나라도 있으면 fail. */
export interface ProductCheck {
  result: 'pass' | 'fail';
  hits: ContentHit[];
  /** ISO 8601 UTC */
  checkedAt: string;
}
