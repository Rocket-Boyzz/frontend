/**
 * 노출(impression) 보낸 기록(ROC-76, ADR 2026-11-04). 같은 계정이 같은 화면의 같은 목록 조건에서 이미 보낸 상품을 다시 세지 않게 한다.
 *
 * - 키는 계정 + 화면 이름 + 목록 조건이고, 값은 그 조건에서 보낸 productId 목록이다. 상품마다 키를 두지 않고 조건 하나에 키 하나를 둬서,
 *   목록 20건을 한 번 읽고 한 번 쓴다.
 * - sessionStorage에 두므로 새로고침·다시 그리기·창 포커스 refetch·StrictMode 이중 실행으로는 다시 세지 않고, 탭을 닫았다 열면 다시 센다.
 * - 계정을 키에 넣는다. 같은 탭에서 계정을 바꿔 로그인했을 때 앞 계정이 보낸 노출 때문에 새 계정의 노출이 빠지면 안 된다.
 * - sessionStorage에 접근하거나 쓸 수 없으면(사생활 보호 모드, 용량 초과) 메모리 기록으로 대신한다. 이때는 새로고침하면 다시 센다.
 */
export const IMPRESSION_RECORD_KEY_PREFIX = 'rocket.impressionRecord.v1:';

/** 보낸 기록의 범위. 이 셋이 같으면 같은 목록으로 본다. */
export interface ImpressionScope {
  consumerId: string;
  /** 화면 이름. 예: 'shop', 'home'. 서버로 보내지 않고 이 기록의 키에만 쓴다. */
  screen: string;
  /** 목록 조건. toConditionKey로 만든 문자열. */
  condition: string;
}

export interface ImpressionRecord {
  /** 아직 보내지 않은 상품 id만 돌려준다(중복 id는 한 번만, 들어온 순서 유지). */
  filterUnsent(scope: ImpressionScope, productIds: readonly string[]): string[];
  /** 보낸 것으로 기록한다. 소비자가 아니어서 이벤트가 만들어지지 않았다면 부르지 않는다. */
  markSent(scope: ImpressionScope, productIds: readonly string[]): void;
}

interface ImpressionRecordOptions {
  /** 접근 자체가 예외를 던질 수 있다(사생활 보호 모드, 저장소 차단). */
  getStorage?: () => Storage;
}

type ConditionValue = string | number | boolean | null | undefined;

/**
 * 목록 조건을 키로 쓸 문자열로 만든다. 속성 순서와 상관없이 같은 조건이면 같은 문자열이다.
 * 값이 없는 조건(null)과 빈 문자열은 구분한다.
 */
export function toConditionKey(condition: Readonly<Record<string, ConditionValue>>): string {
  const entries = Object.keys(condition)
    .sort()
    .map((name) => [name, condition[name] ?? null]);
  return JSON.stringify(entries);
}

function storageKey({ consumerId, screen, condition }: ImpressionScope): string {
  return `${IMPRESSION_RECORD_KEY_PREFIX}${consumerId}:${screen}:${condition}`;
}

function parseIds(raw: string | null): Set<string> {
  if (raw === null) return new Set();
  try {
    const value: unknown = JSON.parse(raw);
    if (Array.isArray(value)) {
      return new Set(value.filter((id): id is string => typeof id === 'string'));
    }
  } catch {
    // 깨진 값은 기록 없음으로 보고, 다음 markSent가 새 값으로 덮어쓴다.
  }
  return new Set();
}

export function createImpressionRecord({
  getStorage = () => window.sessionStorage,
}: ImpressionRecordOptions = {}): ImpressionRecord {
  /** 저장소에 적지 못한 기록. 이 페이지가 살아 있는 동안만 쓴다(저장소를 쓸 수 있으면 비어 있다). */
  const memory = new Map<string, Set<string>>();
  let hasWarned = false;

  function warnOnce(error: unknown) {
    if (hasWarned) return;
    hasWarned = true;
    console.warn(
      '[events] 노출 기록을 저장소에 두지 못해 메모리에 둡니다.',
      error instanceof Error ? error.name : typeof error,
    );
  }

  function readStored(key: string): Set<string> {
    try {
      return parseIds(getStorage().getItem(key));
    } catch (error) {
      warnOnce(error);
      return new Set();
    }
  }

  function sentIds(key: string): Set<string> {
    return new Set([...readStored(key), ...(memory.get(key) ?? [])]);
  }

  return {
    filterUnsent(scope, productIds) {
      const sent = sentIds(storageKey(scope));
      return [...new Set(productIds)].filter((id) => !sent.has(id));
    },
    markSent(scope, productIds) {
      if (productIds.length === 0) return;
      const key = storageKey(scope);
      const sent = sentIds(key);
      productIds.forEach((id) => sent.add(id));
      try {
        getStorage().setItem(key, JSON.stringify([...sent]));
        memory.delete(key);
      } catch (error) {
        warnOnce(error);
        memory.set(key, sent);
      }
    },
  };
}

/** 앱 전체에 하나인 보낸 기록. */
export const impressionRecord = createImpressionRecord();
