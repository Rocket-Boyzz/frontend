import type { PriceStatsResponse } from './productCreateTypes';

/*
 * 1차 아이디어 사전 분석(SCR-017·018)이 쓰는 서버 응답 모양.
 * 출처(이 순서로 신뢰): ai 저장소 develop(app/graphs/idea_analysis.py·trend.py, app/trends/facts.py),
 * backend ADR 2026-11-04-idea-analysis(GET /api/v1/ai-jobs/{jobId}, ROC-195). Confluence 백엔드 API 명세서 §6의
 * trends[]·TREND_API_FAILED·avgPrice는 ROC-195 이전 내용이라 따르지 않는다.
 * ROC-197은 목데이터로 그리고, 실제 호출(ROC-42, src/api/ideaAnalyses.ts)은 같은 타입을 그대로 받는다.
 * 실제 DTO(backend AiJobResponse·IdeaAnalysisAcceptedResponse)와의 대조는 ROC-42에서 했고 src/api/ideaAnalyses.test.ts가 확인한다.
 */

/** AI 작업 상태(ADR-013). 백엔드는 AI의 WAITING을 RUNNING으로 보여 주므로 브라우저에는 대기 상태가 없다. */
export type AiJobStatus = 'CREATED' | 'RUNNING' | 'COMPLETED' | 'FAILED';

/** 1차 분석 오류 코드. 작업 FAILED의 error.code와 접수 응답의 오류를 함께 담는다. */
export const IDEA_ANALYSIS_ERROR_CODES = {
  /** 400 · 접수 응답. 한 줄 소개가 비었다. */
  oneLinerRequired: 'ONE_LINER_REQUIRED',
  /** 400 · 접수 응답. 한 줄 소개가 200자를 넘었다(details.fields의 oneLiner). */
  invalidInput: 'INVALID_INPUT',
  /** 404 · 작업 조회. 작업이 없거나 보관 기간이 지났다(서버 재시작 포함). */
  jobNotFound: 'JOB_NOT_FOUND',
  /** 403 · 작업 조회. 다른 기업이 만든 작업이다. */
  forbiddenCompany: 'FORBIDDEN_COMPANY',
  /** 작업 FAILED. 가공식품 안에서 맞는 소분류·외부 분류 코드를 찾지 못했다. */
  categoryUnmapped: 'CATEGORY_UNMAPPED',
  /** 작업 FAILED. LLM 호출 설정·오류로 분류나 요소 분해를 끝내지 못했다. details.traceId가 있을 수 있다. */
  aiUnavailable: 'AI_UNAVAILABLE',
  /** 503 · 접수 응답. AI 월 예산 상한에 닿았다. */
  aiBudgetExceeded: 'AI_BUDGET_EXCEEDED',
  /** 작업 FAILED. 네이버 조회 결과를 AI가 받기로 한 시간(기본 30분) 안에 받지 못했다. */
  waitExpired: 'WAIT_EXPIRED',
  /** 작업 FAILED. 서버 내부 오류. */
  internalError: 'INTERNAL_ERROR',
} as const;

/** POST 1차 분석 202 응답. status는 AI가 접수 직후 준 상태라 보통 CREATED이고, 접수부터 FAILED일 수도 있다. */
export interface AiJobAccepted {
  jobId: string;
  type: 'idea_analysis';
  status: AiJobStatus;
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
  /** 분류 신뢰도(0~1). 화면에는 보이지 않는다(Figma 새 시안에 없음). */
  confidence: number;
  /** 신뢰도가 낮아 기업이 확인해야 하는 분류. 화면에는 보이지 않는다(Figma 새 시안에 없음). */
  needsConfirmation: boolean;
}

/** 요소 종류. unknown은 요소 분해가 실패해 소개의 낱말로 대신한 경우다(elementSource: fallback). */
export type IdeaElementType = 'product' | 'ingredient' | 'form' | 'unknown';

/** 한 줄 소개를 나눈 요소. 합성어 후보는 재료·형태 요소마다 상품 종류별로 있다. */
export interface IdeaElement {
  term: string;
  type: IdeaElementType;
  fromWord: string;
  alternatives: string[];
  compoundCandidates: Array<{ product: string; terms: string[] }>;
}

/** 요소 분해 방식. fallback이면 LLM 분해가 실패해 소개의 낱말로 대신했다. */
export type IdeaElementSource = 'llm' | 'fallback';

/** 카드 상태. 조회 실패·값 없음은 수치를 만들지 않는다(AIR-013). */
export type TrendCardStatus = 'ok' | 'no_data' | 'failed';

/** 최근 4주 변화 방향. 앞·뒤 4주에 값이 3주 미만이면 undetermined다. */
export type TrendDirection = 'up' | 'down' | 'flat' | 'undetermined';

/** 주별 상대 클릭 지수(같은 요청 최댓값 100, ADR-017). 값이 없는 주는 ratio가 null이고 0으로 그리지 않는다. */
export interface TrendWeeklyPoint {
  /** 그 주의 시작일 YYYY-MM-DD */
  period: string;
  ratio: number | null;
}

/** 구간별 비중(%). 네이버 연령 구간(10대~60대 이상)은 서비스 연령대와 다른 외부 지표다(ADR-027). 값이 온 구간만 있다. */
export type TrendShare = Record<string, number>;

interface TrendFactsBase {
  weeksWithData: number;
  average: number;
  direction: TrendDirection;
  /** direction이 undetermined이면 null */
  changePct: number | null;
  prevAvg: number | null;
  lastAvg: number | null;
  peakPeriod: string;
  peakRatio: number;
  /** 값 있는 주가 8주보다 적거나 연령 구간이 6개보다 적은 클릭 적음 */
  sparse: boolean;
  /** "28,460회"·"175회 이상"·"20회 미만". 값이 없으면 null */
  monthlySearches: string | null;
}

/** 요소 카드 facts(서버 계산). 비교할 요소가 하나뿐이면 shareInFood·rankInFood는 null이다. */
export interface ElementTrendFacts extends TrendFactsBase {
  shareInFood: number | null;
  rankInFood: number | null;
  lowInterest: boolean;
  genderShare: TrendShare | null;
  ageShare: TrendShare | null;
  ageTop: string[] | null;
}

/** 합성어 카드 facts(서버 계산). 성별·연령은 조회하지 않는다. */
export interface CompoundTrendFacts extends TrendFactsBase {
  compoundRank: number | null;
  compoundShare: number | null;
}

interface TrendCardBase {
  categoryName: string;
  term: string;
  queriedTerm: string;
  status: TrendCardStatus;
  weekly: TrendWeeklyPoint[];
  /** 서버가 쓴 한 줄 추이 문장(LLM 아님). ok가 아니면 고정 문장이다. */
  trend: string;
}

export interface ElementTrendCard extends TrendCardBase {
  groupScope: 'elements';
  type: IdeaElementType;
  facts: ElementTrendFacts | null;
}

export interface CompoundTrendCard extends TrendCardBase {
  groupScope: 'compound';
  /** 합성어를 만든 상품 종류 term */
  productTerm: string;
  /** 확인해 본 합성어 형태 */
  tried: string[];
  facts: CompoundTrendFacts | null;
}

export type TrendCard = ElementTrendCard | CompoundTrendCard;

/** 근거 사실. 칩의 색은 polarity로 정한다(positive 좋은 신호·negative 유의할 신호·neutral 참고). */
export interface TrendFact {
  id: string;
  /** "트러플: 식품 분야 최근 4주 클릭 지수 오름(+25.62%)" */
  text: string;
  polarity: 'positive' | 'negative' | 'neutral';
}

/** 해석 한 칸의 근거. basis는 TrendFact.id 목록이다. */
export interface TrendInsight {
  title: string;
  body: string;
  basis: string[];
}

export interface TrendStrength {
  text: string;
  basis: string[];
}

export interface TrendWeakness {
  /** DOWN·FEW_WEEKS·LOW_INTEREST·WEAK_IN_PRODUCT·MISSING·FEW_COMBINATION_SEARCHES·LLM */
  code: string;
  /** 서버가 코드로 붙인 화면 이름(예: "내리는 요소") */
  label: string;
  text: string;
  basis: string[];
}

/** 해 볼 것의 종류. 가설 확인은 자료 근거 없이 세운 가설이다. */
export type TrendActionKind = '제안' | '가상 쇼핑몰 확인' | '가설 확인';

export interface TrendAction {
  kind: TrendActionKind;
  text: string;
  basis: string[];
}

export interface TrendInterpretation {
  verdict: string;
  insights: TrendInsight[];
  strengths: TrendStrength[];
  weaknesses: TrendWeakness[];
  actions: TrendAction[];
}

/** 재료끼리 조합의 월 검색 수. 이 검색만 본다(추이·성별·연령 없음). */
export interface TrendCombination {
  term: string;
  /** "180회"·"20회 이상" */
  monthlySearches: string;
}

/** 트렌드 조회 기간. 날짜는 YYYY-MM-DD(Asia/Seoul). */
export interface TrendPeriod {
  startDate: string;
  endDate: string;
  timeUnit: 'week';
}

/**
 * 트렌드 해석 결과(ai 그래프 trend_analysis의 trend).
 * textSource가 template이면 AI 문장이 검사를 통과하지 못해(또는 LLM을 부르지 않고) 서버 문장 틀로 채운 것이다.
 */
export interface IdeaTrend {
  cards: TrendCard[];
  facts: TrendFact[];
  interpretation: TrendInterpretation;
  combinations: TrendCombination[];
  textSource: 'llm' | 'template';
  limits: string[];
  source: string[];
  period: TrendPeriod;
  attempts: number;
}

/**
 * 작업 조회 COMPLETED의 result = AI 결과 + backend가 더한 oneLiner·priceStats.
 * trend는 요소가 하나도 없어 네이버 조회를 하지 않은 작업에는 없다.
 * priceStats는 카테고리가 없거나 세부 카테고리가 아니거나 통계 조회 오류면 null이다.
 */
export interface IdeaAnalysisResult {
  oneLiner: string;
  category: IdeaCategory;
  elements: IdeaElement[];
  elementSource: IdeaElementSource;
  keywords: string[];
  combinations: string[];
  attempts: number;
  priceStats: PriceStatsResponse | null;
  trend?: IdeaTrend;
  /**
   * 실행 ID(LangSmith·Langfuse). 서버 result에는 없고 작업 조회 응답의 traceId를 화면에서 붙인 값이다(useIdeaAnalysis).
   */
  traceId?: string;
}

/** GET /api/v1/ai-jobs/{jobId} 응답(1차 분석). */
export interface IdeaAnalysisJob {
  jobId: string;
  type: 'idea_analysis';
  status: AiJobStatus;
  traceId?: string;
  createdAt?: string;
  result?: IdeaAnalysisResult;
  error?: AiJobError;
}

/** 1차 분석에서 확인하는 것(Figma Agent Row 29:153). 표시용 묶음이며 API에는 단계별 상태가 없다. */
export type AnalysisAgentKey = 'category' | 'price' | 'trend';

/** Figma Agent Row status. */
export type AnalysisAgentStatus = 'waiting' | 'running' | 'done' | 'error' | 'skipped';

export type AnalysisAgentStatuses = Record<AnalysisAgentKey, AnalysisAgentStatus>;
