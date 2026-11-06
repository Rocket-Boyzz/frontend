/*
 * AI 인사이트 작업 응답 모양(ROC-61). 연동(ROC-62)은 하지 않고 목으로 상태만 흉내 내지만, 타입은 응답 형식을 따른다.
 * - 접수: POST(인사이트 요청) → 202 { jobId, type: "insight", status, statusUrl } (ADR-013)
 * - 조회: GET /api/v1/ai-jobs/{jobId}를 2초 간격으로 부른다. 상태는 CREATED·RUNNING·COMPLETED·FAILED(WAITING 없음).
 * - 완료 result는 BE-API §11 초안 + ADR-030(제안) 항목 이름. 명세에 없는 새 필드는 공통 ADR-037(제안, 2026-11-03)로 제안 중이다.
 *   검사를 모두 통과한 인사이트만 그린다(AIR-006).
 */

export type AiJobStatus = 'CREATED' | 'RUNNING' | 'COMPLETED' | 'FAILED';

/** 202 접수 응답 */
export interface AiJobAccepted {
  jobId: string;
  type: 'insight';
  status: AiJobStatus;
  statusUrl: string;
}

/**
 * AI 오류 코드. 명세서가 제안한 이름이고, 모르는 코드는 일반 실패로 그린다.
 * NO_DATA(422)·AI_BUDGET_EXCEEDED(503)는 접수 응답에서 바로 오고, 나머지는 작업 조회 응답의 error로 온다.
 */
export type InsightErrorCode =
  'INSIGHT_VALIDATION_FAILED' | 'AI_UNAVAILABLE' | 'AI_BUDGET_EXCEEDED' | 'NO_DATA' | (string & {});

/** 공통 오류 형식의 error(api-convention). details.traceId가 화면의 '실행 ID'다. */
export interface AiError {
  code: InsightErrorCode;
  message: string;
  requestId?: string;
  details?: { traceId?: string; attempts?: number };
}

/** 근거 지표 값의 단위. count 개수, rate 0~1 비율, times 배수. */
export type InsightEvidenceUnit = 'count' | 'rate' | 'times';

/** 근거 지표 한 줄. 화면 표기는 unit으로 정한다(insightFormat). */
export interface InsightEvidence {
  metric: string;
  value: number;
  /**
   * 값 단위. 명세 미반영·제안 중(ADR-037 제안, 2026-11-03). §11은 value 숫자만 있다.
   * 없거나 모르는 값이면 화면은 숫자를 그대로 보이고 단위를 추측하지 않는다.
   */
  unit?: InsightEvidenceUnit;
}

/**
 * 리포트 항목. Figma 119:2382 구성(한 줄 결론 + 7개 항목)을 따르고 이름은 ADR-030(제안)을 쓴다.
 * BE-API §11·FR-042와 다른 점: conclusion이 더 있고, next가 문자열이 아니라 목록이다.
 */
export interface Insight {
  /** 한 줄 결론. 명세 미반영·제안 중(ADR-037 제안, 출처 ADR-030). §11에 없다. */
  conclusion: string;
  /** 1. 관심도·가상 구매 반응 요약 */
  summary: string;
  /** 2. 근거 지표 */
  evidence: InsightEvidence[];
  /** 3. 핵심 타깃 */
  target: string;
  /** 4. 가격 개선 방향 */
  improve: string;
  /** 5. 표본 한계 */
  limit: string;
  /** 6. 위험 요인 */
  risk: string;
  /** 7. 추가 검증 사항. 목록 모양은 명세 미반영·제안 중(ADR-037 제안, 출처 ADR-030). §11은 문자열이다. */
  next: string[];
}

export type InsightCheckResult = 'pass' | 'fail';

/** 출력 검사 결과(§11). 앞의 4개가 명세의 필수 검사다. */
export interface InsightChecks {
  schema: InsightCheckResult;
  numbers: InsightCheckResult;
  bannedPhrases: InsightCheckResult;
  smallSample: InsightCheckResult;
  /** Figma 푸터의 "판정 일치". 명세 미반영·제안 중(ADR-037 제안)이라 선택이다. */
  judgement?: InsightCheckResult;
}

/** 완료 result(BE-API §11 초안) */
export interface InsightResult {
  traceId: string;
  attempts: number;
  insight: Insight;
  checks: InsightChecks;
  failedAttempts?: { attempt: number; reasons: string[] }[];
  /** 생성 시각 ISO UTC. Figma 푸터 "2026-10-26 09:12 생성"에 쓴다. 명세 미반영·제안 중(ADR-037 제안)이라 선택이다. */
  generatedAt?: string;
}

/** GET /api/v1/ai-jobs/{jobId} 응답 */
export interface InsightJob {
  jobId: string;
  type?: 'insight';
  status: AiJobStatus;
  /** 실행 ID. 생성 중에도 보인다(FR-041, ADR-019). 응답에 아직 없으면 줄을 그리지 않는다. */
  traceId?: string;
  result?: InsightResult;
  error?: AiError;
}

/**
 * 리포트 칸에 그릴 상태. 요청 전이면 idle, 접수 응답(202)을 기다리는 동안 submitting,
 * 접수가 바로 거절되면(NO_DATA·AI_BUDGET_EXCEEDED 등) rejected, 접수된 뒤에는 작업 조회 응답(job)을 그대로 둔다.
 */
export type InsightPanelState =
  | { kind: 'idle' }
  | { kind: 'submitting' }
  | { kind: 'job'; job: InsightJob }
  | { kind: 'rejected'; error: AiError }
  /**
   * 생성 기록·고른 기록의 결과를 불러오는 중(ROC-229).
   * failure: 새로 만들기가 실패한 뒤 다른 기록을 고르는 동안에도 실패 안내를 유지한다(ROC-63).
   */
  | { kind: 'loading'; failure?: InsightGenerationFailure }
  /** 생성 기록 목록을 불러오지 못함(ROC-229). Figma에 프레임이 없다. */
  | { kind: 'historyError'; error: AiError }
  /** 목록은 있는데 고른 기록의 결과를 불러오지 못함(ROC-229). 기록 고르기는 남긴다. Figma에 프레임이 없다. */
  | { kind: 'detailError'; error: AiError; failure?: InsightGenerationFailure }
  /**
   * 지난 리포트(생성 기록에서 고른 완료 작업)를 보이는 중 새로 만들기가 실패했거나 접수가 거절됨(ROC-63).
   * 지난 리포트·기록 고르기·버튼은 그대로 두고 실패 안내는 리포트 머리 아래에만 띄운다. Figma에 프레임이 없다.
   */
  | {
      kind: 'reportWithFailure';
      job: InsightJob;
      failure: InsightGenerationFailure;
    };

/** 새로 만들기가 실패했거나 접수가 거절된 상태(작업 상태 그대로). 생성 기록이 있을 때 지난 리포트 위에 안내로 남긴다(ROC-63). */
export type InsightGenerationFailure =
  { kind: 'job'; job: InsightJob } | { kind: 'rejected'; error: AiError };

/*
 * ===== 생성 기록(ROC-229) =====
 * 명세 미반영·제안 중, backend 작업 등록 후 확정. 경로·필드 이름은 화면이 쓰려는 모양을 적은 제안이다.
 * 2026-11-05 회의: 검사를 통과해 완료된 결과만 저장하고(ROC-203), 실패한 생성은 저장하지 않는다.
 * - 목록: GET /api/v1/company/products/{productId}/insights?from=YYYY-MM-DD&to=YYYY-MM-DD → { items: InsightHistoryItem[] } (최신순)
 * - 상세: GET /api/v1/company/products/{productId}/insights/{insightId} → InsightResult(작업 조회 result와 같은 모양)
 */

/** 생성 기록 한 줄. 명세 미반영·제안 중, backend 작업 등록 후 확정. */
export interface InsightHistoryItem {
  /** 저장된 인사이트 id(uuid) */
  id: string;
  /** 생성 시각 ISO UTC */
  generatedAt: string;
  /** 실행 ID */
  traceId: string;
}
