# 내일의 장 Frontend

React, TypeScript, Vite, Tailwind CSS 기반 초기 프로젝트입니다. React Router, Axios, TanStack Query, Zustand를 포함합니다.

## 실행

Node.js 24 LTS와 npm을 사용합니다.

1. `npm install`로 패키지를 설치합니다.
2. `.env.example`을 복사해 `.env.local`을 만들고 백엔드 주소를 설정합니다. PowerShell: `Copy-Item .env.example .env.local`
3. `npm run dev`를 실행하고 표시된 주소로 접속합니다.

예시 API 주소는 실제 서버 주소가 아닙니다. 백엔드의 주소와 공통 경로를 확인하세요. `VITE_` 변수는 브라우저에 노출되므로 비밀 키를 넣지 마세요.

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

Zustand는 설치만 되어 있으며 실제 상태가 생기면 스토어를 추가합니다. 로그인·토큰 저장·갱신 방식, API 경로, 폴링 정책은 백엔드와 합의 후 구현합니다. 운영 서버는 클라이언트 라우트 새로고침 시 `index.html`로 연결해야 합니다.

기존 저장소에 적용하기 전에 파일을 비교하세요. 설치가 끝나면 생성된 `package-lock.json`을 커밋하고 이후 팀원은 `npm ci`를 사용하세요.
