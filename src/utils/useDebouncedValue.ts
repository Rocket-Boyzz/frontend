import { useEffect, useState } from 'react';

/**
 * 값이 바뀐 뒤 delayMs 동안 더 바뀌지 않으면 그 값을 돌려준다. 처음 값은 기다리지 않고 바로 돌려준다.
 * 검색창에 입력하는 동안 요청이 몰리지 않게, 입력이 멈춘 뒤 마지막 값으로 한 번만 찾을 때 쓴다.
 */
export function useDebouncedValue<T>(value: T, delayMs: number): T {
  const [debounced, setDebounced] = useState(value);

  useEffect(() => {
    const timer = setTimeout(() => setDebounced(value), delayMs);
    return () => clearTimeout(timer);
  }, [value, delayMs]);

  return debounced;
}
