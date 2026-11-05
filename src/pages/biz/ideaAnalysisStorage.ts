import type { CreateRoute } from './createFlow';
import type { IdeaAnalysisResult } from './ideaAnalysisTypes';
import { EMPTY_PRODUCT_CREATE_VALUES, type ProductCreateValues } from './productCreateForm';

/*
 * 1차 분석 결과·한 줄 소개 임시 저장·탭 전환 자동 보관은 브라우저(localStorage)에만 둔다
 * (공통 ADR-007·ADR-005, 서버 저장 없음. 저장소 ADR 2026-11-03-idea-analysis-storage-and-start-route).
 * 키 이름은 기존 키(naeil.auth.signupToken 등)처럼 `naeil.<영역>.<이름>`을 따른다.
 * 새 값이 이전 값을 덮어쓰고, 로그아웃·세션 만료·새 로그인 때 모두 지운다(clearIdeaAnalysisStorage).
 */
export const IDEA_ANALYSIS_STORAGE_KEY = 'naeil.biz.ideaAnalysis';
export const IDEA_DRAFT_STORAGE_KEY = 'naeil.biz.ideaDraft';
export const CREATE_ROUTE_DRAFT_STORAGE_KEY = 'naeil.biz.createRouteDraft';

/** 접근 자체가 예외를 던질 수 있다(사생활 보호 모드, 저장소 차단). */
type GetStorage = () => Storage;
const defaultStorage: GetStorage = () => window.localStorage;

export interface IdeaDraft {
  oneLiner: string;
  /** ISO 8601 UTC */
  savedAt: string;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

function isStringArray(value: unknown): value is string[] {
  return Array.isArray(value) && value.every((item) => typeof item === 'string');
}

/**
 * 가격 참고가 지금 필드(중앙값·25%·75% 값, ROC-179)인지 확인한다. 가격 통계를 받지 못한 결과는 null이다.
 * 평균 기준 필드(avgPrice 등)로 저장된 이전 결과는 화면에 숫자를 그릴 수 없어 없는 것으로 본다.
 */
function isIdeaPriceStats(value: unknown): boolean {
  if (value === null) return true;
  if (!isRecord(value)) return false;
  if (value.status === 'insufficient') return true;
  return (
    value.status === 'ok' &&
    typeof value.medianPrice === 'number' &&
    typeof value.p25Price === 'number' &&
    typeof value.p75Price === 'number'
  );
}

/** 트렌드 해석(ROC-195 이후 모양)인지 확인한다. 이전 모양(trends[])은 화면이 읽을 수 없어 없는 것으로 본다. */
function isIdeaTrend(value: unknown): boolean {
  return (
    isRecord(value) &&
    Array.isArray(value.cards) &&
    Array.isArray(value.facts) &&
    isRecord(value.interpretation) &&
    Array.isArray(value.interpretation.insights) &&
    isRecord(value.period)
  );
}

/** 저장된 값은 다른 버전 코드가 썼을 수 있어 화면이 쓰는 필드만 확인한다. */
function isIdeaAnalysisResult(value: unknown): value is IdeaAnalysisResult {
  if (!isRecord(value)) return false;
  const { category, priceStats, trend } = value;
  return (
    typeof value.oneLiner === 'string' &&
    isRecord(category) &&
    typeof category.id === 'number' &&
    isStringArray(category.path) &&
    Array.isArray(value.elements) &&
    isStringArray(value.keywords) &&
    isIdeaPriceStats(priceStats) &&
    (trend === undefined || isIdeaTrend(trend))
  );
}

function isIdeaDraft(value: unknown): value is IdeaDraft {
  return isRecord(value) && typeof value.oneLiner === 'string' && typeof value.savedAt === 'string';
}

function read<T>(key: string, isValid: (value: unknown) => value is T, getStorage: GetStorage) {
  try {
    const raw = getStorage().getItem(key);
    if (raw === null) return null;
    const value: unknown = JSON.parse(raw);
    return isValid(value) ? value : null;
  } catch (error) {
    console.warn(`[idea-analysis] ${key}를 읽지 못해 없는 것으로 봅니다.`, error);
    return null;
  }
}

/** 저장했으면 true. 실패해도 이번 화면 흐름은 메모리 값으로 이어 간다(새로고침하면 사라진다). */
function write(key: string, value: unknown, getStorage: GetStorage): boolean {
  try {
    getStorage().setItem(key, JSON.stringify(value));
    return true;
  } catch (error) {
    console.warn(`[idea-analysis] ${key}를 저장하지 못했습니다.`, error);
    return false;
  }
}

export function saveIdeaAnalysis(result: IdeaAnalysisResult, getStorage = defaultStorage) {
  write(IDEA_ANALYSIS_STORAGE_KEY, result, getStorage);
}

export function loadIdeaAnalysis(getStorage = defaultStorage): IdeaAnalysisResult | null {
  return read(IDEA_ANALYSIS_STORAGE_KEY, isIdeaAnalysisResult, getStorage);
}

/** 한 줄 소개를 임시 저장하고 저장 시각(ISO)을 돌려준다. 저장하지 못했으면 null(저장 안내를 띄우지 않는다). */
export function saveIdeaDraft(
  oneLiner: string,
  now: () => Date = () => new Date(),
  getStorage = defaultStorage,
): string | null {
  const savedAt = now().toISOString();
  const isSaved = write(
    IDEA_DRAFT_STORAGE_KEY,
    { oneLiner, savedAt } satisfies IdeaDraft,
    getStorage,
  );
  return isSaved ? savedAt : null;
}

export function loadIdeaDraft(getStorage = defaultStorage): IdeaDraft | null {
  return read(IDEA_DRAFT_STORAGE_KEY, isIdeaDraft, getStorage);
}

/**
 * 시작 방식 탭을 떠날 때 자동으로 담는 입력(사용자 결정 2026-11-03).
 * 사용자 조작 없이 브라우저에 남길 수 있는 텍스트·선택 값만 담는다. 이미지 파일은 담지 않는다.
 * 사용자가 누른 "임시 저장"(ideaDraft)과 섞이지 않게 따로 둔다.
 */
export interface CreateRouteDraft {
  /** SCR-017 한 줄 소개 */
  idea?: IdeaDraft;
  /** SCR-019 텍스트·선택 입력. 시작 방식별로 둔다. */
  product?: Partial<Record<CreateRoute, ProductCreateValues>>;
}

const PRODUCT_VALUE_FIELDS = Object.keys(EMPTY_PRODUCT_CREATE_VALUES) as Array<
  keyof ProductCreateValues
>;
const CREATE_ROUTES: readonly CreateRoute[] = ['idea', 'direct'];

/** 아는 칸의 문자열만 남기고 빠진 칸은 빈 값으로 채운다. */
export function toProductValues(value: unknown): ProductCreateValues | null {
  if (!isRecord(value)) return null;
  const values = { ...EMPTY_PRODUCT_CREATE_VALUES };
  for (const field of PRODUCT_VALUE_FIELDS) {
    const item = value[field];
    if (typeof item === 'string') values[field] = item;
  }
  return values;
}

function isCreateRouteDraft(value: unknown): value is Record<string, unknown> {
  return isRecord(value);
}

function readRouteSwitchDraft(getStorage: GetStorage): CreateRouteDraft {
  const raw = read(CREATE_ROUTE_DRAFT_STORAGE_KEY, isCreateRouteDraft, getStorage);
  if (!raw) return {};
  const draft: CreateRouteDraft = {};
  if (isIdeaDraft(raw.idea)) draft.idea = raw.idea;
  if (isRecord(raw.product)) {
    const product: Partial<Record<CreateRoute, ProductCreateValues>> = {};
    for (const route of CREATE_ROUTES) {
      const values = toProductValues(raw.product[route]);
      if (values) product[route] = values;
    }
    draft.product = product;
  }
  return draft;
}

/** 탭을 떠날 때 지금 입력을 담는다. 넘긴 것만 바꾸고 나머지 경로의 값은 그대로 둔다. 담았으면 true. */
export function saveRouteSwitchDraft(
  patch: { oneLiner?: string; product?: { route: CreateRoute; values: ProductCreateValues } },
  now: () => Date = () => new Date(),
  getStorage = defaultStorage,
): boolean {
  const draft = readRouteSwitchDraft(getStorage);
  if (patch.oneLiner !== undefined) {
    draft.idea = { oneLiner: patch.oneLiner, savedAt: now().toISOString() };
  }
  if (patch.product) {
    draft.product = { ...draft.product, [patch.product.route]: patch.product.values };
  }
  return write(CREATE_ROUTE_DRAFT_STORAGE_KEY, draft, getStorage);
}

/** 그 시작 방식으로 돌아올 때 SCR-019 입력을 꺼낸다. 꺼낸 값은 지운다(다시 떠나면 다시 담는다). */
export function takeProductRouteSwitchDraft(
  route: CreateRoute,
  getStorage = defaultStorage,
): ProductCreateValues | null {
  const draft = readRouteSwitchDraft(getStorage);
  const values = draft.product?.[route] ?? null;
  if (values) discardProductRouteSwitchDraft(route, getStorage);
  return values;
}

/** 그 시작 방식의 SCR-019 자동 보관을 버린다(1차 결과로 SCR-019를 새로 시작할 때). */
export function discardProductRouteSwitchDraft(route: CreateRoute, getStorage = defaultStorage) {
  const draft = readRouteSwitchDraft(getStorage);
  if (!draft.product?.[route]) return;
  const product = { ...draft.product };
  delete product[route];
  write(CREATE_ROUTE_DRAFT_STORAGE_KEY, { ...draft, product }, getStorage);
}

/** SCR-017 처음 한 줄 소개. 사용자 임시 저장과 탭 전환 자동 보관 중 나중에 담은 것을 쓴다. */
export function loadInitialOneLiner(getStorage = defaultStorage): string {
  const saved = loadIdeaDraft(getStorage);
  const kept = readRouteSwitchDraft(getStorage).idea;
  if (saved && kept)
    return Date.parse(kept.savedAt) > Date.parse(saved.savedAt) ? kept.oneLiner : saved.oneLiner;
  return (kept ?? saved)?.oneLiner ?? '';
}

/**
 * 1차 결과·임시 저장·탭 전환 자동 보관을 지운다. 로그아웃·세션 만료·새 로그인 때 부른다(사용자 결정 2026-11-03, main.tsx에서 등록).
 * 새로고침·앱 시작의 세션 복원 때는 부르지 않는다.
 * 같은 브라우저에서 다음에 로그인한 기업이 앞 기업의 분석 결과·입력을 보지 않게 하기 위해서다.
 */
export function clearIdeaAnalysisStorage(getStorage = defaultStorage) {
  try {
    const storage = getStorage();
    storage.removeItem(IDEA_ANALYSIS_STORAGE_KEY);
    storage.removeItem(IDEA_DRAFT_STORAGE_KEY);
    storage.removeItem(CREATE_ROUTE_DRAFT_STORAGE_KEY);
  } catch (error) {
    console.warn('[idea-analysis] 1차 분석 결과·입력 보관을 지우지 못했습니다.', error);
  }
}
