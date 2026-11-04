import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render } from '@testing-library/react';
import { StrictMode } from 'react';
import { MemoryRouter, parsePath } from 'react-router';
import App from '../App';
import { AuthProvider } from '../auth/AuthProvider';
import { createStaticAuthSource } from '../auth/staticAuthSource';
import type { AuthSource, AuthState } from '../auth/types';
import { LocationProbe } from './LocationProbe';

export {
  FROM_TEST_ID,
  LOCATION_SEARCH_TEST_ID,
  LOCATION_STATE_TEST_ID,
  LOCATION_TEST_ID,
} from './testIds';

export const TEST_AUTH_STATES = {
  loading: { status: 'loading' },
  anonymous: { status: 'anonymous' },
  consumerIncomplete: { status: 'authenticated', role: 'consumer', profileComplete: false },
  consumerComplete: { status: 'authenticated', role: 'consumer', profileComplete: true },
  company: { status: 'authenticated', role: 'company' },
  operator: { status: 'authenticated', role: 'operator' },
} as const satisfies Record<string, AuthState>;

/** 테스트마다 새로 만드는 QueryClient. 실패한 요청을 다시 시도하지 않아 오류 상태를 바로 확인한다. */
export function createTestQueryClient() {
  return new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
}

interface RenderWithRouteOptions {
  /** main.tsx처럼 StrictMode로 감싼다. 개발 모드에서 effect가 두 번 실행되는 상황을 확인할 때 쓴다. */
  isStrictMode?: boolean;
  /** 처음 주소의 라우터 상태(다른 화면이 navigate로 넘긴 state). */
  locationState?: unknown;
  /** 캐시를 미리 채우거나 다시 조회를 일으킬 때 넘긴다. 없으면 새로 만든다. */
  queryClient?: QueryClient;
}

/** 주어진 주소와 인증 공급자로 앱 라우트를 그린다. */
export function renderWithRouteSource(
  path: string,
  source: AuthSource,
  {
    isStrictMode = false,
    locationState,
    queryClient = createTestQueryClient(),
  }: RenderWithRouteOptions = {},
) {
  const tree = (
    <QueryClientProvider client={queryClient}>
      <AuthProvider source={source}>
        <MemoryRouter initialEntries={[{ ...parsePath(path), state: locationState }]}>
          <App />
          <LocationProbe />
        </MemoryRouter>
      </AuthProvider>
    </QueryClientProvider>
  );
  return render(isStrictMode ? <StrictMode>{tree}</StrictMode> : tree);
}

/** 주어진 주소와 고정 인증 상태로 앱 라우트를 그린다. */
export function renderWithRoute(path: string, authState: AuthState) {
  return renderWithRouteSource(path, createStaticAuthSource(authState));
}
