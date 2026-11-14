import React, { type ReactNode } from 'react';
import ReactDOM from 'react-dom/client';
import { BrowserRouter, Route } from 'react-router';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { shouldRetryQuery } from './api/queryRetry';
import App from './App';
import { AuthProvider } from './auth/AuthProvider';
import { clearQueriesOnSignOut } from './auth/clearQueriesOnSignOut';
import { registerLoginProviderCleanup } from './auth/loginMethod';
import { restoreSession } from './auth/restoreSession';
import { sessionAuthSource } from './auth/session';
import { registerSignInCleanup } from './auth/signInCleanup';
import { registerSignOutCleanup } from './auth/signOutCleanup';
import { clearIdeaAnalysisStorage } from './pages/biz/ideaAnalysisStorage';
import { clearProductDraft } from './pages/biz/productDraftStorage';
import type { AuthSource } from './auth/types';
import { startWorldCupResultRetry } from './api/worldCupResultDelivery';
import { startEventTracker } from './events/trackEvent';
// 본문 글꼴 Noto Sans KR. Figma가 쓰는 Regular(400)·Bold(700)와, Medium(500)·Black(900)만 넣는다.
// 굵기별 CSS는 글자 범위(unicode-range)별 조각으로 나뉘어 있어, 브라우저는 화면에 쓰인 글자의 조각만 받는다.
// 900은 주문 카드의 "주문 완료"·"배송 출발" 장면(ROC-293)과 기업 온보딩(/biz, ROC-333)·소비자 랜딩(ROC-332)의 큰 제목에 쓰며, 그 글자가 보일 때만 조각을 받는다.
// 500은 소비자 랜딩(ROC-332)의 공감 문장 띠·보조 문구에 쓴다.
import '@fontsource/noto-sans-kr/400.css';
import '@fontsource/noto-sans-kr/500.css';
import '@fontsource/noto-sans-kr/700.css';
import '@fontsource/noto-sans-kr/900.css';
import './index.css';

// 4xx는 다시 보내지 않고 연결 실패·5xx만 제한해 다시 보낸다(ROC-32). 기본값(3회)이면 404 상품도 몇 초 뒤에야 안내가 나온다.
const queryClient = new QueryClient({ defaultOptions: { queries: { retry: shouldRetryQuery } } });

interface AuthSetup {
  source: AuthSource;
  devTools: ReactNode;
}

/**
 * 실제 로그인 상태(ROC-27). accessToken은 메모리에만 있어, 시작할 때 refreshToken 쿠키로 로그인 상태를 복원한다(ROC-30).
 * 복원이 끝날 때까지 상태는 loading이고 가드는 아무것도 그리지 않는다. Mock 인증일 때는 부르지 않는다.
 */
function createSessionAuthSetup(): AuthSetup {
  void restoreSession();
  return { source: sessionAuthSource, devTools: null };
}

async function loadAuthSetup(): Promise<AuthSetup> {
  // __DEV_AUTH_MOCK_ENABLED__는 빌드 명령에서 항상 false로 치환되어 아래 동적 import가 번들에서 빠진다.
  // import.meta.env.DEV는 NODE_ENV에 따라 빌드에서도 true가 될 수 있어 단독 조건으로 쓰지 않는다.
  // src/auth/dev는 이곳의 동적 import로만 불러온다(정적 import는 ESLint가 막는다).
  if (__DEV_AUTH_MOCK_ENABLED__ && import.meta.env.DEV) {
    const { devAuthSource, DevAuthPanel } = await import('./auth/dev');
    return { source: devAuthSource, devTools: <DevAuthPanel /> };
  }
  return createSessionAuthSetup();
}

async function loadDevRoutes(): Promise<ReactNode> {
  // __DEV_UI_PREVIEW_ENABLED__는 빌드 명령에서 항상 false로 치환되어 아래 동적 import와 미리보기 주소가 번들에서 빠진다.
  // import.meta.env.DEV 단독 조건을 쓰지 않는 이유는 loadAuthSetup과 같다.
  // src/components/ui/dev(컴포넌트)·src/pages/dev(화면 상태)는 이곳의 동적 import로만 불러온다(정적 import는 ESLint가 막는다).
  // 실패 처리도 조건 안에 둬서 미리보기 관련 문자열이 운영 번들에 남지 않게 한다.
  if (__DEV_UI_PREVIEW_ENABLED__ && import.meta.env.DEV) {
    try {
      const [{ UI_PREVIEW_PATH, UiPreviewPage }, { SCREEN_PREVIEW_PATH, ScreenPreviewPage }] =
        await Promise.all([import('./components/ui/dev'), import('./pages/dev')]);
      return (
        <>
          <Route path={UI_PREVIEW_PATH} element={<UiPreviewPage />} />
          <Route path={SCREEN_PREVIEW_PATH} element={<ScreenPreviewPage />} />
          <Route path={`${SCREEN_PREVIEW_PATH}/:stateId`} element={<ScreenPreviewPage />} />
        </>
      );
    } catch (error) {
      console.error('[dev] 미리보기를 불러오지 못했습니다.', error);
    }
  }
  return null;
}

function render({ source, devTools }: AuthSetup, devRoutes: ReactNode) {
  // 로그아웃·만료로 로그인 상태가 끝나면 조회 캐시를 비운다(ROC-32). 앱이 사는 동안 구독을 유지한다.
  clearQueriesOnSignOut(source, queryClient);
  // 로그아웃·세션 만료·새 로그인 때 브라우저에만 둔 1차 분석 결과·입력 보관을 지운다(ROC-41).
  // 새로고침·앱 시작의 세션 복원 때는 지우지 않는다.
  registerSignOutCleanup(clearIdeaAnalysisStorage);
  registerSignInCleanup(clearIdeaAnalysisStorage);
  // 마이페이지 로그인 방식 표시용으로 기억한 소셜 제공자(ROC-39)는 로그아웃·세션 만료 때 지운다. 새 로그인 때는 지우지 않는다.
  registerLoginProviderCleanup();
  // SCR-019 임시 저장(ROC-44)도 같은 때에 지운다.
  registerSignOutCleanup(clearProductDraft);
  registerSignInCleanup(clearProductDraft);
  // 보내지 못한 행동 이벤트를 소비자 로그인·연결 복구·탭 닫힘 때 다시 보낸다(ROC-52).
  // 큐 주인은 요청 토큰과 같은 실제 세션으로 정하므로 Mock 인증 공급자가 아니라 세션 상태를 구독한다.
  startEventTracker();
  startWorldCupResultRetry();
  ReactDOM.createRoot(document.getElementById('root')!).render(
    <React.StrictMode>
      <QueryClientProvider client={queryClient}>
        <AuthProvider source={source}>
          <BrowserRouter>
            <App devRoutes={devRoutes} />
          </BrowserRouter>
          {devTools}
        </AuthProvider>
      </QueryClientProvider>
    </React.StrictMode>,
  );
}

const authSetupPromise = loadAuthSetup().catch((error: unknown): AuthSetup => {
  console.error('[auth] Mock 인증 공급자를 불러오지 못해 실제 로그인 상태로 시작합니다.', error);
  return createSessionAuthSetup();
});

Promise.all([authSetupPromise, loadDevRoutes()]).then(([authSetup, devRoutes]) =>
  render(authSetup, devRoutes),
);
