import React, { type ReactNode } from 'react';
import ReactDOM from 'react-dom/client';
import { BrowserRouter } from 'react-router';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import App from './App';
import { AuthProvider } from './auth/AuthProvider';
import { anonymousAuthSource } from './auth/staticAuthSource';
import type { AuthSource } from './auth/types';
import './index.css';

const queryClient = new QueryClient();

interface AuthSetup {
  source: AuthSource;
  devTools: ReactNode;
}

async function loadAuthSetup(): Promise<AuthSetup> {
  // __DEV_AUTH_MOCK_ENABLED__는 빌드 명령에서 항상 false로 치환되어 아래 동적 import가 번들에서 빠진다.
  // import.meta.env.DEV는 NODE_ENV에 따라 빌드에서도 true가 될 수 있어 단독 조건으로 쓰지 않는다.
  // src/auth/dev는 이곳의 동적 import로만 불러온다(정적 import는 ESLint가 막는다).
  if (__DEV_AUTH_MOCK_ENABLED__ && import.meta.env.DEV) {
    const { devAuthSource, DevAuthPanel } = await import('./auth/dev');
    return { source: devAuthSource, devTools: <DevAuthPanel /> };
  }
  return { source: anonymousAuthSource, devTools: null };
}

function render({ source, devTools }: AuthSetup) {
  ReactDOM.createRoot(document.getElementById('root')!).render(
    <React.StrictMode>
      <QueryClientProvider client={queryClient}>
        <AuthProvider source={source}>
          <BrowserRouter>
            <App />
          </BrowserRouter>
          {devTools}
        </AuthProvider>
      </QueryClientProvider>
    </React.StrictMode>,
  );
}

loadAuthSetup()
  .catch((error: unknown) => {
    console.error('[auth] 인증 공급자를 불러오지 못해 비로그인 상태로 시작합니다.', error);
    return { source: anonymousAuthSource, devTools: null };
  })
  .then(render);
