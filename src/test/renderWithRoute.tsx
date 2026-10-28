import { render } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import App from '../App';
import { AuthProvider } from '../auth/AuthProvider';
import { createStaticAuthSource } from '../auth/staticAuthSource';
import type { AuthSource, AuthState } from '../auth/types';
import { LocationProbe } from './LocationProbe';

export { FROM_TEST_ID, LOCATION_TEST_ID } from './testIds';

export const TEST_AUTH_STATES = {
  loading: { status: 'loading' },
  anonymous: { status: 'anonymous' },
  consumerIncomplete: { status: 'authenticated', role: 'consumer', profileComplete: false },
  consumerComplete: { status: 'authenticated', role: 'consumer', profileComplete: true },
  company: { status: 'authenticated', role: 'company' },
  operator: { status: 'authenticated', role: 'operator' },
} as const satisfies Record<string, AuthState>;

/** 주어진 주소와 인증 공급자로 앱 라우트를 그린다. */
export function renderWithRouteSource(path: string, source: AuthSource) {
  return render(
    <AuthProvider source={source}>
      <MemoryRouter initialEntries={[path]}>
        <App />
        <LocationProbe />
      </MemoryRouter>
    </AuthProvider>,
  );
}

/** 주어진 주소와 고정 인증 상태로 앱 라우트를 그린다. */
export function renderWithRoute(path: string, authState: AuthState) {
  return renderWithRouteSource(path, createStaticAuthSource(authState));
}
