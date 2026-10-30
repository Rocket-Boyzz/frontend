# 로그인 유지(복원)·만료 처리·로그아웃 이동 방식

- 상태: 확정
- 날짜: 2026-10-30
- 범위: frontend
- 결정한 사람: 강태훈
- 관련: Jira ROC-30(선행 ROC-27, 후속 ROC-29), 공통 ADR-008·ADR-009, backend ADR `2026-10-29-jwt-auth.md`, 관련 ADR [가입·로그인 연동의 토큰 보관, 로그인 후 이동, 소셜 로그인 콜백 방식](2026-10-29-auth-session-and-login-flow.md)·[화면 접근 제어 정책](2026-10-29-access-control-policy.md)·[인증 상태 인터페이스와 개발용 인증 Mock 분리](2026-10-29-auth-state-and-dev-mock.md)

## 배경

ROC-27은 accessToken을 메모리에만 두어 새로고침하면 비로그인으로 시작했다. ROC-30은 로그인 유지·만료·접근 제한·로그아웃을 연결해야 했다.
백엔드는 refreshToken을 HttpOnly 쿠키(Path=`/api/v1/auth`, 14일)로 주고 `POST /auth/refresh`로 accessToken(30분)만 다시 준다. 갱신 거절은 401 `UNAUTHORIZED`, 정지 기업 403 `ACCOUNT_SUSPENDED`, 탈퇴 소비자 403 `ACCOUNT_WITHDRAWN`이다. `POST /auth/logout`은 쿠키만 지우고 204다.
소비자는 `GET /consumers/me`로 닉네임·profileComplete를 받을 수 있지만 기업·운영자용 `/me` API는 없다. 쿠키만으로는 역할을 알 수 없다.
ROC-21 접근 제어 ADR은 로그아웃 후 이동(소비자·기업 `/`, 운영자 `/admin/login`)과 `state.from` 복귀, 401 처리를 이 Task(03-08)로 넘겼다.

## 결정

### 새로고침 복원

- 세션의 초기 상태는 `loading`이다. 앱 시작 시(Mock이 아닐 때만) `POST /auth/refresh`를 한 번 부른다(`src/auth/restoreSession.ts`).
- 성공하면 accessToken의 JWT payload(`sub`·`role`·`exp`, `typ: "access"`)를 base64url 디코드해 역할과 계정 id를 정한다. 서명은 검증하지 않는다. 역할은 화면 분기에만 쓰고 권한 확인은 서버가 한다(`src/auth/accessToken.ts`).
- 소비자는 이어서 `GET /consumers/me`로 닉네임·profileComplete를 채운다. 기업·운영자는 `/me` API가 없어 JWT의 역할·id만으로 로그인 상태가 되고 이름 요약은 비어 있다(`RestorableSummary`).
- 복원 전체(갱신 + 내 정보)에 5초 상한을 둔다. 넘기면 진행 중인 요청을 취소하고 비로그인으로 확정한다. 가드는 `loading` 동안 아무것도 그리지 않는다.
- 복원 실패(401·403·네트워크·상한 초과)는 문구 없이 비로그인으로 확정한다. 앱 시작 시점에는 사용자가 아무 행동도 하지 않았고, 정지·탈퇴 문구는 다음 로그인 시도에서 서버가 다시 준다.
- 복원이 끝나기 전에 OAuth 콜백이나 기업 가입이 먼저 로그인하면 복원 결과로 덮어쓰지 않는다. 복원 실패 시 남은 signupToken은 지우지 않고 ROC-27의 `GuestOnlyGuard` 정리에 맡긴다.

### 만료 처리(401 → 갱신 → 재시도)

- `apiClient` 응답 인터셉터가 401을 받으면 `POST /auth/refresh`를 한 번 부르고, 성공하면 새 accessToken을 저장한 뒤 원래 요청을 1회 재시도한다. 동시에 난 401은 같은 갱신 Promise를 공유하고, 다른 요청이 이미 갱신했으면 그 토큰으로 바로 재시도한다(`src/api/sessionAuth.ts`).
- 재시도 대상은 인터셉터가 세션 토큰을 붙인 요청뿐이다(`config.sessionAccessToken` 표시). 비회원 요청과 `Authorization`을 직접 넣은 요청(ROC-29 signupToken)은 자연히 제외되고, `/auth/refresh`·`/auth/logout`은 경로로, 이미 재시도한 요청은 `isAuthRetry`로 제외한다.
- 갱신이 401·403이면 세션을 비운다. 갱신이 네트워크 오류·5xx·형식 밖 응답이면 세션을 유지하고 원래 401을 그대로 돌려준다.
- 갱신을 기다리는 사이 로그아웃하거나 다른 계정으로 로그인했으면 그 갱신 결과로 세션을 바꾸지 않는다.
- 세션이 만료로 비워질 때 403 `ACCOUNT_SUSPENDED`·`ACCOUNT_WITHDRAWN`이면 서버 `message`를 해당 역할의 로그인 화면에 보인다. 다른 401·403은 문구 없이 로그인 화면으로만 보낸다.

### 로그아웃

- `POST /auth/logout`을 한 번만 보내고(진행 중이면 공유), 실패해도 세션을 비운다. 실패 시 오류 코드만 `console.warn`에 남긴다(`src/auth/logout.ts`).
- 이동: 소비자·기업 → `/`, 운영자 → `/admin/login`(`ROLE_LOGOUT_PATH`). 모두 `replace`.
- 로그아웃 Toast: 모든 역할이 라우터 상태 `{ loggedOut: true }`를 받는다. 랜딩(`LandingContainer`)은 소비자·기업에게 "로그아웃했어요 · 다음에 또 만나요"(Figma 201:3795), 운영자 로그인(`AdminLoginContainer`)은 "로그아웃했어요"를 한 번 보이고 history 상태를 지운다(`useLoginNotice`).
- 헤더 연결: 소비자 헤더는 기존 `onLogout`·`nickname`에 연결한다. 기업·운영자 헤더(`AppHeader`)에는 `HeaderLogoutButton`을 `extra` 슬롯에 넣는다(Figma SCR-016 30:109·SCR-025 141:111, Body/Small 13px·`#56617a`). Figma의 util 줄 구조와 위치가 다른 것은 헤더 퍼블리싱이 각 화면 Task 범위이기 때문이다.

### 로그아웃·만료 뒤 이동은 가드가 한다

- 로그아웃 버튼이나 인터셉터는 `navigate`하지 않는다. `clearSession({ role, reason: 'logout' | 'expired', message? })`로 이유를 세션 상태(`AuthState.anonymous.signOut`)에 남기고, 비로그인이 되면 `SignedOutRedirect`가 이유에 따라 이동한다. 로그아웃이면 `ROLE_LOGOUT_PATH`, 만료면 화면 주인 역할의 로그인 화면(`state.from`과 함께). `GuestOnlyGuard`가 랜딩·로그인 화면에 들어오면 이유를 지운다.
- 이유: 세션을 비우면 `useSyncExternalStore` 구독자가 즉시 다시 그려지는데 react-router의 `navigate`는 transition으로 늦게 반영된다. "clearSession 뒤 navigate"로 하면 `RoleGuard`가 옛 주소 기준으로 로그인 화면으로 먼저 보내 Toast용 상태와 `from`이 사라진다(react-router 7.18에서 확인).

### 접근 제한 BDD

- `src/features/auth.feature`의 TC-AUTH-006 FE 시나리오 2개는 ROC-21의 `RoleGuard`·SCR-034가 이미 충족하므로 구현 변경 없이 `@todo`를 지우고 연결 코드만 썼다. 화면 이름 매핑(기업 대시보드 `/biz/admin`, 운영자 요청 목록 `/admin`, 장보기 `/shop`)은 연결 코드에 둔다.

## 고려한 대안

- 기업·운영자 복원을 위해 `/me` API 추가 요청: 백엔드 변경이 필요하고 이름 요약 없이도 역할 분기와 로그인 유지는 가능해 이번에는 JWT만으로 처리했다.
- JWT 서명을 프론트에서 검증: 공개 키 배포가 필요하고, 역할은 화면 분기에만 쓰며 서버가 다시 확인하므로 하지 않았다.
- 복원 실패 403에 문구 표시: 어떤 역할의 로그인 화면에 보여야 할지 쿠키만으로는 알 수 없어 제외했다.
- 전체 새로고침(`location.assign`)으로 로그아웃 이동: Toast용 라우터 상태를 넘길 수 없어 제외했다.
- 401 재시도 대상을 경로 목록으로 관리: API가 늘 때마다 목록을 고쳐야 하고 signupToken 요청을 구분하기 어려워 요청 표시 방식으로 했다.
- 로그아웃 시 TanStack Query 캐시 정리: 지금은 `useQuery` 사용처가 없어 넣지 않았다. 첫 조회 화면 작업에서 `queryClient.clear()`를 함께 넣는다.

## 영향

- 바뀌는 것: `src/auth/session.ts`(초기 `loading`, `finishSessionRestore`, `replaceAccessToken`, `clearSession(signOut?)`, `dismissSignOut`), `src/auth/restoreSession.ts`·`accessToken.ts`·`logout.ts`, `src/api/sessionAuth.ts`·`refreshResponse.ts`·`auth.ts`·`client.ts`, `src/routes/SignedOutRedirect.tsx`·`rolePaths.ts`·가드 3종, `src/pages/auth/useLoginNotice.ts`·로그인 컨테이너 3종, `src/pages/landing/LandingContainer.tsx`, `src/layouts/HeaderLogoutButton.tsx`·레이아웃, `src/main.tsx`, README.
- 테스트: 세션이 `loading`에서 시작하므로 세션을 쓰는 테스트는 `beforeEach(clearSession)`으로 비로그인에서 시작한다.
- 후속 작업: ROC-29(가입 완료 후 `signIn`), 첫 조회 화면(로그아웃 시 Query 캐시 정리), 마이페이지(소비자 모바일 헤더 로그아웃 진입점), 기업·운영자 헤더 퍼블리싱(로그아웃 위치를 Figma util 줄로).
- 다른 파트: 로그아웃 요청이 네트워크 문제로 실패하면 쿠키가 남아 다음 시작 때 다시 로그인 상태로 복원될 수 있다. 서버에 무효화 상태가 없다는 ADR-008의 결과다.

## 확인 필요

- 기업·운영자 이름을 복원 뒤 헤더에 보여 주려면 `/me`류 API가 필요하다. 필요 여부를 백엔드와 정한다.
- 복원 상한 5초와 가드가 `loading` 동안 빈 화면을 두는 정책. 공개 화면(랜딩)까지 비는 시간이 길면 로딩 표시를 넣을지.
- 소비자 로그아웃·실제 401 → 갱신 → 재시도는 브라우저에서 확인하지 못했다(ROC-29 전이라 소비자 로그인 상태를 만들 수 없고, 보호 API를 쓰는 화면이 아직 없다). 테스트로만 확인했다.
