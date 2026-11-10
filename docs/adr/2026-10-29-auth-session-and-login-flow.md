# 가입·로그인 연동의 토큰 보관, 로그인 후 이동, 소셜 로그인 콜백 방식

- 상태: 확정
- 날짜: 2026-10-29
- 갱신: 2026-11-10 (ROC-245, 기업 가입 1단계 번호 확인)
- 범위: frontend
- 결정한 사람: 강태훈
- 관련: Jira ROC-27(후속 ROC-29·ROC-30)·ROC-245, 공통 ADR-008·ADR-009, backend ADR `2026-10-29-jwt-auth.md`·`2026-10-29-oauth-social-login.md`, 관련 ADR [인증 상태 인터페이스와 개발용 인증 Mock 분리](2026-10-29-auth-state-and-dev-mock.md)·[화면 접근 제어 정책](2026-10-29-access-control-policy.md)

## 배경

ROC-27은 기업 가입·로그인, 운영자 로그인, 소비자 소셜 로그인을 실제 `/api/v1`에 연결하고 계정 유형별로 경로를 나누는 작업이다.
백엔드는 accessToken(30분)을 응답 본문으로, refreshToken(14일)을 HttpOnly 쿠키(`Path=/api/v1/auth`)로 주고, 처음 온 소비자에게는 계정 대신 가입용 토큰(signupToken, 10분)만 준다. 소셜 로그인은 프론트가 제공자 인가 화면으로 보내고 돌아온 인가 코드를 백엔드에 넘기는 방식이며, state 생성·확인은 프론트 몫이다.
공통 ADR-008은 브라우저의 토큰 보관 위치와 갱신 방식을 정하지 않았다. ROC-21의 인증 상태 ADR은 실제 토큰 기반 `AuthSource`를 후속 Task(03-08, ROC-30)로 넘겼지만, 로그인 성공 뒤 상태를 바꾸려면 ROC-27에서 최소한의 보관 방식을 정해야 했다.
화면 흐름도의 SCR-003(소셜 모의 인증: 제공자가 준 닉네임·연령대·성별 확인)은 백엔드가 제공자에게서 고유 ID만 읽기로 확정하면서 보여 줄 데이터가 없어졌다.

## 결정

### 토큰 보관

- accessToken은 메모리(`src/auth/session.ts`의 모듈 변수)에만 둔다. localStorage·쿠키에 쓰지 않는다. 새로고침하면 비로그인으로 시작하며, 로그인 유지·갱신·만료·401 처리·로그아웃은 ROC-30에서 `signIn`·`clearSession`·`getSession` 경계로 붙인다.
- 세션은 `AuthSource`(`sessionAuthSource`)로 노출한다. Mock이 아닐 때 `main.tsx`가 `anonymousAuthSource` 대신 이것을 쓴다.
- signupToken은 sessionStorage 키 `naeil.auth.signupToken`에 만료 시각과 함께 둔다(10분). `signIn`·`clearSession`·만료된 값을 읽을 때 지운다. ROC-29는 `readSignupToken()`으로 읽어 `PUT /consumers/me/profile`의 `Authorization` 헤더에 직접 넣는다(요청 인터셉터는 이미 있는 `Authorization`을 덮어쓰지 않는다).
- 요청 인터셉터가 메모리의 accessToken을 `Authorization: Bearer`로 붙이고, refreshToken 쿠키를 받기 위해 모든 요청에 `withCredentials: true`를 켠다.
- `VITE_API_BASE_URL`이 비어 있으면 같은 출처의 상대 경로 `/api/v1`을 쓰고, 절대 주소가 있으면 `{주소}/api/v1`을 쓴다. 백엔드에 CORS 설정이 없으므로 로컬 개발은 값을 비우고 Vite 개발 서버 프록시(`/api` → `VITE_DEV_API_PROXY_TARGET`, 기본 `http://localhost:8080`)로 같은 출처처럼 부른다. 다른 출처의 백엔드를 절대 주소로 부르려면 백엔드 CORS(출처 명시 + `allowCredentials`)가 필요하다.

### 신규 소비자의 가입 진행 상태

- `POST /consumers/oauth/{provider}`가 `isNew: true`를 주면 accessToken 없이 `{ status: 'authenticated', role: 'consumer', profileComplete: false, isSignupPending: true }` 상태로 둔다. `JoinGuard`가 `/join`에 들여보내고, `RoleGuard`는 보호 화면을 `/join`으로 돌린다.
- `GuestOnlyGuard`는 이 상태를 비로그인처럼 다룬다. `/`·`/login`에 들어오면 `discardConsumerSignup()`으로 가입 진행 상태와 signupToken을 지운다(새로고침 뒤 남은 signupToken도 여기서 정리). `/biz/login`·`/admin/login`은 화면만 보여 준다.
- SCR-003(소셜 모의 인증 동의 화면)은 연결하지 않는다. 신규 소비자는 콜백에서 바로 `/join`으로 간다.

### 로그인 후 이동

- 로그인·가입 화면은 세션만 바꾸고 직접 이동하지 않는다. `GuestOnlyGuard`가 `resolvePostLoginPath`로 `state.from`(있으면) 또는 역할 홈(`ROLE_HOME_PATH`)으로 `replace` 이동한다. 돌아갈 경로는 같은 출처의 내부 경로만 허용한다(`isSafeInternalPath`).
- `/biz/signup`은 `GuestOnlyGuard` 밖에 둔다. 가입 성공(201)과 동시에 로그인 상태가 되는데 가드 안에 두면 완료 화면을 보여 주기 전에 역할 홈으로 보내 버린다. 로그인한 사용자를 돌려보내는 확인은 `BizSignupContainer`가 한다.

### 기업 가입

- 1단계 "사업자등록번호 확인"은 클라이언트 형식 검사(회사명 공백, 하이픈·공백 제거 후 숫자 10자리)를 통과하면 `POST /companies/bizno-check`(`{ name, bizRegNo }`, 회사명은 trim, 번호는 숫자만)를 부른다. 200이면 서버가 가린 번호(응답 `maskedBizRegNo`, 예 `123-45-*****`)를 2단계에 보인다. 오류는 `POST /companies`와 같은 칸 대응으로 1단계 칸 아래에 보이고, 1단계 칸에 대응하지 않는 오류(연결 실패 등)는 폼 위 안내로 보인다. 요청 중에는 다시 제출하지 않는다. (2026-11-10 ROC-245에서 변경. 이전에는 ROC-108 미착수로 형식 검사만 하고 서버를 부르지 않았다.)
- 2단계 `POST /companies`의 오류 코드를 입력칸에 연결하고, 회사 정보 오류(`COMPANY_NAME_REQUIRED`·`INVALID_BIZ_REG_NO`·`BIZ_REG_NO_TAKEN`)는 1단계로 되돌려 보여 준다. 1단계 확인 뒤 다른 사람이 같은 번호로 먼저 가입하는 경우에 대비해 유지한다. 코드로 칸을 못 찾으면 `details.fields[].field`로 연결한다.
- 중복 번호 안내는 서버 문구("이미 가입된 사업자등록번호입니다.")를 그대로 쓴다. Figma(188:3493)의 이전 문구("…기업 로그인을 이용하거나 운영자에게 문의해 주세요.")도 같은 날 서버 문구로 바꿨다. (2026-11-10 결정)

### 소셜 로그인 콜백

- 콜백 주소는 `/oauth/callback/:provider`(`ROUTES.consumerLoginCallback`), redirectUri는 `${window.location.origin}/oauth/callback/{provider}`다. backend `.env.example`이 세 제공자 개발 앱에 등록된 로컬 값으로 `http://localhost:5173/oauth/callback/{provider}`를 적어 두어 그 주소에 맞췄다. 가드 없이 렌더한다.
- 인가 요청마다 32바이트 난수 state를 만들어 sessionStorage 키 `naeil.auth.oauthPending`에 provider·redirectUri·돌아갈 경로와 함께 둔다. 콜백에서 꺼내자마자 지우고(1회용) provider·state가 다르거나 `code`가 없으면 백엔드를 부르지 않고 `/login`으로 보낸다.
- Google만 `scope=openid`를 보내고 카카오·네이버는 scope를 보내지 않는다. state는 제공자와 관계없이 항상 백엔드에 보낸다(백엔드는 네이버만 쓴다).
- 제공자 client ID는 `VITE_OAUTH_{KAKAO,NAVER,GOOGLE}_CLIENT_ID`로 받고, 비어 있으면 버튼을 눌렀을 때 준비 중 문구를 보인다.

### 오류 문구

- 4xx 업무 오류는 서버 `message`를 그대로 보인다. 연결 실패·시간 초과·5xx·형식 밖 응답은 "서버와 연결하지 못했어요. 잠시 후 다시 시도해 주세요."로 통일한다.
- 소셜 로그인의 400 `INVALID_INPUT`(인가 코드 거부·만료)은 서버 문구 대신 "소셜 로그인 정보가 만료되었어요. 처음부터 다시 시도해 주세요."를 쓴다.
- 로그인 빈칸은 서버를 부르지 않고 "아이디와 비밀번호를 입력해 주세요."를 보인다.

## 고려한 대안

- accessToken을 localStorage에 두기: XSS에 노출되는 기간이 길어지고 ROC-30의 갱신 방식(refresh 쿠키)과 겹친다. 메모리 보관 + refresh로 복원하는 쪽이 백엔드 ADR과 맞아 제외.
- 로그인 화면이 직접 `navigate`: 세션이 바뀌는 순간 `GuestOnlyGuard`가 먼저 역할 홈으로 보내 `state.from`이 사라질 수 있어 제외.
- 신규 소비자를 위한 새 `AuthState.status` 추가: `RoleGuard`·`JoinGuard`·기존 테스트를 모두 바꿔야 해 선택 필드 `isSignupPending`으로 대신했다.
- 백엔드가 제공자 콜백을 직접 받기: 백엔드 ADR이 STATELESS 구성과 맞지 않아 이미 제외한 방식이다.
- `vi.mock('../api/client')`로 테스트: baseURL·인터셉터·오류 변환이 검증되지 않아 axios 어댑터를 바꿔 끼우는 `src/test/mockApi.ts`를 썼다.
- 1단계에서 서버를 부르지 않고 가입 완료 때만 중복 확인: 아이디·비밀번호를 다 입력한 뒤에야 중복을 알게 되어 제외(QA TC-AUTH-005).

## 영향

- 바뀌는 것: `src/api/*`, `src/auth/session.ts`·`signupToken.ts`·`socialLogin.ts`, `src/routes/GuestOnlyGuard.tsx`·`postLoginPath.ts`·`paths.ts`, `src/pages/auth/*Container.tsx`·`OAuthCallbackPage.tsx`, `src/main.tsx`, `.env.example`, README.
- 다른 파트가 해야 할 것: 운영 환경의 프론트 출처로 `{프론트 출처}/oauth/callback/{provider}`를 백엔드 `OAUTH_ALLOWED_REDIRECT_URIS`와 제공자 콘솔에 등록(로컬 `localhost:5173` 값은 이미 등록돼 있음). 배포에서 프론트와 백엔드 출처가 다르면 백엔드 CORS(출처 명시 + `allowCredentials`) 또는 같은 출처 `/api`를 백엔드로 넘기는 리버스 프록시(infra)가 필요하다.
- 수정해야 할 문서: 화면 흐름도 SCR-003(소셜 모의 인증)과 2-1 소비자 진입 흐름. ADR-027(제안)의 "소셜 제공자 연령대를 5구간으로 바꾸는 규칙(ROC-27)"은 제공자 연령대를 받지 않으므로 실행할 수 없다. 소비자 로그인 화면(Figma SCR-002)의 "인증 결과를 흉내 내요" 안내 문구.
- 후속 작업: ROC-29(`/join` 저장, signupToken 사용), ROC-30(refresh로 복원, 401 응답 인터셉터, 로그아웃 이동, 운영자 로그아웃 Toast). `JoinPage.tsx`의 "처음으로를 눌러도 /join으로 되돌아온다" 주석은 더 이상 맞지 않는다.

## 확인 필요

- 콜백 주소와 토큰 보관 방식은 백엔드·제공자 콘솔 설정과 얽힌 팀 간 계약이다. 팀이 공통 결정으로 보면 Confluence 공통 ADR로 올리고 이 파일을 `대체됨`으로 바꾼다.
- 운영 환경의 실제 프론트 출처(redirectUri 값)와 배포 시 같은 출처 구성(리버스 프록시) 여부.
- 운영자 계정을 만드는 API·시드가 백엔드에 없다. 로컬 테스트는 DB에 직접 넣어야 한다.
- 모바일에서 제공자 앱을 거쳐 다른 브라우저·탭으로 돌아오면 sessionStorage가 없어 state 불일치가 난다. 허용할 제약인지, 다른 보관 방식이 필요한지.
- 백엔드 `details.fields[].reason`이 사용자용 문구인지. 아니면 칸 연결 시 `message`를 써야 한다.
- 실제 제공자 키·백엔드와의 OAuth 왕복은 아직 돌려보지 못했다.
