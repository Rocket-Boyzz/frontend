/*
 * AI 인사이트 작업 응답 모양(ROC-61, 연동 ROC-62). 타입은 backend·ai 실제 구현과 공통 ADR-061(확정)을 따른다.
 * - 접수: POST /company/products/{productId}/insights → 202 { jobId, type: "insight", status, statusUrl, regenerableAt? } (ADR-013)
 * - 조회: GET /api/v1/ai-jobs/{jobId}를 2초 간격으로 부른다. 상태는 CREATED·RUNNING·COMPLETED·FAILED(WAITING 없음).
 * - 완료 result는 ai가 내는 { attempts, insight, checks, failedAttempts }다. 생성 시각·실행 ID·기록 ID·다시 만들 수 있는 시각은
 *   result 안이 아니라 작업 응답 최상위에 있다. 이전 모양(result 안의 traceId·generatedAt, evidence의 unit)이 와도 읽을 수 있게 선택 필드로 남겼다.
 *   검사를 모두 통과한 인사이트만 그린다(AIR-006, ADR-017).
 */

export type AiJobStatus = 'CREATED' | 'RUNNING' | 'COMPLETED' | 'FAILED';

/** 202 접수 응답 */
export interface AiJobAccepted {
  jobId: string;
  type: 'insight';
  status: AiJobStatus;
  statusUrl: string;
  /** 같은 날 완료 결과를 다시 쓴 응답(status가 COMPLETED)에만 있다. 새로 만들 수 있는 시각(다음 KST 자정, ISO UTC). */
  regenerableAt?: string;
}

/**
 * AI 오류 코드. 모르는 코드는 일반 실패로 그린다.
 * - 작업 조회의 실패(error): NO_DATA(표본 부족)와 INSIGHT_FAILED(그 외 전부) 두 가지다(backend ROC-213).
 *   INSIGHT_VALIDATION_FAILED·AI_UNAVAILABLE은 이전 코드라 와도 일반 실패로 처리한다.
 * - 접수 응답의 오류: NO_DATA(422)·AI_BUDGET_EXCEEDED(503) 등. 접수 오류 코드 전체는 api/insights.ts에 적었다.
 */
export type InsightErrorCode =
  | 'INSIGHT_FAILED'
  | 'NO_DATA'
  | 'AI_BUDGET_EXCEEDED'
  | 'INSIGHT_VALIDATION_FAILED'
  | 'AI_UNAVAILABLE'
  | (string & {});

/** 공통 오류 형식의 error(api-convention). details.traceId가 화면의 '실행 ID'다. */
export interface AiError {
  code: InsightErrorCode;
  message: string;
  requestId?: string;
  details?: { traceId?: string; attempts?: number };
}

/** (이전 모양) 근거 지표 값의 단위. count 개수, rate 0~1 비율, times 배수. */
export type InsightEvidenceUnit = 'count' | 'rate' | 'times';

/**
 * 근거 지표 한 줄. ai는 { metric, value }만 내고 단위는 지표 이름 끝에 있다: (%)·(원)·(배)·(%p), 없으면 개수.
 * 비율은 퍼센트 값이다(17.7 = 17.7%). 값 표기는 formatEvidence(insightFormat.ts)가 이 규칙으로 정한다.
 */
export interface InsightEvidence {
  metric: string;
  value: number;
  /**
   * (이전 모양) 값 단위. 지금 ai는 보내지 않는다(ADR-061). 오면 이름 끝 단위 대신 기존 표기를 쓴다.
   * 없거나 모르는 값이면 이름 끝 단위 규칙을 따른다.
   */
  unit?: InsightEvidenceUnit;
}

/**
 * 리포트 항목. Figma 119:2382 구성(한 줄 결론 + 7개 항목)을 따르고 이름은 ADR-030(제안)을 쓴다.
 * BE-API §11·FR-042와 다른 점: conclusion이 더 있고, next가 문자열이 아니라 목록이다.
 * 이 타입은 서버가 내려는 모양이다. 실제 응답은 항목이 빠지거나 타입이 다를 수 있어(ROC-219) 화면은
 * 이 타입의 필드를 직접 읽지 않고 readInsightContent(insightContent.ts)로 항목마다 읽는다.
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
  /**
   * 어느 항목에 차트를 그릴지(공통 ADR-061). 항목 문장·근거 지표와 같은 `insight` 안에 있다.
   * 없는 이전 저장 결과는 모든 차트를 그린다. 키가 빠졌거나 boolean이 아니면 그 키도 같게 본다(isChartAllowed).
   */
  charts?: InsightCharts;
}

export type InsightCheckResult = 'pass' | 'fail';

/** 출력 검사 결과. ai가 5개를 모두 내고, 모두 pass인 결과만 보인다(ADR-017). */
export interface InsightChecks {
  schema: InsightCheckResult;
  numbers: InsightCheckResult;
  bannedPhrases: InsightCheckResult;
  smallSample: InsightCheckResult;
  /** Figma 푸터의 "판정 일치" */
  judgement: InsightCheckResult;
}

/**
 * 어느 항목에 그래프를 그릴지(공통 ADR-061 확정). 차트 데이터가 아니라 그릴지 여부만이다.
 * 차트 종류·숫자는 화면이 대시보드 지표 응답으로 정한다(ROC-219).
 */
export interface InsightCharts {
  summary: boolean;
  target: boolean;
  improve: boolean;
  risk: boolean;
  limit: boolean;
}

/** 완료 result. ai가 내는 { attempts, insight, checks, failedAttempts } 모양이다. */
export interface InsightResult {
  /** 시도 횟수. 선택으로 읽는다. */
  attempts?: number;
  insight: Insight;
  checks: InsightChecks;
  failedAttempts?: { attempt: number; reasons: string[] }[];
  /** (이전 모양) 실행 ID. 지금은 작업 응답 최상위 traceId와 기록의 traceId에 있다. */
  traceId?: string;
  /** (이전 모양) 생성 시각 ISO UTC. 지금은 작업 응답 최상위 generatedAt과 기록의 generatedAt에 있다. */
  generatedAt?: string;
}

/** GET /api/v1/ai-jobs/{jobId} 응답 */
export interface InsightJob {
  jobId: string;
  type?: 'insight';
  status: AiJobStatus;
  /** 실행 ID. 생성 중에도 보인다(FR-041, ADR-019). 응답에 아직 없으면 줄을 그리지 않는다. */
  traceId?: string;
  createdAt?: string;
  result?: InsightResult;
  error?: AiError;
  /** 완료한 인사이트에만. backend가 완료를 처음 본 시각(ISO UTC). 기록의 generatedAt과 같다. */
  generatedAt?: string;
  /** 완료한 인사이트에만. 새로 만들 수 있는 시각(접수일 다음 KST 자정, ISO UTC). 새로 만들기 잠금은 이 값이 아니라 생성 기록 목록의 canCreateToday를 따른다(ROC-222). */
  regenerableAt?: string;
  /** 완료한 인사이트가 DB에 저장됐을 때만. 생성 기록 목록·상세의 id와 같다. */
  insightId?: string;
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
 * ===== 생성 기록(ROC-229 화면, ROC-230 backend 연동은 ROC-62) =====
 * 완료한 결과만 저장하고 실패한 생성은 저장하지 않는다(ROC-203).
 * - 목록: GET /api/v1/company/products/{productId}/insights?from=YYYY-MM-DD&to=YYYY-MM-DD → { from, to, items, canCreateToday, regenerableAt? } (같은 기간의 완료 리포트, 최신순)
 * - 상세: GET /api/v1/company/products/{productId}/insights/{insightId} → InsightResult(작업 조회 result와 같은 모양, 감싸지 않음)
 */

/** 생성 기록 한 줄 */
export interface InsightHistoryItem {
  /** 저장된 인사이트 id(uuid) */
  id: string;
  /** 생성 시각 ISO UTC */
  generatedAt: string;
  /** 실행 ID. 없을 수 있다. */
  traceId?: string;
}

/**
 * 생성 기록 목록 응답. 오늘 생성 가능 여부는 서버가 정한다. 새로 만들기 버튼은 canCreateToday만 따르고(ROC-222),
 * 브라우저 시각으로 오늘 만든 기록이 있는지 따지지 않는다.
 */
export interface InsightHistoryList {
  items: InsightHistoryItem[];
  /** 오늘(KST) 이 기간으로 만든 리포트가 없으면 true */
  canCreateToday: boolean;
  /** canCreateToday가 false일 때만. 새로 만들 수 있는 시각(다음 KST 자정, ISO UTC). 화면은 이 시각이 되면 목록을 다시 불러와 서버가 판단하게 한다. */
  regenerableAt?: string;
}
