# 인증 상태 인터페이스와 개발용 인증 Mock 분리

- 상태: 확정
- 날짜: 2026-10-29
- 범위: frontend
- 결정한 사람: 강태훈
- 관련: Jira ROC-21, 후속 인증 Task(E03 03-08), 공통 ADR-008, 관련 ADR 2026-10-29-access-control-policy.md

## 배경

ROC-21은 역할별 접근 제어를 만들지만, 실제 OAuth·JWT 저장·인증 API 연동은 후속 인증 Task(03-08)로 분리했다. ADR-008의 토큰 저장·갱신 방식도 아직 정해지지 않았다.
그 전에도 역할별 화면을 개발·확인하려면 인증 상태를 바꿔 볼 수단이 필요하고, 그 수단이 배포 환경에서 인증을 우회하면 안 된다.

## 결정

- 화면과 가드는 인증 상태만 읽고 토큰·API를 모른다.

```ts
type Role = 'consumer' | 'company' | 'operator';
type AuthState =
  | { status: 'loading' }
  | { status: 'anonymous' }
  | { status: 'authenticated'; role: 'consumer'; profileComplete: boolean }
  | { status: 'authenticated'; role: 'company' | 'operator' };
interface AuthSource {
  getSnapshot(): AuthState;
  subscribe(listener: () => void): () => void;
}
```

- `AuthProvider`가 `AuthSource`를 받고, `useAuth()`가 `useSyncExternalStore`로 읽는다. 공급자가 없으면 비로그인 상태다.
- 배포 기본 공급자는 항상 비로그인(`anonymousAuthSource`)이다. 03-08에서 실제 토큰·`GET /consumers/me` 기반 `AuthSource` 구현을 추가해 교체한다.
- 개발용 Mock은 `src/auth/dev/`에만 둔다(`devAuthSource`, 역할 전환 패널 `DevAuthPanel`, localStorage 키 `naeil.devAuthMock`).
- Mock 활성화와 배포 차단:
  - 개발 서버에서 `VITE_DEV_AUTH_MOCK=true`일 때만 켠다(저장소 루트 `.env.local` 또는 환경변수).
  - `vite.config.ts`가 빌드 상수 `__DEV_AUTH_MOCK_ENABLED__`를 `command === 'serve'`이고 플래그가 `'true'`일 때만 true로 넣는다. `src/main.tsx`는 이 상수와 `import.meta.env.DEV`가 모두 참일 때만 Mock을 동적 import한다.
  - 빌드(`command === 'build'`) 중 플래그가 `'true'`면 빌드를 실패시킨다.
  - `.env`는 실행 위치가 아니라 설정 파일 위치(저장소 루트) 기준으로 읽는다(`loadEnv`와 `envDir` 모두).
  - 로컬 ESLint 규칙 `local/no-static-dev-auth-import`(`eslint-rules/no-static-dev-auth-import.js`)가 경로를 해석해 `src/auth/dev`의 정적 import·re-export·`import type`을 막는다. 동적 `import()`와 `src/auth/dev` 내부 import는 허용한다.

## 고려한 대안

- `import.meta.env.DEV`만으로 Mock 로드 판단: `NODE_ENV=development` + `--mode development` 빌드에서 Mock 청크가 번들에 들어가는 것을 확인해 제외
- `no-restricted-imports` 정규식: `src/auth` 안의 `./dev` 같은 상대 경로를 잡지 못해 로컬 규칙으로 교체
- `eslint-plugin-import`의 `no-restricted-paths`: 새 의존성과 ESLint 10 지원 확인이 필요해 제외
- 실제 인증을 ROC-21에서 함께 구현: 토큰 저장 방식이 미정(ADR-008)이라 03-08로 분리

## 영향

- 바뀌는 것: `src/auth/*`, `src/main.tsx`, `vite.config.ts`, `eslint.config.js`, `eslint-rules/`, `.env.example`, README
- 수정해야 할 문서: 없음
- 후속 작업: 03-08 실제 `AuthSource` 구현. 배포 환경에 `VITE_DEV_AUTH_MOCK`를 설정하지 않도록 infra에 안내

## 확인 필요

- 동적 `import()`는 어느 파일에서든 ESLint를 통과한다. `src/main.tsx` 밖에서 막을지는 정하지 않았다.
- ESLint 규칙은 Windows에서만 검증했다(Linux CI 미확인).
