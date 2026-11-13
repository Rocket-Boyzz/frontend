import type { CompanyProductListItem } from '../biz/companyProductTypes';

/*
 * SCR-023 수요 검증 대시보드 응답 모양(ROC-53). ROC-53은 목데이터로 그리고 실제 조회는 후속 작업에서 같은 타입으로 한다.
 */

/**
 * 기업 상품 목록 항목(GET /company/products, backend ROC-194·공통 ADR-047). 대시보드·AI 인사이트 탭의 상품 선택에 쓴다.
 * 기업 상품·진열 요청 탭(ROC-47)이 만든 CompanyProductListItem과 같은 모양이라 그것을 그대로 쓴다.
 */
export type CompanyProduct = CompanyProductListItem;

/** 추이 단위. 날짜·주 경계는 Asia/Seoul, 주는 월요일 시작. */
export type TrendUnit = 'day' | 'week';

/**
 * 추이 한 칸(일 또는 주). 칸마다 따로 센 고유 수라 칸을 더해 기간 전체 값으로 쓰지 않는다(지표 정의 3.4).
 * uniqueBuyers는 "그 칸에서 처음 조회한 뒤 7일 안에 구매한 조회자"라 core의 구매자와 뜻이 다르다.
 */
export interface TrendPoint {
  /** 칸 시작일 YYYY-MM-DD(Asia/Seoul). 주별이면 월요일. 형식은 §10 확인 필요 */
  period: string;
  views: number;
  purchases: number;
  uniqueViewers: number;
  uniqueBuyers: number;
  /** 고유 조회자 0명이면 null */
  conversionRate: Ratio | null;
  /** 기간 경계에 일부만 걸친 주에서 센 날 수(선택). 화면 표시는 정하지 않았다. */
  days?: number;
  /** 고유 조회자 30명 미만 서버 판정(선택, 지표 문서 8절에 요청). 없으면 화면이 조회자 수로 판단한다. */
  smallSample?: boolean;
}

/**
 * 고객군 한 칸(지표 정의 4절). 순서·칸 수가 고정이고 조회자 0명 고객군도 빠지지 않는다
 * (uniqueViewers 0, rate null, smallSample true). 상품 전체에 데이터가 없을 때만 빈 배열이다.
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
 * 비율은 0~1 소수로 받는다(예: 0.332 = 33.2%). §10 명세에 단위가 적혀 있지 않아 정한 가정이다(확인 필요).
 */
export type Ratio = number;

/** 서버 판정 표시(Figma Judgement Pill 114:114). */
export type JudgementTone = 'positive' | 'neutral' | 'caution' | 'negative';

export interface Judgement {
  tone: JudgementTone;
  /** 높음·비슷·낮음·판정 가능 등 서버 문구 */
  label: string;
  /**
   * 서버 판정 코드(backend ROC-138: judgeable·preliminary·rising·flat·candidates 등). 문구가 바뀌어도 그대로다.
   * 화면은 label을 보이고 코드로 분기하지 않는다. 없는 응답도 있다.
   */
  code?: string;
}

/*
 * ===== 서버 판정 묶음 proposed(ADR-029·040 제안, backend ROC-138 구현) =====
 * Figma 핵심 지표 카드에 필요한 값. 이름은 backend 구현(ProductMetricsResponse.Proposed)을 따른다.
 * 모두 선택(optional)이고, 서버가 null로 보내거나 모양이 틀린 블록은 비워 두며(api/productMetrics.ts), 값이 없으면 해당 카드(또는 줄)를 그리지 않는다.
 * categoryBaseline·판정 카드 category·price는 backend ADR 2026-11-04-dashboard-category-baseline(ROC-199)이 정한 모양이다.
 */
export interface ProposedDashboardMetrics {
  /** 전환율 윌슨 95% 구간 */
  conversionInterval?: { lower: Ratio; upper: Ratio };
  /**
   * 직전 칸(주별: 직전 주, 일별: 전날) 값. 응답 trend의 끝에서 두 번째 칸 그대로다(backend). 카드의 변화량 줄에 쓴다.
   * 비교 대상(현재)은 trend의 마지막 칸이다. 핵심 지표(core)는 고른 기간 전체라 뜻이 달라 비교하지 않는다.
   * viewRate는 칸별 노출 집계가 없어 서버가 늘 null이다.
   */
  previous?: {
    conversionRate?: Ratio | null;
    uniqueBuyers?: number;
    uniqueViewers?: number;
    viewRate?: Ratio | null;
  };
  /**
   * 고유 노출자와 노출 대비 조회율. ADR-044: 노출은 목록에 그려진 상품 기준이다.
   * 서버 이름은 uniqueImpressed다(ADR-040 제안은 uniqueViewers였으나 상세 조회자와 헷갈려 backend가 바꿨다).
   * viewRate는 노출과 조회가 모두 있는 소비자 ÷ 고유 노출자라 0~1이다.
   */
  impression?: { uniqueImpressed: number; viewRate: Ratio | null };
  /**
   * 같은 세부 카테고리(depth 3) 비교(backend ADR 2026-11-04-dashboard-category-baseline, 공통 ADR-049).
   * 응답 값이 null이거나 모양이 다르면 이 키가 없다: 카테고리 없음·세부 카테고리 아님·기간이 운영 기간과 안 겹침.
   * 비교할 기존 상품이 없으면 객체는 오고 conversionRate·ratio가 null, uniqueViewers 0, smallSample true, 판정 보류다.
   * 상품·기업 개수는 다른 기업 상품 수를 드러내서 응답에 없다(화면에도 "N개"를 그리지 않는다).
   */
  categoryBaseline?: {
    /** "파이/케익"(세부 카테고리 이름) */
    categoryName: string;
    /** 기존 상품 평균(Σ구매자 ÷ Σ조회자). 1을 넘을 수 있다. 기존 상품 조회자가 없으면 null */
    conversionRate: Ratio | null;
    /**
     * 기존 상품 평균의 95% 구간(ROC-205, backend ADR 2026-11-05-category-baseline-interval). 합한 값(Σ구매자, Σ조회자)의 윌슨 구간이라
     * 실제 불확실성보다 좁을 수 있는 표시 전용 값이다(판정에 쓰지 않는다). 조회자 합 0(평균 null)이면 서버가 null을 줘서 키를 두지 않는다.
     * 소표본이어도 온다.
     */
    conversionInterval?: { lower: Ratio; upper: Ratio };
    /** 기존 상품 Σ고유 조회자 */
    uniqueViewers: number;
    /** 기존 상품 Σ고유 조회자 30명 미만. 값은 오고 판정만 보류한다 */
    smallSample: boolean;
    /** 이 상품 전환율 ÷ 기존 평균(서버가 소수 둘째 자리로 반올림). 이 상품 조회자 0명·기존 평균 없음·0이면 null */
    ratio: number | null;
    /** 기존 평균과의 비교 판정(높음·낮음·비슷·판정 보류). 판정 카드 category와 같은 값 */
    judgement: Judgement;
    /**
     * 다른 기업 테스트 상품 평균. 다른 기업이 2곳 미만이면 null(키는 남는다). 보여 주기만 하고 판정에는 쓰지 않는다.
     * 기존 평균처럼 1을 넘을 수 있다.
     */
    testProducts: TestProductsBaseline | null;
  };
  /**
   * 테스트 가격의 카테고리 안 위치. 기준은 같은 소분류 기존 상품 가격의 중앙값과 25%~75% 값이다
   * (공통 ADR-035·ADR-040 제안, 사용자 결정 2026-11-03). 가격은 모두 100g(ml)당 원 정수다(공통 ADR-041 제안, backend ADR dashboard-judgements).
   */
  pricePosition?: {
    /** (테스트 상품 100g(ml)당 가격 − 카테고리 중앙값) ÷ 중앙값. 음수·1 초과일 수 있다. */
    diffRate: number;
    medianPrice: number;
    p25Price: number;
    p75Price: number;
    /**
     * 테스트 상품 100g(ml)당 가격(원). 서버(backend PricePosition.unitPrice)가 늘 주며, 테스트 가격의 카테고리 안 위치 패널(ROC-200)이
     * 점 위치와 "테스트 100g당 …원"에 쓴다. 없거나 틀리면 파서(api/productMetricsProposed.ts)가 pricePosition 블록 전체를 비운다.
     */
    unitPrice: number;
    /** 가격의 단위. 없으면 "100g당" 표기를 붙이지 않는다. */
    amountUnit?: 'g' | 'ml';
  };
  /** 표본 충분도. 조회자 수 카드의 보조 줄 */
  sample?: {
    judgement: Judgement;
    /** "표본 판정 가능 (100명 이상)" */
    label: string;
    /** 모바일 짧은 문구 "판정 가능" */
    shortLabel?: string;
  };
  /** 추이 각 칸의 전환율 윌슨 95% 구간(ROC-55). period로 trend와 짝짓는다. 조회자 0명 칸은 구간이 없어 빠진다. */
  trendIntervals?: { period: string; lower: Ratio; upper: Ratio }[];
  /** 연령대·성별 고객군의 전환율 윌슨 95% 구간(ROC-55). group으로 segments와 짝짓는다. */
  segmentIntervals?: { group: string; lower: Ratio; upper: Ratio }[];
  /**
   * 고객군 한 칸의 전체 대비 배수(ROC-244, backend ROC-212): 고객군 전환율 ÷ 상품 전체 전환율을 서버가 소수 둘째 자리로 반올림한 값.
   * 연령대 → 성별 → 연령대×성별 순서의 17칸이고 group으로 segments와 짝짓는다. 고객군 조회자가 0명이거나 전체 전환율이 없거나 0이면 ratio가 null이다.
   * 1을 넘을 수 있다. 화면은 아직 쓰지 않는다(값을 받아 두기만 한다).
   */
  segmentRatios?: { group: string; ratio: Ratio | null }[];
  /**
   * 핵심 타깃 후보 고객군 group(예: "20대", "20대·여"). 소표본 고객군은 들어가지 않는다.
   * 서버(backend ROC-212)가 화면에 보이는 전환율(소수 셋째 자리) 높은 순으로 주고, 같으면 연령대 → 성별 → 연령대×성별 순서다.
   * 화면은 이 순서를 그대로 쓰고 다시 정렬하지 않는다.
   */
  keyTargetGroups?: string[];
  /**
   * 핵심 타깃 1·2위 차이(ROC-244, backend ROC-212). first·second는 keyTargetGroups와 같은 이름이고 diff는 1위 − 2위(0~1, 보이는 값끼리 뺀 값)다.
   * code가 close면 차이가 1%p 미만(동률 포함), distinct면 그 이상이다. 후보가 2개 미만이면 서버가 null을 주고 이 키는 비어 있다.
   * 대표 핵심 타깃은 first다.
   */
  keyTargetGap?: KeyTargetGap;
  /**
   * 서버 판정 카드(ROC-61, Figma 119:2356은 5장: 표본 충분도·카테고리 대비 반응·기간 추이·핵심 타깃·가격 검토 방향).
   * AI 인사이트 탭 위에 받은 순서대로 그린다. 판정과 근거 문장은 서버가 만들고 AI는 계산하지 않는다.
   * 서버는 sample → category → trend → target → price 5장을 준다. 순서가 바뀔 수 있어 한 장을 고를 때는 인덱스가 아니라 key로 찾는다.
   * 문구는 서버 임시 문구라 label·basis로 분기하지 않는다.
   */
  judgements?: ServerJudgement[];
  /**
   * 가격 평가 분포(FR-039, ROC-201, backend ROC-317·ADR 2026-11-12-price-survey, 공통 ADR-076 제안). 서버는 늘 객체로 보낸다.
   * 응답이 없어도 키·모양이 같고(수 0·비율 null·smallSample true), 모양이 다르면 이 키가 없다(블록 단위로만 버린다).
   */
  priceSurvey?: PriceSurvey;
}

/**
 * 소비자가 주문한 이 테스트 상품의 가격을 비싸다·적절하다·싸다로 평가한 결과(backend ROC-314 priceRating).
 * 기간 기준은 평가 제출 시각이 아니라 주문 시각이고, 응답 1건은 주문 품목 1개의 평가다(같은 소비자가 두 주문에서 평가하면 2건이라 "명"이 아니다).
 * 비율은 0~1 소수(셋째 자리 반올림 한 번)이고 응답이 0건이면 null이다. 고유 조회자 기준 소표본(core.smallSample)과 따로 판단한다.
 */
export interface PriceSurvey {
  /** 세 수의 합 */
  responses: number;
  expensiveCount: number;
  fairCount: number;
  cheapCount: number;
  expensiveRate: Ratio | null;
  fairRate: Ratio | null;
  cheapRate: Ratio | null;
  /** responses가 서버 기준(설정 값, 기본 30건) 미만. 0건도 true라 0건과 소표본은 responses로 가른다. */
  smallSample: boolean;
}

/** 핵심 타깃 1·2위 차이 판정. close는 차이가 1%p 미만(동률 포함), distinct는 그 이상이다. */
export type KeyTargetGapCode = 'close' | 'distinct';

export interface KeyTargetGap {
  first: string;
  second: string;
  /** 1위 전환율 − 2위 전환율(0~1) */
  diff: Ratio;
  code: KeyTargetGapCode;
}

/** 다른 기업 테스트 상품 평균(categoryBaseline.testProducts). 상품·기업 개수는 응답에 없다. */
export interface TestProductsBaseline {
  /** Σ구매자 ÷ Σ조회자. 1을 넘을 수 있다. 조회자가 없으면 null */
  conversionRate: Ratio | null;
  /** 이 평균의 95% 구간(ROC-205). 기존 상품 평균 구간과 같은 규칙이다. 조회자 합 0이면 없다. */
  conversionInterval?: { lower: Ratio; upper: Ratio };
  uniqueViewers: number;
  /** Σ고유 조회자 30명 미만 */
  smallSample: boolean;
}

/** 서버 판정 카드 한 장(ADR-037 제안, backend ROC-138 구현). */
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
  /** 서버 판정 묶음(backend ROC-138). 서버는 늘 객체로 보내지만 블록마다 값이 없을 수 있다. */
  proposed?: ProposedDashboardMetrics;
}

/** 기간 선택지. from·to는 YYYY-MM-DD(Asia/Seoul). */
export interface DashboardPeriod {
  id: string;
  from: string;
  to: string;
}
