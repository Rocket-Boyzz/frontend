import type { IdeaAnalysisResult } from './ideaAnalysisTypes';

/*
 * 1차 분석 결과와 한 줄 소개 임시 저장은 브라우저(localStorage)에만 둔다(공통 ADR-007·ADR-005, 서버 저장 없음).
 * 키 이름은 기존 키(naeil.auth.signupToken 등)처럼 `naeil.<영역>.<이름>`을 따른다.
 * 보관 기간·삭제 시점은 문서에 없어, 새 분석·새 임시 저장이 이전 값을 덮어쓰는 것만 한다(확인 필요).
 */
export const IDEA_ANALYSIS_STORAGE_KEY = 'naeil.biz.ideaAnalysis';
export const IDEA_DRAFT_STORAGE_KEY = 'naeil.biz.ideaDraft';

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

/** 저장된 값은 다른 버전 코드가 썼을 수 있어 화면이 쓰는 필드만 확인한다. */
function isIdeaAnalysisResult(value: unknown): value is IdeaAnalysisResult {
  if (!isRecord(value)) return false;
  const { category, priceStats } = value;
  return (
    typeof value.oneLiner === 'string' &&
    typeof value.traceId === 'string' &&
    isRecord(category) &&
    typeof category.id === 'number' &&
    isStringArray(category.path) &&
    isStringArray(value.keywords) &&
    isRecord(priceStats) &&
    (priceStats.status === 'ok' || priceStats.status === 'insufficient') &&
    Array.isArray(value.trends)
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

function write(key: string, value: unknown, getStorage: GetStorage) {
  try {
    getStorage().setItem(key, JSON.stringify(value));
  } catch (error) {
    // 저장하지 못해도 이번 화면 흐름은 메모리 값으로 이어 간다. 새로고침하면 사라진다.
    console.warn(`[idea-analysis] ${key}를 저장하지 못했습니다.`, error);
  }
}

export function saveIdeaAnalysis(result: IdeaAnalysisResult, getStorage = defaultStorage) {
  write(IDEA_ANALYSIS_STORAGE_KEY, result, getStorage);
}

export function loadIdeaAnalysis(getStorage = defaultStorage): IdeaAnalysisResult | null {
  return read(IDEA_ANALYSIS_STORAGE_KEY, isIdeaAnalysisResult, getStorage);
}

/** 한 줄 소개를 임시 저장하고 저장 시각(ISO)을 돌려준다. */
export function saveIdeaDraft(
  oneLiner: string,
  now: () => Date = () => new Date(),
  getStorage = defaultStorage,
): string {
  const savedAt = now().toISOString();
  write(IDEA_DRAFT_STORAGE_KEY, { oneLiner, savedAt } satisfies IdeaDraft, getStorage);
  return savedAt;
}

export function loadIdeaDraft(getStorage = defaultStorage): IdeaDraft | null {
  return read(IDEA_DRAFT_STORAGE_KEY, isIdeaDraft, getStorage);
}

/**
 * 1차 결과·임시 저장을 지운다. 로그아웃하면 부른다(사용자 결정 2026-11-03, main.tsx에서 등록).
 * 같은 브라우저에서 다음에 로그인한 기업이 앞 기업의 분석 결과·한 줄 소개를 보지 않게 하기 위해서다.
 */
export function clearIdeaAnalysisStorage(getStorage = defaultStorage) {
  try {
    const storage = getStorage();
    storage.removeItem(IDEA_ANALYSIS_STORAGE_KEY);
    storage.removeItem(IDEA_DRAFT_STORAGE_KEY);
  } catch (error) {
    console.warn('[idea-analysis] 1차 분석 결과·임시 저장을 지우지 못했습니다.', error);
  }
}
