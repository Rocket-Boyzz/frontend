import { unexpectedResponseError } from './apiError';
import { isRecord } from './metricsGuards';

/** 한 쪽 조회 결과. nextCursor가 null이면 마지막 쪽이다. */
export interface CursorPage<T> {
  items: T[];
  nextCursor: string | null;
}

/**
 * `{ items, nextCursor }` 응답을 읽는다. 항목 하나라도 모양이 다르면 일부만 보이지 않게 쪽 전체를 형식 오류(UNEXPECTED_RESPONSE)로 본다.
 * nextCursor 키가 없거나 문자열·null이 아니어도 형식 오류다(자사 상품·등록 건 목록과 같은 엄격도).
 * 빈 문자열 cursor는 마지막 쪽으로 본다(그대로 보내면 서버가 생략으로 읽어 첫 쪽이 다시 온다).
 */
export function parseCursorPage<T>(
  data: unknown,
  status: number,
  readItem: (value: unknown) => T | null,
): CursorPage<T> {
  if (!isRecord(data) || !Array.isArray(data.items) || !('nextCursor' in data)) {
    throw unexpectedResponseError(status);
  }
  const { nextCursor } = data;
  if (nextCursor !== null && typeof nextCursor !== 'string') throw unexpectedResponseError(status);
  const items: T[] = [];
  for (const value of data.items) {
    const item = readItem(value);
    if (item === null) throw unexpectedResponseError(status);
    items.push(item);
  }
  return { items, nextCursor: nextCursor ? nextCursor : null };
}

/**
 * cursor 목록을 끝까지 받는다. nextCursor가 null이 될 때까지 받은 cursor를 그대로 보내 이어 받고 서버 순서를 지킨다.
 * 중간 쪽이 실패하면 받아 둔 쪽을 버리고 그 오류로 실패한다(일부 목록을 정상처럼 돌려주지 않는다).
 * 이미 받은 cursor가 되돌아오거나(순환) 쪽 수 한도에 닿고도 다음 쪽이 남아 있으면(끝나지 않는 목록, 잘린 목록)
 * UNEXPECTED_RESPONSE로 실패한다. 화면을 떠나 취소됐으면 다음 쪽을 부르지 않는다.
 * truncateAtLimit이면 쪽 수 한도에 닿고도 다음 쪽이 남았을 때 오류 대신 받은 앞쪽까지만 돌려준다(최신순 목록에서 오래된 쪽을 자를 때).
 * 순환(이미 받은 cursor가 되돌아옴)은 이 옵션과 상관없이 오류다.
 */
export async function collectCursorPages<T>(
  fetchPage: (cursor: string | undefined, signal?: AbortSignal) => Promise<CursorPage<T>>,
  pageLimit: number,
  signal?: AbortSignal,
  { truncateAtLimit = false }: { truncateAtLimit?: boolean } = {},
): Promise<T[]> {
  const items: T[] = [];
  const seenCursors = new Set<string>();
  let cursor: string | undefined;
  for (let page = 0; page < pageLimit; page += 1) {
    signal?.throwIfAborted();
    const result = await fetchPage(cursor, signal);
    items.push(...result.items);
    if (result.nextCursor === null) return items;
    if (seenCursors.has(result.nextCursor)) throw unexpectedResponseError(200);
    seenCursors.add(result.nextCursor);
    cursor = result.nextCursor;
  }
  if (truncateAtLimit) return items;
  throw unexpectedResponseError(200);
}
