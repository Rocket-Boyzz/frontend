import { unexpectedResponseError } from './apiError';

/** 한 쪽 조회 결과. nextCursor가 null이면 마지막 쪽이다. */
export interface CursorPage<T> {
  items: T[];
  nextCursor: string | null;
}

/**
 * cursor 목록을 끝까지 받는다. nextCursor가 null이 될 때까지 받은 cursor를 그대로 보내 이어 받고 서버 순서를 지킨다.
 * 중간 쪽이 실패하면 받아 둔 쪽을 버리고 그 오류로 실패한다(일부 목록을 정상처럼 돌려주지 않는다).
 * 이미 받은 cursor가 되돌아오거나(순환) 쪽 수 한도에 닿고도 다음 쪽이 남아 있으면(끝나지 않는 목록, 잘린 목록)
 * UNEXPECTED_RESPONSE로 실패한다. 화면을 떠나 취소됐으면 다음 쪽을 부르지 않는다.
 */
export async function collectCursorPages<T>(
  fetchPage: (cursor: string | undefined, signal?: AbortSignal) => Promise<CursorPage<T>>,
  pageLimit: number,
  signal?: AbortSignal,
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
  throw unexpectedResponseError(200);
}
