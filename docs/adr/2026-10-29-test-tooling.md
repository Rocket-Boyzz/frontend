# 테스트 도구로 Vitest와 React Testing Library 사용

- 상태: 확정
- 날짜: 2026-10-29
- 범위: frontend
- 결정한 사람: 강태훈
- 관련: Jira ROC-21, 관련 ADR 2026-10-29-access-control-policy.md

## 배경

ROC-21 완료 기준에 "필요한 테스트를 통과한다"가 있었지만 저장소에 테스트 스크립트가 없었다.
라우팅·권한 분기·프로필 미완성 처리처럼 조합이 많은 동작을 반복해서 검증할 도구가 필요했다.

## 결정

- 테스트 도구는 Vitest와 React Testing Library를 쓴다. devDependencies: `vitest`, `@testing-library/react`, `@testing-library/dom`(react 16의 peer), `@testing-library/jest-dom`, `jsdom`.
- 설정은 `vite.config.ts`의 `test`(환경 `jsdom`, setup `src/test/setup.ts`)에 둔다.
- 명령: `npm run test`(`vitest run`), `npm run test:watch`(`vitest`).
- 테스트 파일은 대상 옆에 `*.test.ts(x)`로 두고, 공용 헬퍼는 `src/test/`에 둔다. 라우팅 테스트는 `MemoryRouter`와 고정 인증 상태로 렌더링한다(`renderWithRoute`).
- 테스트 파일에서만 `react-refresh/only-export-components` 규칙을 끈다.
- 쓰지 않는 테스트 라이브러리는 넣지 않는다(`@testing-library/user-event`는 필요한 테스트가 생길 때 추가).

## 고려한 대안

- Jest: Vite 설정을 따로 맞춰야 해 Vite와 설정을 공유하는 Vitest를 선택

## 영향

- 바뀌는 것: `package.json`, `vite.config.ts`, `eslint.config.js`, `src/test/`
- 수정해야 할 문서: `CLAUDE.md`·README 명령어(ROC-21에서 반영함)
- 후속 작업: CI에서 `npm run test` 실행(CI 워크플로가 아직 없음)

## 확인 필요

- 프로젝트 기준 Node 24에서 `npm install` 후 검증(ROC-21은 `npx` 임시 Node 24로 도구만 직접 실행)
- jsdom 30의 Node 요구 버전(`^22.22.2 || ^24.15.0`)에 맞는 Node 버전 고정
