# 마이페이지 로그인 방식은 로그인할 때 고른 소셜 제공자를 브라우저에 기억해 표시한다

- 상태: 확정
- 날짜: 2026-11-05
- 범위: frontend
- 결정한 사람: 강태훈
- 관련: Jira ROC-39, Figma SCR-011 프로필 카드(108:1264·108:1396)·Social Button(177:122), backend `consumerIdentity.provider`, 공통 ADR-052(소비자 프로필 수정 미제공)

## 배경
Figma 마이페이지 프로필 카드에는 "20대 · 여 · 카카오 로그인"처럼 로그인 방식이 있다. backend DB에는 소비자별 소셜 제공자(`consumerIdentity.provider`: kakao·naver·google)가 있지만, 로그인 응답과 `GET /consumers/me` 응답에는 없다. 응답에 넣으려면 backend Task와 API 변경(공통 ADR)이 필요하다.

## 결정
- 소비자가 소셜 로그인(카카오·네이버·Google)에 성공하면, 프론트가 그때 누른 제공자를 세션과 같은 수명으로 브라우저에 저장한다. 가입 흐름(신규 → 추가 정보)으로 로그인이 끝나는 경우도 같다.
  - 저장 위치: `localStorage`의 `naeil.auth.loginProvider`(`src/auth/loginMethod.ts`). 로그인 상태가 `refreshToken` 쿠키로 새 탭·재시작 뒤에도 복원되므로 같은 수명이 되게 `sessionStorage`가 아닌 `localStorage`를 쓴다.
  - 저장 시점: 소셜 콜백(`OAuthCallbackPage`)에서 백엔드 로그인 호출이 성공한 직후. 기존 회원은 `signIn` 전에, 신규 회원은 추가 정보 입력(`/join`)으로 보내기 전에 저장한다. 신규 회원의 가입 완료 로그인(`signIn`)에서는 따로 저장하지 않는다.
- 저장하는 값은 제공자 이름(`kakao`·`naver`·`google`)뿐이다. 토큰·개인정보는 새로 저장하지 않는다.
- 아래 때에 지운다.
  - 로그아웃하거나 세션이 끝날 때(`logout`·`expired`): 앱 시작(`main.tsx`)에서 `registerSignOutCleanup`에 등록한다.
  - 신규 회원이 가입을 그만둘 때: 가입 진행 상태이거나 signupToken이 남아 있는 채로 랜딩·소비자 로그인에 들어오면 GuestOnlyGuard가 부르는 `discardConsumerSignup`(`src/auth/session.ts`)에서 지운다. `/join`의 "처음으로"나 가입 토큰 만료 뒤 로그인으로 보내는 경우가 여기에 든다.
  - 가입을 끝까지 마친 로그인(`signIn`)과 새 로그인(`signIn`)에서는 지우지 않는다. 신규 회원은 콜백에서 저장한 뒤 `signIn`을 거치므로, `signIn` 정리에 넣으면 값이 사라진다. 같은 브라우저에서 다시 소셜 로그인하면 마지막 제공자로 덮어쓴다.
- 마이페이지 프로필 카드에 "카카오 로그인", "네이버 로그인", "Google 로그인"으로 표시한다. 표기는 Figma Social Button을 따른다(`SOCIAL_PROVIDER_META`의 이름 + " 로그인").
- 저장된 값이 없으면(이 변경 전에 로그인한 사용자, 알 수 없는 값, 저장소 접근 실패) 로그인 방식 항목을 빼고 나머지만 보인다. 저장소 접근 실패는 `try/catch`로 감싸 경고만 남기고 화면은 멈추지 않는다.

## 고려한 대안
- backend `GET /consumers/me` 응답에 provider 추가: 어느 기기에서든 정확하지만 backend 작업과 공통 API 변경이 필요해 고르지 않았다.
- 로그인 방식 표시를 빼기(Figma에서 삭제): Figma 확정 디자인과 달라져 고르지 않았다.

## 영향
- 바뀌는 것: 소셜 로그인 콜백, 로그아웃·가입 중단 정리(`main.tsx`·`session.ts`), 마이페이지 프로필 카드(`MyPageContainer`)
- 수정해야 할 문서: 없음
- 후속 작업: backend가 나중에 응답에 provider를 넣으면 그 값을 우선 쓰고, 브라우저 저장은 없앤다

## 확인 필요
- 한 소비자가 여러 소셜 계정을 연결한 경우: 지금은 "이번에 로그인한 방식"을 보인다
- 이 변경 전에 로그인한 사용자는 다시 로그인해야 표시된다
- 가입 도중 탭을 그냥 닫으면(signupToken은 sessionStorage라 함께 사라짐) 기억한 제공자가 남는다. 다음 소셜 로그인이 덮어쓰고 로그인 전에는 어디에도 표시하지 않으므로 지우지 않는다
