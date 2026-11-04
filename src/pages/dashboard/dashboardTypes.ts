/*
 * SCR-023 수요 검증 대시보드 응답 모양(ROC-53). 지표 응답은 api/productMetrics.ts가 이 타입으로 받는다(ROC-58·56).
 * 필드 규칙은 backend ProductMetricsResponse와 backend ADR(dashboard-core-metrics·trend·segments·small-sample) 기준이다.
 */

/**
 * 기업 상품 목록 항목. BE-API §7 GET /company/products 모양(API·Task 아직 없음).
 * mainImageUrl·categoryPath는 §7에 없지만 상품 요약(썸네일·분류)에 필요해 선택 필드로 두었다(확인 필요).
 */
export interface CompanyProduct {
  id: string;
  name: string;
  /** 원 단위 정수(테스트 가격) */
  price: number;
  /** listed 진열 중 · hidden 진열 중단 */
  status: 'listed' | 'hidden';
  /** ISO 8601 UTC */
  listedAt: string;
  productDraftId: string;
  /** §7에 없음(확인 필요). 없으면 썸네일 바탕만 보인다. */
  mainImageUrl?: string;
  /** §7에 없음(확인 필요). "가공식품 > 라면/면류 > 비빔면" */
  categoryPath?: string;
}

/** 추이 단위. 날짜·주 경계는 Asia/Seoul, 주는 월요일 시작. */
export type TrendUnit = 'day' | 'week';

/**
 * 추이 한 칸(일 또는 주). 칸마다 따로 센 고유 수라 칸을 더해 기간 전체 값으로 쓰지 않는다(지표 정의 3.4).
 * uniqueBuyers는 "그 칸에서 처음 조회한 뒤 7일 안에 구매한 조회자"라 core의 구매자와 뜻이 다르다.
 */
export interface TrendPoint {
  /** 칸 시작일 YYYY-MM-DD(Asia/Seoul). 주별이면 월요일이라 고른 기간이 주 중간에 시작하면 진열일·시작일보다 앞 날짜일 수 있다. */
  period: string;
  views: number;
  purchases: number;
  uniqueViewers: number;
  uniqueBuyers: number;
  /** 고유 조회자 0명이면 null */
  conversionRate: Ratio | null;
  /** 이 칸에서 센 날 수(서버는 항상 보낸다. 일별 1, 주별 1~7). 기간 경계에 일부만 걸친 주면 7 미만이다. 화면 표시는 정하지 않았다. */
  days?: number;
  /** 이 칸의 고유 조회자 30명 미만 서버 판정(서버는 항상 보낸다). 없으면 화면이 조회자 수로 판단한다. */
  smallSample?: boolean;
}

/**
 * 고객군 한 칸(지표 정의 4절). 순서·칸 수가 고정이고(연령대 5·성별 2·교차 10) 조회자 0명 고객군도 빠지지 않는다
 * (uniqueViewers 0, rate null, smallSample true). 상품 전체에 데이터가 없을 때(core 모두 0)만 서버가 세 배열을 모두 빈 배열로 보낸다.
 * 화면은 데이터 없음 안내가 먼저라 빈 배열이어도 0명 칸으로 채워져 있어도 같다.
 */
export interface SegmentMetric {
  /** 연령대 "10대"~"50대+", 성별 "여"·"남", 연령대×성별 "30대·여" */
  group: string;
  uniqueViewers: number;
  uniqueBuyers: number;
  rate: Ratio | null;
  /** 고유 조회자 30명 미만(30명은 소표본 아님) */
  smallSample: boolean;
}

/**
 * 비율은 소수로 받는다(예: 0.332 = 33.2%). 서버가 소수 셋째 자리로 한 번만 반올림해 보내고(HALF_UP),
 * 화면은 ×100 소수 첫째 자리로 보이기만 한다. 전환율(core)·고객군 rate는 1을 넘을 수 있다(구매자가 조회 범위 밖에서
 * 조회한 소비자일 수 있어 1.5·10도 정상, 150.0%·1000.0%로 보인다). 추이 칸 전환율만 0~1이다.
 */
export type Ratio = number;

/** 서버 판정 표시(Figma Judgement Pill 114:114). */
export type JudgementTone = 'positive' | 'neutral' | 'caution' | 'negative';

export interface Judgement {
  tone: JudgementTone;
  /** 높음·비슷·낮음·판정 가능 등 서버 문구 */
  label: string;
}

/** 한 줄 요약의 한 조각. emphasis면 굵게 보인다(Figma 116:2004). 서버/AI 결론 자리라 문장은 응답 그대로 쓴다. */
export interface SummarySegment {
  text: string;
  emphasis?: boolean;
}

/*
 * ===== ADR-029(제안) 필드 — 필드 이름 미정 =====
 * Figma 핵심 지표 카드에 필요한 값. §10 응답에는 아직 없어 모두 선택(optional)으로 두고,
 * 값이 없으면 해당 카드(또는 줄)를 그리지 않는다. 이름이 정해지면 이 블록만 바꾼다.
 */
export interface ProposedDashboardMetrics {
  /** 전환율 윌슨 95% 구간 */
  conversionInterval?: { lower: Ratio; upper: Ratio };
  /** 직전 기간(주별: 직전 주, 일별: 전날) 값. 카드의 변화량 줄에 쓴다. */
  previous?: {
    conversionRate?: Ratio | null;
    uniqueBuyers?: number;
    uniqueViewers?: number;
    viewRate?: Ratio | null;
  };
  /** 노출된 사람(고유)과 노출 대비 조회율 */
  impression?: { uniqueViewers: number; viewRate: Ratio | null };
  /** 같은 소분류 기존 상품 평균 대비 */
  categoryBaseline?: {
    /** "비빔면"(소분류 이름) */
    categoryName: string;
    conversionRate: Ratio;
    /** 이 상품 전환율 ÷ 기존 평균 */
    ratio: number;
    judgement: Judgement;
  };
  /**
   * 테스트 가격의 카테고리 안 위치. 기준은 같은 소분류 기존 상품 가격의 중앙값과 25%~75% 값이다
   * (공통 ADR-035·ADR-040 제안, 사용자 결정 2026-11-03).
   */
  pricePosition?: {
    /** (테스트 가격 − 카테고리 중앙값) ÷ 중앙값 */
    diffRate: Ratio;
    medianPrice: number;
    p25Price: number;
    p75Price: number;
  };
  /** 표본 충분도. 조회자 수 카드의 보조 줄 */
  sample?: {
    judgement: Judgement;
    /** "표본 판정 가능 (100명 이상)" */
    label: string;
    /** 모바일 짧은 문구 "판정 가능" */
    shortLabel?: string;
  };
  /** 한 줄 요약(서버/AI 결론 자리) */
  summary?: SummarySegment[];
  /** 추이 각 칸의 전환율 윌슨 95% 구간(ROC-55). period로 trend와 짝짓는다. */
  trendIntervals?: { period: string; lower: Ratio; upper: Ratio }[];
  /** 연령대·성별 고객군의 전환율 윌슨 95% 구간(ROC-55). group으로 segments와 짝짓는다. */
  segmentIntervals?: { group: string; lower: Ratio; upper: Ratio }[];
  /** 핵심 타깃 후보 고객군 group(예: "20대", "20대·여"). 소표본 고객군은 들어가지 않는다. */
  keyTargetGroups?: string[];
  /**
   * 서버 판정 카드(ROC-61, Figma 119:2356: 표본 충분도·카테고리 대비 반응·기간 추이·핵심 타깃·가격 검토 방향).
   * AI 인사이트 탭 위에 받은 순서대로 그린다. 판정과 근거 문장은 서버가 만들고 AI는 계산하지 않는다.
   * 명세 미반영·제안 중(ADR-037 제안, 2026-11-03).
   */
  judgements?: ServerJudgement[];
}

/** 서버 판정 카드 한 장. 명세 미반영·제안 중(ADR-037 제안, 2026-11-03). */
export interface ServerJudgement {
  /** "sample"·"category"·"trend"·"target"·"price" 같은 안정 식별자 */
  key: string;
  /** "표본 충분도" */
  label: string;
  judgement: Judgement;
  /** "고유 조회자 214명 (100명 이상)" */
  basis: string;
}

/** BE-API §10 GET /company/products/{productId}/metrics?from&to&unit 응답 + ADR-029 제안 필드. */
export interface ProductMetrics {
  productId: string;
  range: { from: string; to: string; unit: TrendUnit; timezone: string };
  /** 수집 기준. listedAt은 수집 시작(진열) 시각 ISO UTC, basis는 "로그인한 소비자의 상세 조회·가상 구매" 같은 문구 */
  collection: { listedAt: string; basis: string };
  /** 모두 0이면 수집된 반응이 없다(진열 전·조회 없음, ROC-57). 표본 수는 uniqueViewers로 읽는다. */
  core: {
    views: number;
    purchases: number;
    uniqueViewers: number;
    uniqueBuyers: number;
    /** 상품 전체가 소표본(고유 조회자 30명 미만)인지 서버 판정(선택). 있으면 화면 판단보다 먼저 쓴다(ROC-57). */
    smallSample?: boolean;
  };
  /** 고유 조회자가 0명이면 null(화면은 "-", 뜻 "조회자 없음" — 지표 정의 2.2) */
  conversionRate: Ratio | null;
  trend: TrendPoint[];
  segments: {
    ageGroup: SegmentMetric[];
    gender: SegmentMetric[];
    ageGroupGender: SegmentMetric[];
  };
  /** 상품 간 비교(ROC-55·별도). 이번 화면에서는 쓰지 않는다. */
  comparison?: unknown;
  /** ADR-029 제안, 필드 이름 미정 */
  proposed?: ProposedDashboardMetrics;
}

/** 기간 선택지. from·to는 YYYY-MM-DD(Asia/Seoul). */
export interface DashboardPeriod {
  id: string;
  from: string;
  to: string;
}
