import { useLocation } from 'react-router';
import {
  FROM_TEST_ID,
  LOCATION_SEARCH_TEST_ID,
  LOCATION_STATE_TEST_ID,
  LOCATION_TEST_ID,
} from './testIds';

function readFromPathname(state: unknown): string {
  if (typeof state !== 'object' || state === null || !('from' in state)) return '';
  const { from } = state;
  if (typeof from !== 'object' || from === null || !('pathname' in from)) return '';
  return typeof from.pathname === 'string' ? from.pathname : '';
}

/** 테스트에서 현재 주소, 로그인 이동 시 넘긴 `from`, 라우터 상태를 확인하려고 그리는 요소. */
export function LocationProbe() {
  const location = useLocation();
  return (
    <>
      <output data-testid={LOCATION_TEST_ID}>{location.pathname}</output>
      <output data-testid={LOCATION_SEARCH_TEST_ID}>{location.search}</output>
      <output data-testid={FROM_TEST_ID}>{readFromPathname(location.state)}</output>
      <output data-testid={LOCATION_STATE_TEST_ID}>{JSON.stringify(location.state ?? null)}</output>
    </>
  );
}
