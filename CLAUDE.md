# CLAUDE.md

이 파일은 Claude Code가 `frontend` 레포에서 작업할 때 따르는 지침입니다. 레포 담당자가 프로젝트 구조·빌드 방법·코드 규칙을 이어서 추가합니다.

## 프로젝트

- 서비스: 내일의 장 (가상 구매 데이터 기반 기업용 신제품 수요 검증 테스트베드)
- 이 레포: 프론트엔드 (React 18, TypeScript, Tailwind CSS, Vite)

## 참조 문서

작업 전에 작업 종류에 맞는 문서를 먼저 읽는다. 문서가 아직 비어 있으면 그 사실을 알리고, 내용을 추측해서 채우지 않는다.

| 작업 | 먼저 읽을 문서 |
|---|---|
| 기능 범위 판단 | `docs/reference/01_기획서.md`, `02_요구사항정의서.md`, `03_MVP정의서.md` |
| 화면·라우팅 작업 | `docs/reference/05_화면흐름도.md`, `06_서비스플로우.md` |
| API 연동 | `docs/reference/10_백엔드_API명세서.md`, `09_AI서버_API명세서.md` |
| AI 기능 화면 | `docs/reference/07_에이전트구성도.md`, `09_AI서버_API명세서.md` |
| 데이터 구조 확인 | `docs/reference/08_데이터스키마_저장방식.md` |
| 구조·기술 선택 | `docs/reference/04_아키텍처다이어그램.md`, `docs/adr/` |
| 코드 작성·커밋·PR | `docs/reference/11_컨벤션.md` |

- 문서와 코드가 다르면 임의로 한쪽에 맞추지 말고 차이를 알린다.
- 기술 선택이나 구조 변경처럼 되돌리기 어려운 결정을 내리면 `docs/adr/README.md` 양식에 따라 ADR 초안을 만든다.

## 브랜치

- git flow를 따른다. 기능 작업은 `develop`에서 `feature/*` 브랜치를 만들고, PR은 `develop`으로 보낸다.
- `main`에는 직접 커밋하지 않는다.

## 테스트

> **상태: 초안 (팀 합의 필요)**
> QA 담당(박태정)이 제안한 내용입니다. 팀 합의 후 이 표시를 지우고 확정합니다.
> 합의 전까지는 아래 규칙을 권장 사항으로 따릅니다.

- 기능을 구현할 때 단위 테스트를 **같은 PR에** 함께 작성한다.
- 구현 전에 `docs/qa/test-requirements.md`에서 관련 항목을 찾아 테스트로 옮긴다. (QA가 추가할 예정. 파일이 없으면 이 항목은 건너뛴다.)
- 테스트 이름에 TC ID를 남긴다. 예: `it('[TC-AUTH-001] 연령대를 선택하지 않으면 가입 버튼이 동작하지 않는다', ...)`
- 테스트 본문은 Given-When-Then 구조로 나누고, 각 구간을 주석으로 표시한다.
  ```ts
  it('[TC-AUTH-001] 연령대를 선택하지 않으면 가입 버튼이 동작하지 않는다', async () => {
    // given: 연령대를 선택하지 않은 가입 폼
    render(<SignUpForm />);

    // when: 가입 버튼을 누르면
    await userEvent.click(screen.getByRole('button', { name: '가입' }));

    // then: 가입 요청이 전송되지 않는다
    expect(mockSignUp).not.toHaveBeenCalled();
  });
  ```
- 테스트 도구: Vitest, React Testing Library
- PR 전에 로컬에서 `npm test`를 실행해 통과를 확인한다. (빌드 도구 확정 전 예시. 확정되면 실제 명령으로 고친다.)
- QA 문서 원본과 전체 테스트 계획은 `Rocket-Boyzz/qa` 레포에 있다.
