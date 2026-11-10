import { useEffect, useRef, useState } from 'react';

/**
 * 실패한 뒤 같은 상품·기간의 "다시 시도"를 막는 시간(사용자 결정 2026-11-10, 공통 ADR-062 제안).
 * 서버가 같은 상한을 건다. 화면은 먼저 막아 불필요한 요청을 줄인다.
 */
export const INSIGHT_RETRY_WAIT_MS = 30_000;

/**
 * 실패한 생성의 다시 시도 대기(ROC-64). 상품·기간 조합(jobKey)마다 실패한 때부터 30초 동안 기다리는 중으로 본다.
 * - 시각을 비교하지 않고 타이머가 풀 때까지 "기다리는 중" 목록에 둔다. 렌더가 시계를 읽지 않고, 가짜 타이머로 검증할 수 있다.
 * - 메모리(React 상태)에만 둔다. 새로고침하면 풀린다. 다른 조합을 봤다 돌아와도 그 조합의 남은 대기는 그대로다.
 * - 같은 조합이 다시 실패하면 그 시점부터 다시 센다.
 */
export function useRetryCooldown() {
  const [waiting, setWaiting] = useState<ReadonlySet<string>>(() => new Set());
  const timersRef = useRef(new Map<string, ReturnType<typeof setTimeout>>());

  useEffect(() => {
    const timers = timersRef.current;
    return () => {
      timers.forEach(clearTimeout);
      timers.clear();
    };
  }, []);

  /** 실패한 조합의 대기를 시작한다. */
  const start = (key: string) => {
    const timers = timersRef.current;
    const previous = timers.get(key);
    if (previous !== undefined) clearTimeout(previous);
    timers.set(
      key,
      setTimeout(() => {
        timers.delete(key);
        setWaiting((prev) => {
          const next = new Set(prev);
          next.delete(key);
          return next;
        });
      }, INSIGHT_RETRY_WAIT_MS),
    );
    setWaiting((prev) => new Set(prev).add(key));
  };

  return { isWaiting: (key: string) => waiting.has(key), start };
}
