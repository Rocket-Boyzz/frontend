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
  // 배포 빌드에서는 import.meta.env.DEV가 false로 바뀌어 아래 동적 import가 번들에서 빠진다.
  if (import.meta.env.DEV && import.meta.env.VITE_DEV_AUTH_MOCK === 'true') {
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
