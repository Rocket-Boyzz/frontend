# 내일의 장 Frontend

React, TypeScript, Vite, Tailwind CSS 기반 초기 프로젝트입니다. React Router, Axios, TanStack Query, Zustand를 포함합니다.

## 실행

Node.js 24 LTS와 npm을 사용합니다.

1. `npm install`로 패키지를 설치합니다.
2. `.env.example`을 복사해 `.env.local`을 만들고 백엔드 주소를 설정합니다. PowerShell: `Copy-Item .env.example .env.local`
3. `npm run dev`를 실행하고 표시된 주소로 접속합니다.

예시 API 주소는 실제 서버 주소가 아닙니다. 백엔드의 주소를 확인하세요. 공통 경로 `/api/v1`은 앱이 붙이므로 `VITE_API_BASE_URL`에는 주소만 넣습니다. `VITE_` 변수는 브라우저에 노출되므로 비밀 키를 넣지 마세요.

`VITE_API_BASE_URL`이 없어도 앱은 실행됩니다. 랜딩, 개발용 인증 Mock(`VITE_DEV_AUTH_MOCK`), 컴포넌트·화면 미리보기(`/__dev/ui`, `/__dev/screens`)처럼 API를 부르지 않는 화면은 그대로 볼 수 있습니다. 로그인·가입처럼 API를 부르는 동작은 요청을 보내지 않고 "서버 주소 설정이 없어 요청을 보내지 못했어요" 안내를 보이며, 브라우저 콘솔에도 설정하라는 오류가 한 번 나옵니다.

소비자 소셜 로그인을 쓰려면 `.env.local`에 제공자 앱 키(`VITE_OAUTH_KAKAO_CLIENT_ID`, `VITE_OAUTH_NAVER_CLIENT_ID`, `VITE_OAUTH_GOOGLE_CLIENT_ID`)를 넣습니다. 비어 있는 제공자는 버튼을 누르면 "준비 중" 안내가 나옵니다. 콜백 주소 `{접속 주소}/login/callback/{kakao|naver|google}`를 각 제공자 콘솔의 Redirect URI와 백엔드 `OAUTH_ALLOWED_REDIRECT_URIS`에 같은 값으로 등록해야 합니다.

알려진 제약: 소셜 로그인 시작 시 만든 state는 그 탭의 sessionStorage에만 있습니다. 모바일에서 카카오톡·네이버 같은 제공자 앱을 거쳐 다른 브라우저나 새 탭으로 돌아오면 state를 찾지 못해 "로그인 요청을 확인하지 못했어요" 안내와 함께 `/login`으로 돌아갑니다. 같은 브라우저 탭에서 다시 시도하면 됩니다.

로그인 상태(accessToken)는 메모리에만 두므로 새로고침하면 로그아웃 상태로 시작합니다. 로그인 유지·토큰 갱신은 ROC-30에서 구현합니다.

실제 로그인 없이 역할별 화면을 확인하려면 `.env.local`에 `VITE_DEV_AUTH_MOCK=true`를 넣고 개발 서버를 실행하세요. 화면 구석의 패널에서 비로그인·소비자·기업·운영자 상태를 바꿀 수 있습니다. 개발 서버에서만 동작하고 배포 빌드에는 포함되지 않습니다. 이 값이 `true`인 채로 `npm run build`를 실행하면 빌드가 실패하므로, 빌드 전에 비워 두세요.

공통 UI 컴포넌트(버튼·입력 필드·모달 등)는 `src/components/ui`에 있고, 사용법은 `src/components/ui/README.md`에 정리했습니다. 개발 서버에서 `/__dev/ui`를 열면 모든 컴포넌트와 상태를 미리 볼 수 있습니다. 이 화면도 개발 서버에서만 동작하고 배포 빌드에는 포함되지 않습니다.

화면별 상태(로그인 실패, 가입 단계, 로그아웃 후 Toast 등)는 개발 서버에서 `/__dev/screens`를 열어 확인합니다. 인증 상태와 관계없이 각 상태를 화면 전체로 그려 Figma 프레임과 같은 너비로 비교할 수 있습니다. 목록은 `src/pages/dev/screenStates.tsx`에 있고, 이것도 배포 빌드에는 포함되지 않습니다.

## 명령어

- `npm run dev`: 개발 서버
- `npm run build`: 타입 검사 및 빌드
- `npm run lint`: ESLint 검사
- `npm run format`: Prettier 포맷 적용
- `npm run format:check`: 포맷 검사
- `npm run test`: 테스트 실행(Vitest)
- `npm run test:watch`: 테스트 감시 모드
- `npm run preview`: 빌드 미리보기

## 후속 작업

Zustand는 설치만 되어 있으며 실제 상태가 생기면 스토어를 추가합니다. 토큰 갱신·로그아웃(ROC-30)과 폴링 정책은 백엔드와 합의 후 구현합니다. 운영 서버는 클라이언트 라우트 새로고침 시 `index.html`로 연결해야 합니다.

기존 저장소에 적용하기 전에 파일을 비교하세요. 설치가 끝나면 생성된 `package-lock.json`을 커밋하고 이후 팀원은 `npm ci`를 사용하세요.
