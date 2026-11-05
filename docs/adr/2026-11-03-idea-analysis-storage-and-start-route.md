# 1차 분석 결과·입력 보관과 상품 생성 도우미 기본 시작 방식

- 상태: 확정
- 날짜: 2026-11-03
- 범위: frontend
- 결정한 사람: 강태훈
- 관련: Jira ROC-41(시작 방식·1차 분석 결과 UI), ROC-42(1차 분석 연동), ROC-44(상품 정보 입력 연동), ROC-197(1차 분석 결과 UI 개편), 공통 ADR-005(서버 임시 저장 없음)·ADR-007(AI 결과는 DB에 저장하지 않음)·ADR-055(키워드 재조회 없음), 관련 ADR [로그인 유지·만료·로그아웃](2026-10-30-session-restore-expiry-and-logout.md)·[상품 정보 입력 목데이터](2026-11-02-product-form-mock-before-api.md), Figma SCR-017 `171:2839`·SCR-018 `172:3147`·SCR-019 `50:347`

## 배경
1차 분석 결과는 서버에 저장하지 않고 브라우저에 두었다가 2차 입력칸에 채운다(ADR-007). 같은 브라우저에서 다른 기업 계정으로 로그인하면 이전 계정의 결과와 입력이 보일 수 있었다.
ROC-41에서 시작 방식 탭을 누를 수 있게 되면서, 탭을 바꾸면 작성 중인 입력이 확인 없이 사라지는 경로가 새로 생겼다.
Figma SCR-016에는 시작 방식 선택이 없고 SCR-017·019 상단 탭만 있어, `/biz/create`의 기본 시작 방식도 정해야 했다.

## 결정
- localStorage 키
  - `naeil.biz.ideaAnalysis`: 1차 분석 결과. 새 분석 결과로 덮어쓴다(키워드 재조회는 없음, 공통 ADR-055).
  - `naeil.biz.ideaJob`: 진행 중인 1차 분석 작업 `{ jobId, oneLiner, startedAt }`. 다시 들어오면 이어서 조회한다. 보관·삭제 규칙은 [1차 분석 작업 조회 ADR](2026-11-05-idea-analysis-polling-and-resume.md)(ROC-42)을 따른다.
  - `naeil.biz.ideaDraft`: SCR-017 한 줄 소개 임시 저장 `{oneLiner, savedAt}`
  - `naeil.biz.createRouteDraft`: 시작 방식 탭을 떠날 때 SCR-017·019의 텍스트·선택 입력을 자동으로 담고, 돌아오면 채운다. 모양은 `{ idea?: {oneLiner, savedAt}, product?: { idea?, direct? } }`(product 값은 SCR-019 입력 칸 값)이다. `saveRouteSwitchDraft`로 담고 `takeProductRouteSwitchDraft`로 꺼내며(꺼낸 값은 지움), SCR-017 처음 값은 `loadInitialOneLiner`가 임시 저장과 이 값 중 나중 것을 고른다.
- 로그아웃과 세션 만료(`clearSession`의 reason `logout`·`expired`) 때 위 키를 모두 지운다. 정리 함수는 `src/auth/signOutCleanup.ts`에 등록하고, src/auth는 화면 쪽 키를 import하지 않는다.
- 새로 로그인할 때(`signIn`: 로그인 화면, 소셜 콜백, 기업 가입, 소비자 가입 완료)도 위 키를 모두 지운다. 같은 계정이어도 이어서 쓰지 않는다. 정리 함수는 `src/auth/signInCleanup.ts`에 등록한다. 계정 id는 저장하지 않는다.
- 새로고침·앱 시작의 세션 복원(`restoreSession` → `finishSessionRestore`)은 새 로그인이 아니라 지우지 않는다. 복원은 `signIn`을 거치지 않고 로그인 상태만 바꾼다.
- 탭 전환 때 입력 처리 원칙: 사용자 조작 없이 자동으로 브라우저에 남길 수 있는 입력만 남기고, 남길 수 없는 입력(이미지 파일 등)은 지운다. 확인 창은 띄우지 않는다.
- `/biz/create`는 1차(SCR-017)로 시작한다. "바로 만들기"는 상단 탭으로 바꾸고, 선택한 시작 방식은 주소에 남기지 않는다(새로고침하면 1차로 돌아간다).
- SCR-019에는 1차 결과 중 분류(중분류·소분류)와 검색 키워드만 채우고, 상품명과 테스트 가격은 채우지 않는다.

## 고려한 대안
- 키에 기업 계정 id를 넣어 계정별로 나누기: 남은 데이터가 계정 수만큼 쌓여 고르지 않았다.
- 계정 id 기록 후 다른 계정일 때만 지우기: 한 브라우저를 여러 기업이 함께 쓸 일이 드물어 단순한 쪽(새 로그인마다 지우기)을 택했다.
- 탭을 바꿀 때 확인 창 띄우기: 사용자 조작이 늘어나 고르지 않았다.
- `?start=` 쿼리로 시작 방식 구분: Figma 탭 순서와 안내 문구가 1차 시작을 기본으로 두어 고르지 않았다.

## 영향
- 바뀌는 것: `/biz/create` 흐름, `src/auth/session.ts`의 `signIn`·`clearSession`·`finishSessionRestore`, 개발용 화면 상태 미리보기
- 수정해야 할 문서: 없음
- 해결됨(ROC-42): 1차 분석을 실제 API(`POST /idea-analyses`, `GET /ai-jobs/{jobId}`)로 바꿨다. 진행 중 작업 보관 키 `naeil.biz.ideaJob`을 더했다.
- 해결됨(ROC-44): SCR-019 사용자 임시 저장은 탭 전환 자동 보관 키와 합치지 않고 새 키 `naeil.biz.productDraft`에 따로 둔다. 모양은 `{ values, savedAt }`(SCR-019 입력값, 전체 중량 포함)이고 이미지는 담지 않는다. 자동 보관은 사용자 조작 없이 떠날 때 담고 꺼내면 지우지만, 임시 저장은 사용자가 누른 저장이라 꺼내도 남고 새로 저장하거나 로그아웃·세션 만료·새 로그인(`main.tsx`에서 `signOutCleanup`·`signInCleanup`에 `clearProductDraft` 등록)·새 상품 만들기(진열 요청을 마친 뒤) 때 지운다. 바로 만들기를 열 때 자동 보관 값이 있으면 그것을 먼저, 없으면 임시 저장 값을 채운다(방금 떠난 같은 시작 방식 화면이 더 나중 것이다). 1차 결과로 시작한 상품 작성은 새 시작이라 임시 저장 값을 쓰지 않는다(값은 지우지 않는다).

## 확인 필요
- 로그아웃 없이 창을 닫은 뒤 refreshToken 만료로 복원이 실패하면 위 키는 비로그인 상태 동안 남지만, 다음에 누가 로그인하든 `signIn`에서 지워지므로 다른 기업 계정에 보이지 않는다. 복원이 성공하면 같은 계정(refreshToken 쿠키의 주인)이라 그대로 쓴다.
- 개발용 인증 목(`VITE_DEV_AUTH_MOCK`)의 로그인·로그아웃은 `signIn`·`clearSession`을 거치지 않아 정리가 돌지 않는다.
- "이 키워드 다시 조회"는 두지 않기로 했다(공통 ADR-038 폐기 → ADR-055, ROC-197).
