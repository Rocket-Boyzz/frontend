import type { ProductSummary } from '../components/shop/productTypes';
import { unexpectedResponseError } from './apiError';
import { getJson, postJson } from './client';
import { collectCursorPages, parseCursorPage } from './cursorPages';
import { isCount, isNonEmptyString, isRecord } from './metricsGuards';

/*
 * 상품 월드컵 소비자 데이터 접근(공통 ADR-070 제안, backend develop의 ADR consumer-world-cup-api·world-cup-ranking-api 기준).
 * 화면은 아래 WorldCupApi 인터페이스만 알고, worldCupApi는 /api/v1을 부르는 실제 구현이다(ROC-291. 이전 목업은 src/test/worldCupFake.ts로 옮겨 화면 테스트만 쓴다).
 *
 *   getWorldCups   GET  /world-cups?size&cursor            진행 중인 월드컵만. 닫힌 월드컵은 나오지 않는다. 항목마다 대표 상품 coverProducts(ROC-323)가 있다.
 *   getWorldCup    GET  /world-cups/{worldCupId}           진행 중이 아니면 404 WORLD_CUP_NOT_FOUND(없는 월드컵과 구분하지 않는다)
 *   submitResult   POST /world-cups/{worldCupId}/results   202 {saved, duplicates}. 닫힌 월드컵 409 WORLD_CUP_CLOSED
 *   getRanking     GET  /world-cups/{worldCupId}/ranking   닫힌 월드컵도 볼 수 있다. 없는 월드컵만 404
 * 소비자만 부를 수 있다(기업·운영자 403 CONSUMER_ONLY). 월드컵 화면에서는 impression을 보내지 않고, 결과는 POST /events로 보내지 않는다.
 * 월드컵은 기업만 만들어서 소비자 응답에는 만든 쪽(organizer)이 없다. 후보에는 브랜드·회사명·상품 유형이 없다(BR-003).
 * coverProducts는 목록 응답에만 있고 대진 조회(getWorldCup) 응답에는 없다. 그래서 목록 전용 타입(WorldCupListItem)으로 나누고 WorldCupDetail은 요구하지 않는다.
 * 오류 문구는 서버 message를 그대로 쓴다(getApiErrorMessage). 서버 message가 4xx 업무 오류를 사용자에게 보일 문장으로 준다.
 */

const WORLD_CUPS_PATH = '/world-cups';

/** 목록 한 쪽의 크기(서버 허용 1~100). 소비자 목록은 한 화면에 모두 그려서 가장 크게 받는다. */
const WORLD_CUPS_PAGE_SIZE = 100;
/**
 * 쪽 수 한도. 목록은 최신순이라 한도(1000개)를 넘으면 오류 대신 앞쪽까지만 보인다. 이미 받은 cursor가 되돌아오는 순환은 오류다.
 */
const WORLD_CUPS_PAGE_LIMIT = 10;

/** 목록 카드에 쓰는 월드컵 요약. */
export interface WorldCupSummary {
  id: string;
  title: string;
  /** 카드 설명. 소개를 쓰지 않았으면 빈 문자열이다. 소비자 목록 카드는 2줄 말줄임을 건다. */
  description: string;
  /** 후보 수이자 첫 라운드 이름("8강"의 8). 8강 고정이다. */
  roundSize: number;
}

/** 대결에 올라오는 후보 상품. 브랜드·회사명은 받지도 보이지도 않는다(BR-003). 상품 유형(테스트·기존) 구분도 하지 않는다. */
export type WorldCupCandidate = Pick<
  ProductSummary,
  'id' | 'name' | 'price' | 'unitLabel' | 'imageUrl'
>;

/**
 * 목록 카드에 보이는 대표 상품 한 건. id·이름·대표 이미지 주소만 받는다(backend WorldCupCoverProduct). 브랜드·회사명·상품 유형은 없다(BR-003).
 * imageUrl은 대표 이미지가 없으면 빈 문자열이다. 백엔드가 주는 것은 대표 이미지뿐이라 다른 상품 이미지로 대신 채우지 않고 화면이 자리표시를 그린다.
 */
export type WorldCupCoverProduct = Pick<WorldCupCandidate, 'id' | 'name' | 'imageUrl'>;

/**
 * 목록 카드 한 건. 목록 응답(GET /world-cups)에만 coverProducts가 있다.
 * 배열 순서가 곧 카드의 왼쪽·오른쪽이다(서버가 월드컵 id로 고정해 매번 같다). 화면에서 정렬하거나 섞지 않는다.
 * 후보가 2개 미만이면 있는 만큼(1개 또는 빈 배열), 배포 시차로 키가 없어도 빈 배열로 읽는다. 모양이 깨진 원소는 null로 두어 그 칸만 비우고 자리를 지킨다.
 * 3개 이상 와도 앞의 2개만 둔다.
 */
export interface WorldCupListItem extends WorldCupSummary {
  coverProducts: readonly (WorldCupCoverProduct | null)[];
}

/** 진행할 월드컵. candidates는 대진 순서대로이고 앞의 두 개가 첫 경기다. 순서는 요청할 때마다 새로 섞인다. */
export interface WorldCupDetail extends WorldCupSummary {
  candidates: WorldCupCandidate[];
}

/**
 * 한 판을 결승까지 마친 결과. 우승 상품 1건만 보낸다. 대결마다 보내지 않고, 중간에 그만둔 판은 보내지 않는다.
 * id는 브라우저가 만든 uuid로, 같은 id는 서버가 한 번만 저장한다.
 */
export interface WorldCupResult {
  id: string;
  winnerProductId: string;
  /** 판을 마친 시각. ISO 8601 UTC */
  occurredAt: string;
}

/** 결과 제출 응답(202). duplicates도 이미 저장됐다는 뜻이라 성공이다. */
export interface WorldCupResultReceipt {
  saved: string[];
  duplicates: string[];
}

/** 랭킹의 한 줄. 상품에는 브랜드·회사명·상품 유형이 없다(BR-003). */
export interface WorldCupRankingItem {
  rank: number;
  product: Pick<WorldCupCandidate, 'id' | 'name' | 'imageUrl'>;
  winCount: number;
  /** 우승 횟수 / 완료된 판 수를 %로 쓴 값. 소수 첫째 자리까지다. */
  winRate: number;
}

/** 월드컵 하나의 우승 랭킹. items는 후보 8개를 모두 담는다(0회 포함). 우승 횟수 내림차순, 같으면 상품 이름 순이다. */
export interface WorldCupRanking {
  /** 완료된 판 수(우승 결과가 기록된 수). */
  completedCount: number;
  items: WorldCupRankingItem[];
}

export interface WorldCupApi {
  /** 지금 참여할 수 있는(진행 중인) 월드컵. 없으면 빈 배열. */
  getWorldCups: (signal?: AbortSignal) => Promise<WorldCupListItem[]>;
  /** 월드컵 하나와 이번 판의 후보 대진. 없거나 내린 월드컵은 404 WORLD_CUP_NOT_FOUND ApiError. */
  getWorldCup: (worldCupId: string, signal?: AbortSignal) => Promise<WorldCupDetail>;
  /** 한 판의 우승 결과 제출. 실패해도 화면 진행은 멈추지 않는다(재시도·임시 큐는 worldCupResultDelivery). */
  submitResult: (worldCupId: string, result: WorldCupResult) => Promise<WorldCupResultReceipt>;
  /** 월드컵의 우승 랭킹. 없는 월드컵은 404 WORLD_CUP_NOT_FOUND ApiError. */
  getRanking: (worldCupId: string, signal?: AbortSignal) => Promise<WorldCupRanking>;
}

function worldCupPath(worldCupId: string): string {
  return `${WORLD_CUPS_PATH}/${encodeURIComponent(worldCupId)}`;
}

function isStringArray(value: unknown): value is string[] {
  return Array.isArray(value) && value.every((item) => typeof item === 'string');
}

function readSummary(value: unknown): WorldCupSummary | null {
  if (
    !isRecord(value) ||
    !isNonEmptyString(value.id) ||
    typeof value.title !== 'string' ||
    // 소개는 선택이라 없으면 null이다. 화면은 빈 문자열이면 소개를 그리지 않는다.
    (value.description !== null && typeof value.description !== 'string') ||
    !Number.isSafeInteger(value.roundSize)
  ) {
    return null;
  }
  return {
    id: value.id,
    title: value.title,
    description: value.description ?? '',
    roundSize: value.roundSize as number,
  };
}

/** 대표 이미지가 없는 상품은 주소가 비어 올 수 있다. 화면은 빈 문자열을 자리표시로 그린다. */
function readImageUrl(value: unknown): string {
  return typeof value === 'string' ? value : '';
}

/** 대표 상품 하나. id·이름이 문자열이 아니면 깨진 원소로 보고 null이다(칸만 비우고 월드컵 항목은 버리지 않는다). */
function readCoverProduct(value: unknown): WorldCupCoverProduct | null {
  if (!isRecord(value) || !isNonEmptyString(value.id) || typeof value.name !== 'string') {
    return null;
  }
  return { id: value.id, name: value.name, imageUrl: readImageUrl(value.imageUrl) };
}

/** 카드가 보이는 대표 상품 수. 서버도 2개를 주고, 더 오면 앞의 2개만 쓴다. */
const COVER_PRODUCT_COUNT = 2;

function readCoverProducts(value: unknown): (WorldCupCoverProduct | null)[] {
  if (!Array.isArray(value)) return [];
  return value.slice(0, COVER_PRODUCT_COUNT).map(readCoverProduct);
}

/** 목록 한 건. 기존 필드가 정상이면 coverProducts가 어떻게 와도 항목은 버리지 않는다(배포 시차 대비). */
function readListItem(value: unknown): WorldCupListItem | null {
  const summary = readSummary(value);
  if (!summary || !isRecord(value)) return null;
  return { ...summary, coverProducts: readCoverProducts(value.coverProducts) };
}

function readCandidate(value: unknown): WorldCupCandidate | null {
  if (
    !isRecord(value) ||
    !isNonEmptyString(value.id) ||
    typeof value.name !== 'string' ||
    // 금액은 원 단위 정수(api-convention).
    !Number.isInteger(value.price) ||
    typeof value.unitLabel !== 'string'
  ) {
    return null;
  }
  return {
    id: value.id,
    name: value.name,
    // Number.isInteger는 타입을 좁히지 않아 위에서 확인한 값을 숫자로 적는다.
    price: value.price as number,
    unitLabel: value.unitLabel,
    imageUrl: readImageUrl(value.imageUrl),
  };
}

function parseWorldCupDetail(data: unknown, status: number): WorldCupDetail {
  const summary = readSummary(data);
  if (!summary || !isRecord(data) || !Array.isArray(data.candidates)) {
    throw unexpectedResponseError(status);
  }
  const candidates: WorldCupCandidate[] = [];
  for (const value of data.candidates) {
    const candidate = readCandidate(value);
    if (!candidate) throw unexpectedResponseError(status);
    candidates.push(candidate);
  }
  // 후보 수가 8이 아닌 월드컵은 화면(WorldCupPlayContainer)이 "참여할 수 없는 월드컵"으로 안내한다. 여기서 거절하지 않는다.
  return { ...summary, candidates };
}

function parseResultReceipt(data: unknown, status: number): WorldCupResultReceipt {
  if (!isRecord(data) || !isStringArray(data.saved) || !isStringArray(data.duplicates)) {
    throw unexpectedResponseError(status);
  }
  return { saved: data.saved, duplicates: data.duplicates };
}

function readRankingItem(value: unknown): WorldCupRankingItem | null {
  if (
    !isRecord(value) ||
    !Number.isSafeInteger(value.rank) ||
    (value.rank as number) < 1 ||
    !isRecord(value.product) ||
    !isNonEmptyString(value.product.id) ||
    typeof value.product.name !== 'string' ||
    !isCount(value.winCount) ||
    // winRate는 서버가 계산한 퍼센트(JSON 숫자, 예: 37.5)다.
    typeof value.winRate !== 'number' ||
    !Number.isFinite(value.winRate) ||
    value.winRate < 0
  ) {
    return null;
  }
  return {
    rank: value.rank as number,
    product: {
      id: value.product.id,
      name: value.product.name,
      imageUrl: readImageUrl(value.product.imageUrl),
    },
    winCount: value.winCount,
    winRate: value.winRate,
  };
}

/**
 * 우승 랭킹 응답을 읽는다. 소비자(GET /world-cups/{id}/ranking)와 기업(GET /company/world-cups/{id}/ranking)이 같은 모양이다.
 * 순서(우승 횟수 내림차순, 같으면 상품 이름 순, 이름까지 같으면 id 순)와 rank(겹치지 않는 1~8 순번)는 서버가 정한 그대로 둔다.
 */
export function parseWorldCupRanking(data: unknown, status: number): WorldCupRanking {
  if (!isRecord(data) || !isCount(data.completedCount) || !Array.isArray(data.items)) {
    throw unexpectedResponseError(status);
  }
  const items: WorldCupRankingItem[] = [];
  for (const value of data.items) {
    const item = readRankingItem(value);
    if (!item) throw unexpectedResponseError(status);
    items.push(item);
  }
  return { completedCount: data.completedCount, items };
}

function listPath(cursor: string | undefined): string {
  const params = new URLSearchParams({ size: String(WORLD_CUPS_PAGE_SIZE) });
  if (cursor) params.set('cursor', cursor);
  return `${WORLD_CUPS_PATH}?${params.toString()}`;
}

/** 지금 화면이 쓰는 구현. /api/v1 월드컵 API를 부른다. 실패하면 ApiError를 던진다. */
export const worldCupApi: WorldCupApi = {
  getWorldCups: (signal) =>
    collectCursorPages(
      (cursor, pageSignal) =>
        getJson(listPath(cursor), (data, status) => parseCursorPage(data, status, readListItem), {
          signal: pageSignal,
        }),
      WORLD_CUPS_PAGE_LIMIT,
      signal,
      { truncateAtLimit: true },
    ),
  getWorldCup: (worldCupId, signal) =>
    getJson(worldCupPath(worldCupId), parseWorldCupDetail, { signal }),
  // 서버는 소비자·계정 상태·id 형식·중복·월드컵·후보 순으로 확인하고 202(saved 또는 duplicates)로 답한다. 둘 다 저장됐다는 뜻이다.
  submitResult: (worldCupId, { id, winnerProductId, occurredAt }) =>
    postJson(
      `${worldCupPath(worldCupId)}/results`,
      { id, winnerProductId, occurredAt },
      parseResultReceipt,
    ),
  getRanking: (worldCupId, signal) =>
    getJson(`${worldCupPath(worldCupId)}/ranking`, parseWorldCupRanking, { signal }),
};
