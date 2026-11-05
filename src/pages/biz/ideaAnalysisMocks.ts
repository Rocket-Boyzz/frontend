import { createUuidV4 } from '../../utils/uuid';
import type {
  AiJobAccepted,
  AnalysisAgentStatuses,
  CompoundTrendCard,
  ElementTrendCard,
  IdeaAnalysisJob,
  IdeaAnalysisResult,
  IdeaElement,
  IdeaTrend,
  TrendAction,
  TrendCombination,
  TrendDirection,
  TrendFact,
  TrendInsight,
  TrendPeriod,
  TrendShare,
  TrendStrength,
  TrendWeakness,
  TrendWeeklyPoint,
} from './ideaAnalysisTypes';
import type { PriceStatsResponse } from './productCreateTypes';

/*
 * ROC-197 목데이터. API를 부르지 않고 화면만 그리기 위한 값이다. 테스트와 화면 상태 미리보기(/__dev/screens)에서만 쓰고,
 * 운영 경로(ProductCreateContainer)는 ROC-42부터 실제 API(src/api/ideaAnalyses.ts)를 부른다.
 * 모양은 ai 저장소 develop의 1차 분석 결과(idea_analysis·trend 그래프)와 backend가 더하는 oneLiner·priceStats다.
 * 값·문장은 Figma SCR-018(172:3147 기본 · 172:3362 일부 결과 없음 · 486:4428 템플릿 문장) 예시를 옮겼고,
 * 트러플 주별 지수는 ai 저장소 tests/fixtures/trend/realistic.json 실측값이다. 나머지 주별 지수는 Figma 평균·앞뒤 4주 값에 맞춘 임의 값이다.
 */

const MOCK_PERIOD: TrendPeriod = {
  startDate: '2026-09-07',
  endDate: '2026-11-01',
  timeUnit: 'week',
};
const MOCK_WEEK_STARTS = [
  '2026-09-07',
  '2026-09-14',
  '2026-09-21',
  '2026-09-28',
  '2026-10-05',
  '2026-10-12',
  '2026-10-19',
  '2026-10-26',
] as const;
const MOCK_LIMITS = [
  '클릭 지수는 네이버 쇼핑인사이트 클릭의 상대값이며 실제 판매량이 아닙니다.',
  '재료·형태는 식품 분야에서 조회합니다. 식품 값에는 그 재료가 들어간 다른 상품 클릭도 섞입니다.',
  '"이 상품과 함께"는 재료·형태를 상품에 붙인 검색어의 클릭입니다. 값이 없으면 그 조합으로 찾는 소비자가 아직 적다는 뜻이며, 수요가 없다는 뜻은 아닙니다. 이미 알려진 상품 이름과 같은 검색어는 그 상품에 대한 관심일 수 있습니다.',
  '서로 다른 요청의 지수끼리는 크기를 비교할 수 없습니다.',
  '검색 수는 네이버 검색광고의 최근 한 달 검색 횟수(PC·모바일 합계)이며 분야를 가리지 않습니다.',
  '성별·연령은 키워드 안의 클릭 비중이며 구매자 비율이 아닙니다.',
];
const MOCK_SOURCE = ['네이버 쇼핑인사이트', '네이버 검색광고'];
const MOCK_COMPUTED_AT = '2026-11-03T00:00:00Z';
const MOCK_TRACE_ID = 'f890e2cc-8bbf-4623-8962-2a8886f14d0d';

function weekly(ratios: ReadonlyArray<number | null>): TrendWeeklyPoint[] {
  return MOCK_WEEK_STARTS.map((period, index) => ({ period, ratio: ratios[index] ?? null }));
}

const AGE_LABELS = ['10대', '20대', '30대', '40대', '50대', '60대 이상'] as const;

function ageShare(values: readonly number[]): TrendShare {
  return Object.fromEntries(AGE_LABELS.map((label, index) => [label, values[index]]));
}

function genderShare(female: number, male: number): TrendShare {
  return { 여: female, 남: male };
}

function fact(id: string, text: string, polarity: TrendFact['polarity']): TrendFact {
  return { id, text, polarity };
}

interface ElementCardInit {
  term: string;
  type: ElementTrendCard['type'];
  ratios: ReadonlyArray<number | null>;
  direction: TrendDirection;
  changePct: number | null;
  prevAvg: number | null;
  lastAvg: number | null;
  average: number;
  shareInFood: number | null;
  rankInFood: number | null;
  monthlySearches: string;
  ageShare: readonly number[];
  ageTop: string[];
  gender: [number, number];
  trend: string;
  categoryName?: string;
  sparse?: boolean;
  lowInterest?: boolean;
}

function elementCard(init: ElementCardInit): ElementTrendCard {
  const present = init.ratios.filter((ratio): ratio is number => ratio !== null);
  const peak = Math.max(...present);
  return {
    groupScope: 'elements',
    categoryName: init.categoryName ?? '식품',
    term: init.term,
    queriedTerm: init.term,
    type: init.type,
    status: 'ok',
    weekly: weekly(init.ratios),
    facts: {
      weeksWithData: present.length,
      average: init.average,
      direction: init.direction,
      changePct: init.changePct,
      prevAvg: init.prevAvg,
      lastAvg: init.lastAvg,
      peakPeriod: MOCK_WEEK_STARTS[init.ratios.indexOf(peak)],
      peakRatio: peak,
      shareInFood: init.shareInFood,
      rankInFood: init.rankInFood,
      lowInterest: init.lowInterest ?? false,
      sparse: init.sparse ?? false,
      genderShare: genderShare(...init.gender),
      ageShare: ageShare(init.ageShare),
      ageTop: init.ageTop,
      monthlySearches: init.monthlySearches,
    },
    trend: init.trend,
  };
}

interface CompoundCardInit {
  categoryName: string;
  productTerm: string;
  term: string;
  queriedTerm: string;
  tried: string[];
}

function compoundCard(
  init: CompoundCardInit,
  body:
    | { status: 'no_data' | 'failed'; trend: string }
    | {
        status: 'ok';
        ratios: ReadonlyArray<number | null>;
        direction: TrendDirection;
        changePct: number | null;
        prevAvg: number | null;
        lastAvg: number | null;
        average: number;
        rank: number | null;
        share: number | null;
        monthlySearches: string | null;
        sparse: boolean;
        trend: string;
      },
): CompoundTrendCard {
  const base = { groupScope: 'compound' as const, ...init };
  if (body.status !== 'ok') {
    return { ...base, status: body.status, weekly: [], facts: null, trend: body.trend };
  }
  const present = body.ratios.filter((ratio): ratio is number => ratio !== null);
  const peak = Math.max(...present);
  return {
    ...base,
    status: 'ok',
    weekly: weekly(body.ratios),
    facts: {
      weeksWithData: present.length,
      average: body.average,
      direction: body.direction,
      changePct: body.changePct,
      prevAvg: body.prevAvg,
      lastAvg: body.lastAvg,
      peakPeriod: MOCK_WEEK_STARTS[body.ratios.indexOf(peak)],
      peakRatio: peak,
      sparse: body.sparse,
      compoundRank: body.rank,
      compoundShare: body.share,
      monthlySearches: body.monthlySearches,
    },
    trend: body.trend,
  };
}

function priceStats(
  categoryId: number,
  values: { sampleCount: number; median: number; p25: number; p75: number } | null,
  sampleCount = 0,
): PriceStatsResponse {
  const base = {
    categoryId,
    methodVersion: 'v1-per100-median-iqr',
    amountUnit: 'g' as const,
    computedAt: MOCK_COMPUTED_AT,
  };
  if (!values) {
    return {
      ...base,
      status: 'insufficient',
      sampleCount,
      medianPrice: null,
      p25Price: null,
      p75Price: null,
    };
  }
  return {
    ...base,
    status: 'ok',
    sampleCount: values.sampleCount,
    medianPrice: values.median,
    p25Price: values.p25,
    p75Price: values.p75,
  };
}

function trendResult(parts: {
  cards: IdeaTrend['cards'];
  facts: TrendFact[];
  verdict: string;
  insights: TrendInsight[];
  strengths: TrendStrength[];
  weaknesses: TrendWeakness[];
  actions: TrendAction[];
  combinations?: TrendCombination[];
  textSource?: IdeaTrend['textSource'];
  attempts?: number;
}): IdeaTrend {
  return {
    cards: parts.cards,
    facts: parts.facts,
    interpretation: {
      verdict: parts.verdict,
      insights: parts.insights,
      strengths: parts.strengths,
      weaknesses: parts.weaknesses,
      actions: parts.actions,
    },
    combinations: parts.combinations ?? [],
    textSource: parts.textSource ?? 'llm',
    limits: MOCK_LIMITS,
    source: MOCK_SOURCE,
    period: MOCK_PERIOD,
    attempts: parts.attempts ?? 1,
  };
}

function element(
  term: string,
  type: IdeaElement['type'],
  products: IdeaElement['compoundCandidates'],
) {
  return {
    term,
    type,
    fromWord: term,
    alternatives: [],
    compoundCandidates: products,
  } satisfies IdeaElement;
}

const CATEGORY_CONFIDENCE = 0.93;

/* ── 기본(Figma 172:3147 · 모바일 172:3535): 트러플 향을 더한 짜장 봉지라면 ── */

const BASIC_FACTS: TrendFact[] = [
  fact('F1', '트러플: 식품 분야 최근 4주 클릭 지수 오름(+25.62%)', 'positive'),
  fact('F2', '트러플: 클릭 비중이 큰 연령 30대·40대', 'neutral'),
  fact('F3', '트러플: 식품 안 비중 1위(100.0%, 요소 3개 중)', 'positive'),
  fact('F4', '트러플: 월 검색 수 1위(28,460회, 요소 3개 중)', 'positive'),
  fact('F5', '짜장: 식품 분야 최근 4주 클릭 지수 내림(-15.15%)', 'negative'),
  fact('F6', '봉지라면: 식품 분야 최근 4주 클릭 지수 오름(+21.73%)', 'positive'),
  fact('F7', '봉지라면: 클릭 비중이 큰 연령 50대·40대', 'neutral'),
  fact(
    'F8',
    "짜장: '짜장라면'은 봉지라면 분야에서 8주 내내 클릭이 있음, 월 검색 3,150회",
    'positive',
  ),
  fact('F9', "짜장: '짜장라면' 최근 4주 클릭 지수 오름(+12.65%)", 'positive'),
  fact(
    'F10',
    "짜장: '짜장라면'은 봉지라면 분야 합성어 중 클릭 1위(100.0%, 합성어 2개 중)",
    'positive',
  ),
  fact(
    'F11',
    "트러플: '트러플라면'은 봉지라면 분야에서 값 있는 주 6/8로 클릭이 적음, 월 검색 70회 이상",
    'negative',
  ),
  fact(
    'F12',
    "트러플: '트러플라면'은 봉지라면 분야 합성어 중 클릭 2위(1.54%, 합성어 2개 중)",
    'neutral',
  ),
  fact(
    'F13',
    "트러플: 재료 자체는 관심·검색이 위쪽인데 이 상품과 붙인 검색 '트러플라면'은 없거나 적음",
    'negative',
  ),
  fact('F14', '트러플짜장 조합(재료끼리): 월 검색 180회, 적지 않음', 'positive'),
];

const BASIC_TREND = trendResult({
  cards: [
    elementCard({
      term: '트러플',
      type: 'ingredient',
      ratios: [73.2, 80.07, 47.42, 62.2, 100, 82.47, 69.76, 78.01],
      direction: 'up',
      changePct: 25.62,
      prevAvg: 65.72,
      lastAvg: 82.56,
      average: 74.14,
      shareInFood: 100,
      rankInFood: 1,
      monthlySearches: '28,460회',
      ageShare: [2.1, 10.3, 33.4, 29.2, 17.9, 7.1],
      ageTop: ['30대', '40대'],
      gender: [35.1, 64.9],
      trend: '최근 4주 클릭 지수가 이전 4주보다 25.62% 올랐습니다.',
    }),
    elementCard({
      term: '짜장',
      type: 'ingredient',
      ratios: [11.5, 10.9, 11.9, 11.1, 9.8, 9.5, 9.4, 9.8],
      direction: 'down',
      changePct: -15.15,
      prevAvg: 11.34,
      lastAvg: 9.62,
      average: 10.48,
      shareInFood: 14.14,
      rankInFood: 2,
      monthlySearches: '5,740회',
      ageShare: [0.4, 1.2, 9.1, 22.3, 37.9, 29.1],
      ageTop: ['50대', '60대 이상'],
      gender: [28.8, 71.2],
      trend: '최근 4주 클릭 지수가 이전 4주보다 15.15% 내렸습니다.',
    }),
    elementCard({
      term: '봉지라면',
      type: 'product',
      ratios: [34.1, 40.2, 30.5, 33.0, 36.9, 40.1, 38.5, 44.2],
      direction: 'up',
      changePct: 21.73,
      prevAvg: 32.82,
      lastAvg: 39.95,
      average: 36.38,
      shareInFood: 49.07,
      rankInFood: 2,
      monthlySearches: '2,700회',
      ageShare: [0.3, 2.1, 10.2, 33.4, 39.8, 14.2],
      ageTop: ['50대', '40대'],
      gender: [35.9, 64.1],
      trend: '최근 4주 클릭 지수가 이전 4주보다 21.73% 올랐습니다.',
    }),
    compoundCard(
      {
        categoryName: '봉지라면',
        productTerm: '봉지라면',
        term: '트러플',
        queriedTerm: '트러플라면',
        tried: ['트러플라면', '트러플'],
      },
      {
        status: 'ok',
        ratios: [null, 3.2, 4.1, null, 5.0, 4.4, 6.1, 5.2],
        direction: 'flat',
        changePct: 4.2,
        prevAvg: 3.65,
        lastAvg: 5.23,
        average: 4.67,
        rank: 2,
        share: 1.54,
        monthlySearches: '70회 이상',
        sparse: true,
        trend: '최근 4주 클릭 지수가 이전 4주와 비슷합니다(4.2%).',
      },
    ),
    compoundCard(
      {
        categoryName: '봉지라면',
        productTerm: '봉지라면',
        term: '짜장',
        queriedTerm: '짜장라면',
        tried: ['짜장라면', '짜장'],
      },
      {
        status: 'ok',
        ratios: [88, 91, 94, 90, 100, 96, 99, 100],
        direction: 'up',
        changePct: 12.65,
        prevAvg: 90.75,
        lastAvg: 98.5,
        average: 94.75,
        rank: 1,
        share: 100,
        monthlySearches: '3,150회',
        sparse: false,
        trend: '최근 4주 클릭 지수가 이전 4주보다 12.65% 올랐습니다.',
      },
    ),
  ],
  facts: BASIC_FACTS,
  verdict:
    '트러플에 대한 관심은 크나 이 관심이 봉지라면과는 아직 충분히 연결되지 않는 점이 약점입니다.',
  insights: [
    {
      title: '재료로서 트러플의 높은 관심',
      body: '트러플은 식품 분야에서 클릭 지수 상승과 식품 안 비중·월 검색 수 1위를 차지해 재료 자체의 주목도가 높습니다. 이는 트러플향을 전면에 세우면 눈길을 끌 여지가 있음을 뜻합니다.',
      basis: ['F1', 'F3', 'F4'],
    },
    {
      title: '짜장 요소의 분야 내 강세와 하락 신호',
      body: '짜장은 봉지라면 분야에서 합성어 클릭과 월 검색이 꾸준히 있고 최근 4주 클릭 지수는 오르는 반면, 식품 전반에서는 최근 4주 클릭 지수가 내리고 있어 분야별 흐름이 엇갈립니다. 즉 짜장 콘셉트는 봉지라면 카테고리에서 힘이 있으나 전체 트렌드 변화는 주의가 필요합니다.',
      basis: ['F8', 'F9', 'F5'],
    },
    {
      title: '상품군(봉지라면) 자체의 관심과 트러플 결합의 약함',
      body: '봉지라면은 최근 클릭 지수가 오르는 긍정 신호가 있으나 트러플을 붙인 검색은 봉지라면 분야에서 적은 편이며 합성어 내 순위는 낮아 트러플과 봉지라면의 결합은 아직 소비자 관여로 이어지지 않았습니다.',
      basis: ['F6', 'F11', 'F13'],
    },
  ],
  strengths: [
    {
      text: '트러플은 식품 분야 내에서 클릭 상승과 검색량 1위로 주목도가 높아 프리미엄 이미지 요소로 앞세우기 좋은 상황입니다.',
      basis: ['F1', 'F4'],
    },
    {
      text: '봉지라면은 최근 클릭 지수 상승 신호가 있어 신제품 관심을 유도하기 좋은 상품군입니다.',
      basis: ['F6'],
    },
    {
      text: '짜장라면 관련 합성어는 봉지라면 분야에서 꾸준한 클릭과 높은 월 검색을 보여 카테고리 내 친숙한 콘셉트입니다.',
      basis: ['F8', 'F10'],
    },
  ],
  weaknesses: [
    {
      code: 'DOWN',
      label: '내리는 요소',
      text: '짜장은 식품 분야에서 최근 4주 클릭 지수가 하락해 전반적 관심이 줄어드는 신호가 있어 기획 시 리스크로 작용합니다.',
      basis: ['F5'],
    },
    {
      code: 'WEAK_IN_PRODUCT',
      label: '이 상품과 붙은 검색이 없거나 적은 요소',
      text: '트러플은 재료 자체 관심은 높으나 봉지라면과 붙여 찾는 검색은 적어 이 조합은 소비자 검색으로는 아직 검증되지 않았습니다.',
      basis: ['F13'],
    },
  ],
  actions: [
    {
      kind: '제안',
      text: '상품명과 상세 첫 줄에 트러플을 앞세운 문구 예시로 "트러플 풍미 짜장 봉지라면"을 사용하고 트러플에 관심이 큰 30대·40대를 주요 타깃으로 설정합니다.',
      basis: ['F1', 'F2', 'F3'],
    },
    {
      kind: '가상 쇼핑몰 확인',
      text: '가상 쇼핑몰에서 기존 짜장라면 콘셉트와 트러플 강조 콘셉트를 비교해 각 안의 조회와 가상 구매 반응을 50대·40대·30대·40대별로 확인합니다.',
      basis: ['F8', 'F6', 'F2', 'F7'],
    },
    {
      kind: '가상 쇼핑몰 확인',
      text: "가상 쇼핑몰에서 '트러플라면' 키워드가 붙은 상품과 짜장라면을 비교해 트러플 결합에 대한 클릭 정도와 문구별 호응을 확인합니다.",
      basis: ['F11', 'F12', 'F13'],
    },
    {
      kind: '가설 확인',
      text: '가상 쇼핑몰에서 트러플을 앞세운 패키지(시각적 프리미엄 강조)와 트러플을 후면에 표기한 패키지를 비교해 어떤 표현이 봉지라면 소비자의 클릭을 더 끄는지 확인합니다.',
      basis: [],
    },
  ],
  combinations: [{ term: '트러플짜장', monthlySearches: '180회' }],
});

/** 기본 결과(Figma 172:3147). 가격 참고는 중앙값·25~75% 구간이다(공통 ADR-035). */
export const MOCK_IDEA_ANALYSIS_RESULT: IdeaAnalysisResult = {
  oneLiner: '트러플 향을 더한 짜장 봉지라면',
  traceId: MOCK_TRACE_ID,
  category: {
    id: 111,
    path: ['식품', '라면/면류', '봉지라면'],
    naverCategoryCode: '50000xxx',
    confidence: CATEGORY_CONFIDENCE,
    needsConfirmation: false,
  },
  elements: [
    element('트러플', 'ingredient', [{ product: '봉지라면', terms: ['트러플라면', '트러플'] }]),
    element('짜장', 'ingredient', [{ product: '봉지라면', terms: ['짜장라면', '짜장'] }]),
    element('봉지라면', 'product', []),
  ],
  elementSource: 'llm',
  keywords: ['트러플', '짜장', '봉지라면'],
  combinations: ['트러플짜장'],
  attempts: 1,
  priceStats: priceStats(111, { sampleCount: 28, median: 803, p25: 658, p75: 909 }),
  trend: BASIC_TREND,
};

/** 가격 표본 부족(Figma 486:4944). 가격 값은 모두 null이고 비교 상품 수만 있다. */
export const MOCK_IDEA_ANALYSIS_PRICE_INSUFFICIENT: IdeaAnalysisResult = {
  ...MOCK_IDEA_ANALYSIS_RESULT,
  priceStats: priceStats(111, null, 3),
};

/** 가격 참고를 받지 못한 결과(backend가 priceStats를 null로 보낸 경우). Figma에 없는 상태다. */
export const MOCK_IDEA_ANALYSIS_PRICE_UNAVAILABLE: IdeaAnalysisResult = {
  ...MOCK_IDEA_ANALYSIS_RESULT,
  priceStats: null,
};

/* ── 일부 결과 없음(Figma 172:3362): 꿀과 버터를 입힌 감자칩 ── */

const PARTIAL_FACTS: TrendFact[] = [
  fact('F1', '버터: 식품 안 비중 1위(100.0%, 요소 3개 중)', 'positive'),
  fact('F2', '버터: 월 검색 수 1위(33,610회, 요소 3개 중)', 'positive'),
  fact('F3', '꿀: 월 검색 수 2위(26,760회, 요소 3개 중)', 'neutral'),
  fact('F4', '꿀: 식품 안 비중 2위(84.65%, 요소 3개 중)', 'neutral'),
  fact('F5', '꿀: 식품 분야 최근 4주 클릭 지수 내림(-21.66%)', 'negative'),
  fact('F6', '꿀: 클릭 비중이 큰 연령 40대·50대', 'neutral'),
  fact('F7', '버터: 클릭 비중이 큰 연령 50대·40대', 'neutral'),
  fact('F8', '감자칩: 클릭 비중이 큰 연령 40대·30대', 'neutral'),
  fact(
    'F9',
    "꿀: 재료 자체는 관심·검색이 위쪽인데 이 상품과 붙인 검색 '꿀감자칩'은 없거나 적음",
    'negative',
  ),
  fact(
    'F10',
    "버터: 재료 자체는 관심·검색이 위쪽인데 이 상품과 붙인 검색 '버터감자칩'은 없거나 적음",
    'negative',
  ),
  fact(
    'F11',
    "버터: '버터감자칩'은 일반스낵 분야에서 값 있는 주 2/8로 클릭이 적음, 월 검색 20회 이상",
    'negative',
  ),
  fact('F12', '꿀버터 조합(재료끼리): 월 검색 20회 이상, 적음', 'negative'),
  fact('F13', '감자칩: 월 검색 수 3위(15,620회, 요소 3개 중)', 'neutral'),
  fact('F14', '꿀: 클릭 성별 비중 여 54.67% · 남 45.33%', 'neutral'),
];

const PARTIAL_TREND = trendResult({
  cards: [
    elementCard({
      term: '꿀',
      type: 'ingredient',
      ratios: [58.1, 55.2, 53.0, 52.4, 49.8, 47.1, 45.9, 41.3],
      direction: 'down',
      changePct: -21.66,
      prevAvg: 54.68,
      lastAvg: 46.03,
      average: 50.35,
      shareInFood: 84.65,
      rankInFood: 2,
      monthlySearches: '26,760회',
      ageShare: [1.4, 6.2, 18.9, 30.1, 33.4, 10.0],
      ageTop: ['40대', '50대'],
      gender: [54.67, 45.33],
      trend: '최근 4주 클릭 지수가 이전 4주보다 21.66% 내렸습니다.',
      categoryName: '식품',
    }),
    elementCard({
      term: '버터',
      type: 'ingredient',
      ratios: [60.2, 59.5, 61.0, 58.8, 59.9, 57.2, 58.7, 56.4],
      direction: 'flat',
      changePct: -5.3,
      prevAvg: 59.88,
      lastAvg: 58.05,
      average: 59.0,
      shareInFood: 100,
      rankInFood: 1,
      monthlySearches: '33,610회',
      ageShare: [0.8, 5.1, 16.3, 31.0, 34.6, 12.2],
      ageTop: ['50대', '40대'],
      gender: [63.97, 36.03],
      trend: '최근 4주 클릭 지수가 이전 4주와 비슷합니다(-5.3%).',
    }),
    elementCard({
      term: '감자칩',
      type: 'product',
      ratios: [12.1, 11.8, 12.6, 12.0, 12.4, 12.2, 11.9, 12.7],
      direction: 'flat',
      changePct: 0.6,
      prevAvg: 12.13,
      lastAvg: 12.3,
      average: 12.2,
      shareInFood: 11.93,
      rankInFood: 3,
      monthlySearches: '15,620회',
      ageShare: [3.1, 13.4, 28.6, 31.2, 18.0, 5.7],
      ageTop: ['40대', '30대'],
      gender: [37.94, 62.06],
      trend: '최근 4주 클릭 지수가 이전 4주와 비슷합니다(0.6%).',
    }),
    compoundCard(
      {
        categoryName: '일반스낵',
        productTerm: '감자칩',
        term: '꿀',
        queriedTerm: '꿀감자칩',
        tried: ['꿀감자칩', '꿀'],
      },
      { status: 'no_data', trend: '조회 기간에 클릭 값이 없습니다.' },
    ),
    compoundCard(
      {
        categoryName: '일반스낵',
        productTerm: '감자칩',
        term: '버터',
        queriedTerm: '버터감자칩',
        tried: ['버터감자칩', '버터칩'],
      },
      {
        status: 'ok',
        ratios: [null, null, null, null, null, 100, null, 100],
        direction: 'undetermined',
        changePct: null,
        prevAvg: null,
        lastAvg: null,
        average: 100,
        rank: null,
        share: null,
        monthlySearches: '20회 이상',
        sparse: true,
        trend: '값이 있는 주가 적어 오르내림을 판단하지 않았습니다.',
      },
    ),
  ],
  facts: PARTIAL_FACTS,
  verdict: '버터는 주목받는 재료이나 꿀과 제품 결합 관심은 약해 리스크가 있습니다.',
  insights: [
    {
      title: '재료별 검색량 차이',
      body: '버터의 식품 내 비중과 월 검색 수가 가장 높아 재료 자체 관심이 상대적으로 큽니다. 그다음으로 꿀이 월 검색 수와 식품 내 비중에서 뒤를 잇습니다. 이는 버터를 앞세우는 전략이 유리함을 시사합니다.',
      basis: ['F1', 'F2', 'F3', 'F4'],
    },
    {
      title: '재료가 이 상품명과 연결되는지',
      body: '버터와 꿀 모두 재료 자체 관심은 높은 편이나 이 상품명 조합으로의 클릭은 적거나 드뭅니다. 꿀 합성어는 값이 거의 없고 버터 합성어도 일부 주에서만 값이 있어 제품 연결이 약합니다. 이는 이름·조합 키워드 검증이 필요함을 뜻합니다.',
      basis: ['F9', 'F10', 'F11'],
    },
    {
      title: '대상 연령·성별의 차이',
      body: '버터와 꿀 클릭 비중은 주로 50대·40대에 몰려 있고 감자칩은 40대·30대 비중이 높습니다. 성별에서는 꿀·버터가 여성 비중이 높고 감자칩은 남성 비중이 높아 타깃 메시지·채널을 분리할 필요가 있습니다. 이 연령 정보를 타깃 설정에 반영합니다.',
      basis: ['F6', 'F7', 'F8', 'F14'],
    },
  ],
  strengths: [
    {
      text: '버터는 식품 내 비중과 월 검색 수에서 1위로 재료 관심이 강합니다.',
      basis: ['F1', 'F2'],
    },
  ],
  weaknesses: [
    {
      code: 'DOWN',
      label: '내리는 요소',
      text: '꿀의 최근 클릭 지수가 하락해 재료 관심이 떨어지는 흐름이 있습니다.',
      basis: ['F5'],
    },
    {
      code: 'WEAK_IN_PRODUCT',
      label: '이 상품과 붙은 검색이 없거나 적은 요소',
      text: '꿀을 붙인 검색어는 해당 상품에서 값이 거의 없어 이 상품과의 연결이 약합니다.',
      basis: ['F9'],
    },
    {
      code: 'WEAK_IN_PRODUCT',
      label: '이 상품과 붙은 검색이 없거나 적은 요소',
      text: '버터를 붙인 검색어도 일부 주에서만 값이 있어 제품 연결이 약합니다.',
      basis: ['F10'],
    },
    {
      code: 'FEW_COMBINATION_SEARCHES',
      label: '함께 찾는 검색이 적음',
      text: '꿀과 버터 조합에 대한 검색량은 존재하나 적어 조합 수요가 약할 수 있습니다.',
      basis: ['F12'],
    },
  ],
  actions: [
    {
      kind: '제안',
      text: '상품명과 대표 문구에 버터를 전면에 놓고 꿀은 보조로 표기합니다. 예시 문구는 "버터향 감자칩에 은은한 꿀 코팅"을 대표 첫 줄로 사용합니다. 타깃은 40대·50대에 맞춥니다.',
      basis: ['F1', 'F2', 'F3', 'F4', 'F6', 'F7'],
    },
    {
      kind: '가상 쇼핑몰 확인',
      text: "가상 쇼핑몰에서 '버터감자칩'과 '버터+꿀 감자칩' 두 안을 비교해 40대·30대의 조회와 가상 구매 반응을 확인합니다.",
      basis: ['F11', 'F8', 'F13'],
    },
    {
      kind: '가상 쇼핑몰 확인',
      text: "가상 쇼핑몰에서 '버터+꿀 감자칩'과 일반 감자칩을 비교해 50대·40대의 조회 반응을 확인합니다.",
      basis: ['F1', 'F2', 'F6', 'F7'],
    },
    {
      kind: '가설 확인',
      text: "가상 쇼핑몰에서 '버터 전면·꿀 은은' 문구와 '꿀 전면·버터 은은' 문구 두 안을 비교해 어떤 문구가 더 조회를 끄는지 확인합니다.",
      basis: [],
    },
  ],
  combinations: [{ term: '꿀버터', monthlySearches: '20회 이상' }],
});

/** 일부 결과 없음(Figma 172:3362): 꿀감자칩은 값 없음, 버터감자칩은 값이 적어 판단하지 않음. */
export const MOCK_IDEA_ANALYSIS_PARTIAL: IdeaAnalysisResult = {
  oneLiner: '꿀과 버터를 입힌 감자칩',
  traceId: 'cd88ac81-bc9b-4c0a-b23f-c82a4d074a9b',
  category: {
    id: 131,
    path: ['식품', '스낵/과자', '일반스낵'],
    naverCategoryCode: '50000yyy',
    confidence: CATEGORY_CONFIDENCE,
    needsConfirmation: false,
  },
  elements: [
    element('꿀', 'ingredient', [{ product: '감자칩', terms: ['꿀감자칩', '꿀'] }]),
    element('버터', 'ingredient', [{ product: '감자칩', terms: ['버터감자칩', '버터칩'] }]),
    element('감자칩', 'product', []),
  ],
  elementSource: 'llm',
  keywords: ['꿀', '버터', '감자칩'],
  combinations: ['꿀버터'],
  attempts: 1,
  priceStats: priceStats(131, { sampleCount: 30, median: 1851, p25: 1560, p75: 2165 }),
  trend: PARTIAL_TREND,
};

/* ── 템플릿 문장(Figma 486:4428): 쫄깃한 떡볶이. 요소 하나, AI 문장이 검사를 통과하지 못함 ── */

const TEMPLATE_TREND = trendResult({
  cards: [
    elementCard({
      term: '떡볶이',
      type: 'product',
      ratios: [86.2, 87.9, 82.4, 83.6, 83.4, 86.4, 80.9, 82.0],
      direction: 'flat',
      changePct: -6.17,
      prevAvg: 87.45,
      lastAvg: 82.05,
      average: 84.75,
      shareInFood: null,
      rankInFood: null,
      monthlySearches: '102,100회',
      ageShare: [0.4, 4.1, 21.2, 42.8, 26.9, 4.6],
      ageTop: ['40대', '50대'],
      gender: [53.2, 46.8],
      trend: '최근 4주 클릭 지수가 이전 4주와 비슷합니다(-6.17%).',
    }),
  ],
  facts: [
    fact('F1', '떡볶이: 식품 분야 최근 4주 클릭 지수 비슷함(-6.17%)', 'neutral'),
    fact('F2', '떡볶이: 클릭 비중이 큰 연령 40대·50대', 'neutral'),
  ],
  verdict: '최근 4주 관심이 비슷한 요소는 떡볶이입니다.',
  insights: [
    {
      title: '떡볶이',
      body: '떡볶이는 최근 4주 클릭 지수가 이전 4주와 비슷합니다. 떡볶이는 40대·50대의 클릭 비중이 큽니다.',
      basis: ['F1', 'F2'],
    },
  ],
  strengths: [],
  weaknesses: [],
  actions: [
    {
      kind: '제안',
      text: '관심이 큰 요소를 앞세운 상품명과 그렇지 않은 상품명을 함께 준비합니다.',
      basis: [],
    },
    {
      kind: '가상 쇼핑몰 확인',
      text: '가상 쇼핑몰에서 관심이 큰 요소를 앞세운 상품명과 그렇지 않은 상품명의 조회·가상 구매 반응을 비교합니다.',
      basis: [],
    },
    {
      kind: '가상 쇼핑몰 확인',
      text: '가상 쇼핑몰에서 연령대별 조회·가상 구매 반응을 나눠 확인합니다.',
      basis: [],
    },
  ],
  textSource: 'template',
  attempts: 3,
});

/** 템플릿 문장(Figma 486:4428): 숫자와 근거는 같고, 문장만 서버가 정한 틀이다. */
export const MOCK_IDEA_ANALYSIS_TEMPLATE: IdeaAnalysisResult = {
  oneLiner: '쫄깃한 떡볶이',
  traceId: '57c013eb-4549-4a55-a9e9-bf8fbf696758',
  category: {
    id: 141,
    path: ['식품', '냉동/간편조리식품', '떡볶이'],
    naverCategoryCode: '50000zzz',
    confidence: CATEGORY_CONFIDENCE,
    needsConfirmation: false,
  },
  elements: [element('떡볶이', 'product', [])],
  elementSource: 'llm',
  keywords: ['떡볶이'],
  combinations: [],
  attempts: 1,
  priceStats: priceStats(141, { sampleCount: 5, median: 1412, p25: 1245, p75: 1469 }),
  trend: TEMPLATE_TREND,
};

/* ── 외부 관심도 없음: 네이버가 모두 실패했거나(고정 문장) 요소가 없어 조회하지 않은 결과. Figma에 없는 상태다 ── */

const ALL_FAILED_CARD_BASE = {
  groupScope: 'elements' as const,
  categoryName: '식품',
  status: 'failed' as const,
  weekly: [],
  facts: null,
  trend: '트렌드 조회 불가: 다시 시도해 주세요.',
};

/** 네이버가 모든 요소에서 실패해도 작업은 COMPLETED(textSource: template)로 온다. 수치는 하나도 없다. */
export const MOCK_IDEA_ANALYSIS_ALL_FAILED: IdeaAnalysisResult = {
  ...MOCK_IDEA_ANALYSIS_RESULT,
  trend: trendResult({
    cards: [
      {
        ...ALL_FAILED_CARD_BASE,
        term: '트러플',
        queriedTerm: '트러플',
        type: 'ingredient' as const,
      },
      { ...ALL_FAILED_CARD_BASE, term: '짜장', queriedTerm: '짜장', type: 'ingredient' as const },
      {
        ...ALL_FAILED_CARD_BASE,
        term: '봉지라면',
        queriedTerm: '봉지라면',
        type: 'product' as const,
      },
    ],
    facts: [
      fact('F1', '트러플: 식품 분야 조회에 실패해 값을 알 수 없음', 'negative'),
      fact('F2', '짜장: 식품 분야 조회에 실패해 값을 알 수 없음', 'negative'),
      fact('F3', '봉지라면: 식품 분야 조회에 실패해 값을 알 수 없음', 'negative'),
    ],
    verdict: '트렌드 조회 불가: 다시 시도해 주세요.',
    insights: [],
    strengths: [],
    weaknesses: [
      {
        code: 'MISSING',
        label: '조회되지 않은 요소',
        text: '트러플은 조회되지 않아 해석에서 빠졌습니다.',
        basis: ['F1'],
      },
    ],
    actions: [
      {
        kind: '제안',
        text: '관심이 큰 요소를 앞세운 상품명과 그렇지 않은 상품명을 함께 준비합니다.',
        basis: [],
      },
    ],
    textSource: 'template',
    attempts: 0,
  }),
};

/** 요소가 하나도 없어 네이버를 조회하지 않은 결과(elements: []). trend가 없다. */
export const MOCK_IDEA_ANALYSIS_NO_TREND: IdeaAnalysisResult = {
  ...MOCK_IDEA_ANALYSIS_RESULT,
  trend: undefined,
  elements: [],
  keywords: [],
  combinations: [],
  elementSource: 'fallback',
};

/** 실행 중으로 응답하는 조회 횟수. 2초 간격이면 약 8초 뒤 완료된다. */
export const MOCK_RUNNING_POLL_COUNT = 3;
const MOCK_RESPONSE_DELAY_MS = 200;

function delay<T>(value: T): Promise<T> {
  return new Promise((resolve) => setTimeout(() => resolve(value), MOCK_RESPONSE_DELAY_MS));
}

/**
 * POST 1차 분석 + GET /api/v1/ai-jobs/{jobId} 목. 늘 성공하고, 조회할 때마다 한 단계씩 나아간다.
 * 실패 상태(분류 불가 등)는 화면 상태 미리보기(/__dev/screens)에서 본다.
 */
export function createMockIdeaAnalysisApi() {
  const jobs = new Map<string, { oneLiner: string; pollCount: number }>();

  function submit(oneLiner: string): Promise<AiJobAccepted> {
    const jobId = createUuidV4();
    jobs.set(jobId, { oneLiner, pollCount: 0 });
    return delay({
      jobId,
      type: 'idea_analysis',
      status: 'CREATED',
      statusUrl: `/api/v1/ai-jobs/${jobId}`,
    });
  }

  function getJob(jobId: string): Promise<IdeaAnalysisJob> {
    const job = jobs.get(jobId);
    if (!job) return Promise.reject(new Error(`목 작업이 없습니다: ${jobId}`));
    job.pollCount += 1;
    if (job.pollCount <= MOCK_RUNNING_POLL_COUNT) {
      return delay({ jobId, type: 'idea_analysis', status: 'RUNNING', traceId: MOCK_TRACE_ID });
    }
    // 서버 result에는 traceId가 없고 작업 응답의 traceId를 쓴다(그래서 result에서는 비운다).
    return delay({
      jobId,
      type: 'idea_analysis',
      status: 'COMPLETED',
      traceId: MOCK_TRACE_ID,
      result: { ...MOCK_IDEA_ANALYSIS_RESULT, traceId: undefined, oneLiner: job.oneLiner },
    });
  }

  return { submit, getJob };
}

const ALL_WAITING: AnalysisAgentStatuses = {
  category: 'waiting',
  price: 'waiting',
  trend: 'waiting',
};

/**
 * 실행 중 단계 표시(목, Figma 171:3105 미리보기·목 흐름용). 목에서는 RUNNING 응답을 받은 횟수로 단계를 나눈다.
 * 1번째: 분류 진행 중 / 2번째: 분류 완료·가격 진행 중(Figma 171:3105) / 3번째부터: 트렌드 진행 중.
 * 실제 API는 작업 전체 상태 하나만 주므로 운영 화면은 이 함수를 쓰지 않고 agentStatusesForRunning(ideaAnalysisText.ts)을 쓴다.
 */
export function mockAgentStatuses(runningPollCount: number): AnalysisAgentStatuses {
  if (runningPollCount <= 0) return ALL_WAITING;
  if (runningPollCount === 1) return { ...ALL_WAITING, category: 'running' };
  if (runningPollCount === 2) return { category: 'done', price: 'running', trend: 'waiting' };
  return { category: 'done', price: 'done', trend: 'running' };
}
