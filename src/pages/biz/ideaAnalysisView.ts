import type {
  CompoundTrendCard,
  ElementTrendCard,
  IdeaAnalysisResult,
  IdeaElement,
  IdeaElementType,
  IdeaTrend,
  TrendCard,
  TrendDirection,
  TrendFact,
  TrendPeriod,
  TrendShare,
  TrendWeeklyPoint,
} from './ideaAnalysisTypes';
import type { PriceStatsResponse } from './productCreateTypes';

/*
 * SCR-018 화면용 값 변환. 서버가 계산한 값(지수·비중·순위·방향·문장)은 응답 값을 그대로 옮기고,
 * 여기서 만드는 것은 표기(소수 자리·날짜 모양)와 막대 길이·위치 같은 배치 값뿐이다.
 * 규칙: 키워드별 결과를 하나의 점수로 합치지 않는다(AIR-014) · 값이 없거나 조회에 실패한 항목은 수치를 만들지 않는다(AIR-013, AC-04) ·
 * 상대 클릭 지수를 판매량·구매자 비율·구매력으로 쓰지 않는다(AIR-003) · 네이버 연령 구간은 그대로 표기한다(ADR-027).
 */

const NUMBER_FORMATTER = new Intl.NumberFormat('ko-KR');
const PERCENT_FORMATTER = new Intl.NumberFormat('ko-KR', {
  maximumFractionDigits: 1,
  signDisplay: 'always',
});
// 날짜 경계는 Asia/Seoul(api-convention). 예: 09/07
const MONTH_DAY_FORMATTER = new Intl.DateTimeFormat('en-US', {
  timeZone: 'Asia/Seoul',
  month: '2-digit',
  day: '2-digit',
});
const DAY_MS = 24 * 60 * 60 * 1000;
const DAYS_PER_WEEK = 7;

/** 칩·배지 색 의미. positive 좋은 신호 · negative 유의할 신호 · neutral 참고. */
export type SignalTone = 'positive' | 'negative' | 'neutral';

/* ── 헤더 ── */

/** "2026-09-07" → "09/07". */
export function formatMonthDay(date: string): string {
  return MONTH_DAY_FORMATTER.format(new Date(`${date}T00:00:00+09:00`));
}

export function weekCount(period: TrendPeriod): number {
  const days = (Date.parse(period.endDate) - Date.parse(period.startDate)) / DAY_MS;
  return Math.floor(days / DAYS_PER_WEEK) + 1;
}

/** "최근 8주 (09/07~11/01 주 단위)". 응답에 있는 기간·단위만 쓴다. */
export function periodSummary(period: TrendPeriod): string {
  return `최근 ${weekCount(period)}주 (${formatMonthDay(period.startDate)}~${formatMonthDay(period.endDate)} 주 단위)`;
}

/** "가공식품 > 간편조리식품 > 컵밥" */
export function categoryPathText(path: readonly string[]): string {
  return path.join(' > ');
}

/** "09/07 주" */
export function weekLabel(period: string): string {
  return `${formatMonthDay(period)} 주`;
}

/* ── 근거 칩 ── */

export interface BasisChipItem {
  id: string;
  text: string;
  tone: SignalTone;
}

/** 사실 문장 "트러플: 식품 분야 …"를 칩 문구 "트러플 · 식품 분야 …"로 바꾼다. 첫 ": "만 바꾼다. */
export function factChipText(text: string): string {
  return text.replace(': ', ' · ');
}

/** 해석 한 칸의 근거 사실 번호를 칩으로 바꾼다. 응답에 없는 번호는 건너뛴다(없는 근거를 만들지 않는다). */
export function basisChips(basis: readonly string[], facts: readonly TrendFact[]): BasisChipItem[] {
  const byId = new Map(facts.map((item) => [item.id, item]));
  return basis.flatMap((id) => {
    const found = byId.get(id);
    return found ? [{ id, text: factChipText(found.text), tone: found.polarity }] : [];
  });
}

/* ── 방향 배지 ── */

export interface DirectionBadgeView {
  direction: TrendDirection;
  label: string;
}

/** 최근 4주 변화율 표기. 소수 첫째 자리까지 쓴다(예: +25.6%). */
export function formatChangePct(changePct: number): string {
  return `${PERCENT_FORMATTER.format(changePct)}%`;
}

const DIRECTION_ARROWS: Record<'up' | 'down' | 'flat', string> = { up: '↑', down: '↓', flat: '→' };

export function directionBadge(
  direction: TrendDirection,
  changePct: number | null,
): DirectionBadgeView {
  if (direction === 'undetermined') return { direction, label: '판단 안 함' };
  // 앞 4주 지수가 0이라 변화율이 없고 오른 경우
  if (changePct === null) return { direction, label: `${DIRECTION_ARROWS[direction]} 오름` };
  return { direction, label: `${DIRECTION_ARROWS[direction]} ${formatChangePct(changePct)}` };
}

/* ── 요소별 지표 표 ── */

const ELEMENT_TYPE_LABELS: Record<IdeaElementType, string> = {
  ingredient: '재료',
  form: '형태',
  product: '상품 종류',
  unknown: '낱말',
};

export function elementTypeLabel(type: IdeaElementType): string {
  return ELEMENT_TYPE_LABELS[type];
}

/** "28,460회"·"175회 이상"·"20회 미만"의 숫자. 막대 길이를 정하는 데만 쓴다(값 자체는 표기 그대로 보인다). */
export function searchCountNumber(text: string | null): number | null {
  const match = text?.match(/[\d,]+/);
  return match ? Number(match[0].replaceAll(',', '')) : null;
}

export interface MetricChip {
  text: string;
  tone: SignalTone;
}

export interface MetricRow {
  key: string;
  term: string;
  typeLabel: string;
  /** 요소를 조회하지 못했거나 값이 없으면 방향 대신 상태 문구 */
  badge: DirectionBadgeView | { status: 'no_data' | 'failed'; label: string };
  /** 식품 안 비중 막대(%). 비교할 요소가 하나뿐이면 null */
  shareFill: number | null;
  isProduct: boolean;
  shareLabel: string;
  together:
    | { kind: 'card'; name: string; detail: string; isWeak: boolean }
    | { kind: 'none'; text: string };
  searchFill: number | null;
  searchLabel: string;
  ageLabel: string;
  chips: MetricChip[];
}

const NO_VALUE = '—';

function sharePercentText(value: number): string {
  return `${NUMBER_FORMATTER.format(value)}%`;
}

function shareLabelOf(card: ElementTrendCard): string {
  const facts = card.facts;
  if (!facts) return NO_VALUE;
  if (facts.shareInFood === null) return `${NO_VALUE} 비교할 요소 없음`;
  const percent = sharePercentText(facts.shareInFood);
  if (facts.shareInFood === 100) return `${percent} (가장 큼)`;
  return card.type === 'product' ? `${percent} · 상품 낱말` : percent;
}

function togetherOf(
  card: ElementTrendCard,
  compound: CompoundTrendCard | undefined,
): MetricRow['together'] {
  if (!compound) {
    return {
      kind: 'none',
      text: card.type === 'product' ? `${NO_VALUE} 상품 종류` : `${NO_VALUE} 확인한 합성어 없음`,
    };
  }
  if (compound.status !== 'ok' || !compound.facts) {
    return {
      kind: 'card',
      name: compound.queriedTerm,
      detail: compound.status === 'failed' ? '조회 실패' : '값 없음',
      isWeak: true,
    };
  }
  const { weeksWithData, compoundRank, sparse } = compound.facts;
  const rank = compoundRank === null ? '' : ` · ${compoundRank}위`;
  return {
    kind: 'card',
    name: compound.queriedTerm,
    detail: `값 있는 주 ${weeksWithData}/${compound.weekly.length}${rank}`,
    isWeak: sparse,
  };
}

/** 좋은 신호 칩을 앞에, 유의할 신호 칩을 뒤에 둔다(Figma 473:4271 짜장 행). 같은 성격끼리는 만든 순서를 지킨다. */
function positiveFirst(chips: MetricChip[]): MetricChip[] {
  return [
    ...chips.filter((chip) => chip.tone === 'positive'),
    ...chips.filter((chip) => chip.tone !== 'positive'),
  ];
}

/** 표시 칩. 구조화된 값(방향·순위·클릭 적음)에서만 만든다. 월 검색 수 순위는 카드 facts에 없어 만들지 않는다. */
function chipsOf(card: ElementTrendCard, compound: CompoundTrendCard | undefined): MetricChip[] {
  const facts = card.facts;
  if (!facts) {
    return [{ text: card.status === 'failed' ? '조회 실패' : '값 없음', tone: 'negative' }];
  }
  const chips: MetricChip[] = [];
  if (facts.direction === 'up') chips.push({ text: '오름', tone: 'positive' });
  if (facts.direction === 'down') chips.push({ text: '내림', tone: 'negative' });
  if (facts.lowInterest) chips.push({ text: '관심 매우 적음', tone: 'negative' });
  else if (facts.sparse) chips.push({ text: '클릭 적음', tone: 'negative' });
  if (facts.rankInFood === 1) chips.push({ text: '식품 안 비중 1위', tone: 'positive' });

  if (card.type === 'product') return positiveFirst(chips);
  const together = compound?.facts;
  if (compound?.status !== 'ok' || !together || together.sparse) {
    chips.push({ text: '이 상품과 붙은 검색 없음·적음', tone: 'negative' });
    return positiveFirst(chips);
  }
  chips.push({ text: `이 상품과 함께 ${together.weeksWithData}주`, tone: 'positive' });
  if (together.direction === 'up') chips.push({ text: '이 상품과 함께 오름', tone: 'positive' });
  if (together.direction === 'down') chips.push({ text: '이 상품과 함께 내림', tone: 'negative' });
  if (together.compoundRank === 1) chips.push({ text: '이 상품과 함께 1위', tone: 'positive' });
  return positiveFirst(chips);
}

function isElementCard(card: TrendCard): card is ElementTrendCard {
  return card.groupScope === 'elements';
}

function isCompoundCard(card: TrendCard): card is CompoundTrendCard {
  return card.groupScope === 'compound';
}

export function metricRows(trend: IdeaTrend): MetricRow[] {
  const elementCards = trend.cards.filter(isElementCard);
  const compoundByTerm = new Map(
    trend.cards.filter(isCompoundCard).map((card) => [card.term, card]),
  );
  const maxSearch = Math.max(
    0,
    ...elementCards.map((card) => searchCountNumber(card.facts?.monthlySearches ?? null) ?? 0),
  );

  return elementCards.map((card) => {
    const compound = compoundByTerm.get(card.term);
    const facts = card.facts;
    const searchNumber = searchCountNumber(facts?.monthlySearches ?? null);
    return {
      key: card.term,
      term: card.term,
      typeLabel: elementTypeLabel(card.type),
      badge: facts
        ? directionBadge(facts.direction, facts.changePct)
        : {
            status: card.status === 'failed' ? ('failed' as const) : ('no_data' as const),
            label: card.status === 'failed' ? '조회 실패' : '값 없음',
          },
      shareFill: facts?.shareInFood ?? null,
      isProduct: card.type === 'product',
      shareLabel: shareLabelOf(card),
      together: togetherOf(card, compound),
      searchFill: searchNumber !== null && maxSearch > 0 ? (searchNumber / maxSearch) * 100 : null,
      searchLabel: facts?.monthlySearches ?? NO_VALUE,
      ageLabel: facts?.ageTop?.join('·') ?? NO_VALUE,
      chips: chipsOf(card, compound),
    };
  });
}

export interface CombinationRowView {
  term: string;
  searchesLabel: string;
  /** 서버 사실 목록의 성격. 사실이 없으면 칩을 보이지 않는다. */
  chip: MetricChip | null;
}

/** 재료끼리 조합의 월 검색 수 행. 칩의 색은 서버가 낸 사실의 polarity를 따른다(화면이 기준 값을 정하지 않는다). */
export function combinationRows(trend: IdeaTrend): CombinationRowView[] {
  return trend.combinations.map((combination) => {
    const found = trend.facts.find((item) => item.text.startsWith(`${combination.term} 조합`));
    let chip: MetricChip | null = null;
    if (found?.polarity === 'positive') chip = { text: '함께 찾는 검색 있음', tone: 'positive' };
    if (found?.polarity === 'negative') chip = { text: '함께 찾는 검색 적음', tone: 'negative' };
    return {
      term: combination.term,
      searchesLabel: `월 검색 ${combination.monthlySearches}`,
      chip,
    };
  });
}

/* ── 네이버 조회 결과 ── */

export interface TrendGroupView {
  key: string;
  scope: 'elements' | 'compound';
  categoryName: string;
  /** 탭 이름. "식품 · 요소 3" · "봉지라면 · 이 상품과 함께 2" */
  label: string;
  /** 탭 아래 안내 */
  notice: string;
  cards: TrendCard[];
}

function noticeOf(scope: TrendGroupView['scope'], categoryName: string): string {
  if (scope === 'elements') {
    return `요소(재료·형태·상품 종류)는 ${categoryName} 분야에서 한 번에 조회합니다. ${categoryName} 값에는 그 재료가 들어간 다른 상품 클릭도 섞입니다.`;
  }
  return `재료·형태를 상품에 붙인 검색어를 ${categoryName} 분야에서 조회합니다. 그대로 붙인 형태를 먼저 보고, 값이 적으면 다음 후보를 봅니다. 성별·연령은 조회하지 않습니다.`;
}

/** 같은 조회(같은 분야·같은 요청)의 카드끼리 묶는다. 지수는 같은 묶음 안에서만 비교할 수 있다. */
export function trendGroups(trend: IdeaTrend): TrendGroupView[] {
  const groups = new Map<string, TrendGroupView>();
  for (const card of trend.cards) {
    const productTerm = isCompoundCard(card) ? card.productTerm : '';
    const key = `${card.groupScope}:${card.categoryName}:${productTerm}`;
    const existing = groups.get(key);
    if (existing) {
      existing.cards.push(card);
      continue;
    }
    groups.set(key, {
      key,
      scope: card.groupScope,
      categoryName: card.categoryName,
      label: '',
      notice: noticeOf(card.groupScope, card.categoryName),
      cards: [card],
    });
  }
  return [...groups.values()].map((group) => ({
    ...group,
    label:
      group.scope === 'elements'
        ? `${group.categoryName} · 요소 ${group.cards.length}`
        : `${group.categoryName} · 이 상품과 함께 ${group.cards.length}`,
  }));
}

/** 합성어 후보("그대로 붙인 형태 먼저")는 1차 결과의 요소에서 그 상품 종류의 후보를 찾는다. 없으면 null. */
export function compoundCandidateTerms(
  card: CompoundTrendCard,
  elements: readonly IdeaElement[],
): string[] | null {
  const element = elements.find((item) => item.term === card.term);
  return (
    element?.compoundCandidates.find((item) => item.product === card.productTerm)?.terms ?? null
  );
}

/* ── 주별 그래프 ── */

/** Figma sparkline(172:3258 등): 높이 104, 지수 0이 아래선(93.6), 100이 위 점선(10.4). 좌우 여백은 폭의 약 1.8%다. */
export const SPARKLINE_HEIGHT = 104;
const SPARKLINE_TOP = 10.4;
const SPARKLINE_BASE = 93.6;
const SPARKLINE_X_INSET = (6.22 / 342) * 100;
const RATIO_MAX = 100;

export interface SparklinePoint {
  /** 폭에 대한 % */
  x: number;
  /** px */
  y: number;
}

export interface SparklineView {
  /** 값이 이어지는 주끼리의 선. 값이 없는 주는 이어 그리지 않는다(0으로 그리지 않음). */
  segments: SparklinePoint[][];
  /** 값이 있는 모든 주의 점 */
  dots: SparklinePoint[];
}

export function buildSparkline(weekly: readonly TrendWeeklyPoint[]): SparklineView {
  const span = 100 - SPARKLINE_X_INSET * 2;
  const last = Math.max(weekly.length - 1, 1);
  const segments: SparklinePoint[][] = [];
  const dots: SparklinePoint[] = [];
  let current: SparklinePoint[] = [];
  weekly.forEach((point, index) => {
    if (point.ratio === null) {
      if (current.length > 1) segments.push(current);
      current = [];
      return;
    }
    const clamped = Math.min(RATIO_MAX, Math.max(0, point.ratio));
    const view = {
      x: weekly.length === 1 ? 50 : SPARKLINE_X_INSET + (index / last) * span,
      y: SPARKLINE_BASE - (clamped / RATIO_MAX) * (SPARKLINE_BASE - SPARKLINE_TOP),
    };
    dots.push(view);
    current.push(view);
  });
  if (current.length > 1) segments.push(current);
  return { segments, dots };
}

/* ── 연령·성별 ── */

const AGE_BAR_MAX_HEIGHT = 40;
const AGE_BAR_MIN_HEIGHT = 2;
const TOP_AGE_COUNT = 2;

export interface AgeBarView {
  label: string;
  /** 막대 위 숫자(정수 %) */
  value: number;
  height: number;
  isTop: boolean;
}

/** 연령 구간 이름은 네이버 구간 그대로다(10대~60대 이상). 마지막 구간만 줄여 "60+"로 쓴다. */
export function ageBars(share: TrendShare): AgeBarView[] {
  const entries = Object.entries(share);
  const max = Math.max(0, ...entries.map(([, value]) => value));
  const top = new Set(
    [...entries]
      .sort((a, b) => b[1] - a[1])
      .slice(0, TOP_AGE_COUNT)
      .map(([label]) => label),
  );
  return entries.map(([label, value]) => ({
    label: label === '60대 이상' ? '60+' : label,
    value: Math.round(value),
    height:
      max > 0
        ? Math.max(AGE_BAR_MIN_HEIGHT, (value / max) * AGE_BAR_MAX_HEIGHT)
        : AGE_BAR_MIN_HEIGHT,
    isTop: top.has(label),
  }));
}

export interface GenderBarView {
  female: number;
  male: number;
  /** 막대에서 여성이 차지하는 폭(%) */
  femaleWidth: number;
}

export function genderBar(share: TrendShare): GenderBarView | null {
  const female = share['여'];
  const male = share['남'];
  if (female === undefined || male === undefined || female + male <= 0) return null;
  return { female, male, femaleWidth: (female / (female + male)) * 100 };
}

/* ── 가격 참고 ── */

export interface PriceTile {
  label: string;
  value: string;
}

export type PriceView =
  | {
      status: 'ok';
      caption: string;
      median: string;
      p25: string;
      p75: string;
      /** 막대 위 위치(%) */
      rangeLeft: number;
      rangeWidth: number;
      medianLeft: number;
      tiles: PriceTile[];
    }
  | { status: 'insufficient'; caption: string; message: string; tiles: PriceTile[] }
  | { status: 'unavailable'; caption: string; message: string };

// 25~75% 범위 양옆에 범위 폭의 0.6배씩 여백을 둔다(Figma 474:4523: 범위가 막대의 27.3%~72.7%).
const PRICE_SCALE_PADDING = 0.6;
const MIN_RANGE_WIDTH_PERCENT = 1;

function formatWon(value: number): string {
  return `${NUMBER_FORMATTER.format(value)}원`;
}

/** 계산 시점은 UTC 날짜가 아니라 Asia/Seoul 기준 날짜다(예: 2026-11-02T16:00:00Z → 11/03). */
function computedMonthDay(computedAt: string): string {
  return MONTH_DAY_FORMATTER.format(new Date(computedAt));
}

function priceTiles(stats: PriceStatsResponse): PriceTile[] {
  return [
    { label: '비교 상품', value: `${stats.sampleCount}개` },
    { label: '비교 기준', value: `100${stats.amountUnit}당` },
    { label: '계산 시점', value: computedMonthDay(stats.computedAt) },
  ];
}

const PRICE_UNAVAILABLE_MESSAGE =
  '가격 참고를 불러오지 못했어요. 테스트 가격은 다음 단계에서 기업이 직접 정해 주세요.';

export function priceView(stats: PriceStatsResponse | null, categoryName: string): PriceView {
  const caption = (unit: string) => `${categoryName} · ${unit}당 중앙값`;
  if (!stats) {
    return {
      status: 'unavailable',
      caption: '카테고리 가격 참고',
      message: PRICE_UNAVAILABLE_MESSAGE,
    };
  }
  const tiles = priceTiles(stats);
  if (stats.status === 'insufficient') {
    return {
      status: 'insufficient',
      caption: caption(`100${stats.amountUnit}`),
      message: `같은 세부 카테고리 기존 상품이 ${stats.sampleCount}개뿐이라 가격 참고를 계산할 수 없어요. 테스트 가격은 다음 단계에서 기업이 직접 정해 주세요.`,
      tiles,
    };
  }
  const iqr = stats.p75Price - stats.p25Price;
  const padding = iqr * PRICE_SCALE_PADDING;
  const min = stats.p25Price - padding;
  const total = iqr + padding * 2;
  const at = (value: number) => (total > 0 ? ((value - min) / total) * 100 : 50);
  return {
    status: 'ok',
    caption: caption(`100${stats.amountUnit}`),
    median: formatWon(stats.medianPrice),
    p25: `25% ${formatWon(stats.p25Price)}`,
    p75: `75% ${formatWon(stats.p75Price)}`,
    rangeLeft: at(stats.p25Price),
    rangeWidth: Math.max(MIN_RANGE_WIDTH_PERCENT, at(stats.p75Price) - at(stats.p25Price)),
    medianLeft: at(stats.medianPrice),
    tiles,
  };
}

/** 가격 참고 막대 아래 설명에 쓸 소분류 이름(분류 경로의 마지막). */
export function leafCategoryName(result: Pick<IdeaAnalysisResult, 'category'>): string {
  return result.category.path.at(-1) ?? '';
}
