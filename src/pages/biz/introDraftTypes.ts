import type { AiJobError, AiJobStatus } from './ideaAnalysisTypes';

/*
 * 2차 설명 초안(SCR-019 "✧ 설명 초안 만들기")이 쓰는 서버 응답 모양.
 * 출처: backend origin/develop IntroDraftController·AiJobController 구현, ai 저장소 ADR 2026-11-05 상품 설명 초안 생성(ROC-89).
 * Confluence 백엔드 API 명세서 §6의 companyDescription은 낡았다.
 */

/** POST /intro-drafts 본문. 공백뿐인 문자열은 서버가 누락으로 본다. */
export interface IntroDraftRequest {
  name: string;
  /** 소분류(depth 3) id. JSON 정수. */
  categoryId: number;
  /** 테스트 가격(원, JSON 정수). 100원 이상. */
  price: number;
  unitLabel: string;
  keyFeatures: string;
  /** 기업이 쓴 설명. 선택이고 서버 AI는 쓰지 않는다. */
  description?: string;
  /** 최대 10개. */
  keywords?: string[];
  /** 0 초과, 소수 둘째 자리, 99999999.99 이하. */
  totalAmount?: number;
}

/** 202 접수 응답. status가 이미 FAILED일 수 있다. */
export interface IntroDraftAccepted {
  jobId: string;
  type: 'intro_draft';
  status: AiJobStatus;
  statusUrl: string;
}

/** 초안 문구 검사에서 걸린 표현. type은 서버가 정한 분류(brand·profanity·political·demeaning·unrelated)다. */
export interface IntroDraftHit {
  type: string;
  text: string;
}

export interface IntroDraftProductCheck {
  result: 'pass' | 'fail';
  hits: IntroDraftHit[];
}

/** 완료한 작업의 result. 초안은 서버에 저장하지 않는다(ADR-007). */
export interface IntroDraftJobResult {
  attempts?: number;
  description: string;
  productCheck: IntroDraftProductCheck;
  /** 기업이 입력하지 않았는데 초안에 들어간 숫자. 비어 있지 않으면 기업이 확인해야 한다(AC-05). */
  unknownNumbers: string[];
}

/** 화면이 쓰는 결과. 실행 ID(traceId)는 result가 아니라 작업 응답 최상위에 있어 화면에서 붙인다. */
export interface IntroDraftResult extends IntroDraftJobResult {
  traceId?: string;
}

/** GET /ai-jobs/{jobId} 응답(type: intro_draft). 값이 없는 키는 빠진다. */
export interface IntroDraftJob {
  jobId: string;
  type: 'intro_draft';
  status: AiJobStatus;
  traceId?: string;
  createdAt?: string;
  result?: IntroDraftJobResult;
  error?: AiJobError;
}
