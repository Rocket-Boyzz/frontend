/*
 * 1차 아이디어 사전 분석(SCR-017·018)이 쓰는 서버 응답 모양.
 * 백엔드 API 명세서(초안) §6 1차 분석과 공통 AI 비동기 작업(ADR-013)의 응답을 그대로 옮겼다.
 * ROC-41은 목데이터로 그리고, 실제 호출(ROC-42)은 같은 타입을 그대로 받는다.
 */

/** AI 작업 상태(ADR-013). 대기(WAITING) 상태는 없다. */
export type AiJobStatus = 'CREATED' | 'RUNNING' | 'COMPLETED' | 'FAILED';

/** 1차 분석 오류 코드(백엔드 API 명세서 §6 초안). */
export const IDEA_ANALYSIS_ERROR_CODES = {
  /** 400 · 접수 응답. 한 줄 소개가 비었다. */
  oneLinerRequired: 'ONE_LINER_REQUIRED',
  /** 422 · 작업 FAILED. 가공식품 안에서 맞는 소분류·외부 분류 코드를 찾지 못했다. */
  categoryUnmapped: 'CATEGORY_UNMAPPED',
  /** 502 · 작업 FAILED. 모든 키워드의 트렌드 조회가 실패했다(일부만 실패하면 COMPLETED). */
  trendApiFailed: 'TREND_API_FAILED',
  /** 503 · 작업 FAILED. LLM 오류로 3번 모두 실패했다. details.traceId가 있다. */
  aiUnavailable: 'AI_UNAVAILABLE',
  /** 503 · 접수 응답. AI 월 예산 상한에 닿았다. */
  aiBudgetExceeded: 'AI_BUDGET_EXCEEDED',
} as const;

/** POST 1차 분석 202 응답. */
export interface AiJobAccepted {
  jobId: string;
  type: 'idea_analysis';
  status: 'CREATED';
  statusUrl: string;
}

/** 공통 오류 형식의 error(api-convention). 작업 조회 응답의 error, 접수 실패 응답의 error가 같은 모양이다. */
export interface AiJobError {
  code: string;
  message: string;
  requestId?: string;
  details?: { traceId?: string; [key: string]: unknown };
}

/** 분류 결과. id는 서비스 소분류(depth 3) id, path는 대분류부터 소분류까지 이름이다. */
export interface IdeaCategory {
  id: number;
  path: string[];
  naverCategoryCode: string;
}

/**
 * 같은 소분류 가격 참고(서버 계산). 대표값은 중앙값, 범위는 25%~75% 값이다(공통 ADR-035).
 * 표본이 모자라면 가격 세 값이 모두 null이다. price-stats 응답과 같은 필드다.
 */
export type IdeaPriceStats =
  | {
      status: 'ok';
      sampleCount: number;
      medianPrice: number;
      p25Price: number;
      p75Price: number;
      /** ISO 8601 UTC */
      computedAt: string;
    }
  | {
      status: 'insufficient';
      sampleCount: number;
      medianPrice: null;
      p25Price: null;
      p75Price: null;
      computedAt: string;
    };

/** 트렌드 조회 기간. 날짜는 YYYY-MM-DD(Asia/Seoul). */
export interface TrendPeriod {
  startDate: string;
  endDate: string;
  timeUnit: 'week';
}

/** 상대 클릭 지수(최댓값 100, ADR-017). 판매량·구매자 비율이 아니다. */
export interface TrendRatio {
  ratio: number;
}

export interface WeeklyTrendPoint extends TrendRatio {
  /** 그 주의 시작일 YYYY-MM-DD */
  period: string;
}

export interface GroupTrendPoint extends TrendRatio {
  /** 성별은 "여"·"남", 연령은 외부 지표 구간 이름(예: "20대")을 그대로 받는다. */
  group: string;
}

interface KeywordTrendBase {
  keyword: string;
  period: TrendPeriod;
  source: string;
}

/** 키워드별 트렌드. 키워드마다 따로 보이고 합친 점수를 만들지 않는다(AIR-014). */
export type KeywordTrend =
  | (KeywordTrendBase & {
      status: 'ok';
      weekly: WeeklyTrendPoint[];
      gender: GroupTrendPoint[];
      age: GroupTrendPoint[];
    })
  | (KeywordTrendBase & { status: 'no_data' })
  | (KeywordTrendBase & { status: 'failed'; errorCode: string });

/** 작업 조회 COMPLETED의 result. */
export interface IdeaAnalysisResult {
  oneLiner: string;
  /** 실행 ID(LangSmith·Langfuse). 화면의 '실행 ID'다. */
  traceId: string;
  category: IdeaCategory;
  keywords: string[];
  priceStats: IdeaPriceStats;
  trends: KeywordTrend[];
}

/** GET /api/v1/ai-jobs/{jobId} 응답(1차 분석). */
export interface IdeaAnalysisJob {
  jobId: string;
  type: 'idea_analysis';
  status: AiJobStatus;
  /**
   * 실행 중에도 보이는 실행 ID(Figma 분석 중 171:3105). 명세 초안의 작업 조회 응답에 이 필드가 있는지 확인이 필요해 선택값으로 둔다.
   */
  traceId?: string;
  result?: IdeaAnalysisResult;
  error?: AiJobError;
}

/** 1차 분석에서 확인하는 것(Figma Agent Row 29:153). 표시용 묶음이며 API에는 단계별 상태가 없다. */
export type AnalysisAgentKey = 'category' | 'price' | 'trend';

/** Figma Agent Row status. */
export type AnalysisAgentStatus = 'waiting' | 'running' | 'done' | 'error' | 'skipped';

export type AnalysisAgentStatuses = Record<AnalysisAgentKey, AnalysisAgentStatus>;
