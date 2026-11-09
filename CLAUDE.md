# 내일의 장

기업이 테스트 상품을 등록하면 가상 쇼핑몰에서 소비자의 조회·가상 구매 반응을 모아 수요 검증 대시보드와 AI 인사이트로 돌려주는 서비스.

- 개발 기간: 2026-10-26 ~ 11-20. Must 기능 우선.
- 저장소: `Rocket-Boyzz/frontend`(React·TypeScript), `backend`(Spring Boot), `ai`(FastAPI·LangGraph), `infra`, `qa`, `tomorrow-market`(공통 문서)
- Jira 프로젝트: `ROC`(내일의장)

## 작업 방식
- 팀 문서(Confluence·ADR) 내용이 필요하면 `docs-reader` 서브에이전트에 묻는다. 세션당 하나만 만들고, 이후에는 같은 docs-reader를 이어서 부른다.
- 코드 구현은 `implementer` 서브에이전트에 맡긴다. 작업을 넘길 때 Jira 키, 대상 저장소, 완료 기준, docs-reader에게 받은 내용 중 그 작업에 필요한 부분을 함께 준다.
  - 화면 구현이 포함된 작업이면 대상 Figma 프레임도 함께 준다. 아래 "Figma 디자인 기준"의 순서로 찾는다.
- 구현이 끝나면 `reviewer` 서브에이전트로 검토한다. 화면 구현 작업이면 같은 Figma 프레임과 implementer의 디자인 비교 결과를 함께 넘긴다.
- 메인 에이전트는 작업을 나누고, 결과를 모아 사용자에게 보고한다.
- Jira 키가 없는 작업은 Git 작업 전에 사용자에게 키를 확인한다.
- 작업 중 설계·정책·범위에 대한 결정이 나오면 `adr` 스킬로 기록할지 사용자에게 묻는다.

## 팀 지침 (스킬)
| 스킬 | 언제 |
|---|---|
| `git-convention` | 브랜치·커밋 작성 |
| `code-convention` | 코드 작성·수정 |
| `jira-workflow` | Jira Task 등록·상태 관리, 에픽 선택 |
| `api-convention` | API 설계·구현·연동 |
| `ai-agent-rules` | AI 서버·에이전트·프롬프트 작업 |
| `adr` | 결정을 기록하거나, 이미 정해진 결정이 있는지 찾을 때 |
| `bdd-test` | 기능 구현·테스트 작성(.feature에서 시작하는 TDD), 테스트 규칙 점검(`/bdd-test check`) |

---

# 이 저장소: frontend

- 역할: 소비자(장보기·가상 구매), 기업(상품 등록 도우미·대시보드·AI 리포트), 운영자(진열 심사) 화면
- 스택: React 19, TypeScript, Vite, Tailwind CSS, TanStack Query, ESLint·Prettier (Node 24, `.nvmrc`)

## 명령어
- 설치: `npm install`
- 개발 서버: `npm run dev`
- 린트: `npm run lint`
- 포매팅 확인: `npm run format:check` (고치기: `npm run format`)
- 빌드(타입 검사 포함): `npm run build`
- 테스트: `npm run test` (Vitest + React Testing Library, 감시 모드: `npm run test:watch`). `.feature` 시나리오는 `src/features/`에서 vitest-cucumber로 실행하고 `@todo`는 빠진다(한 영역: `npx vitest run src/features/<영역>.feature.spec.tsx`)

## 이 저장소에서 지킬 것
- 브라우저는 백엔드 `/api/v1`만 부른다. AI 서버는 직접 부르지 않는다.
- AI 요청(1차 분석, 소개문 초안, 인사이트)은 `202` + `jobId`를 받은 뒤 `GET /api/v1/ai-jobs/{jobId}`를 2초 간격으로 조회해 진행 상태를 보여 준다.
- 1차 분석 결과는 localStorage에 두었다가 2차 상품 정보 입력칸에 채운다. 서버에 저장하지 않는다.
- 장바구니 내용은 브라우저에만 저장하고, 담기 행동만 `POST /events`(`cart_add`)로 보낸다.
- 행동 이벤트 `impression`, `product_view`, `cart_add`는 브라우저가 이벤트 `id`를 만들어 보낸다. `virtual_purchase`는 보내지 않는다. 가상 주문 API가 품목마다 서버에서 기록한다(공통 ADR-028). 전송 실패 시 최대 3회 재시도하고, 그래도 실패하면 임시 큐에 두었다가 다시 보낸다. 사용자 화면은 멈추지 않는다.
- 데이터 조회 화면은 로딩·빈 결과·오류 상태를 모두 처리한다.

## Figma 디자인 기준 (화면 구현 작업에만 적용)
결정 배경과 세부 절차: `docs/adr/2026-10-29-figma-based-ui-publishing.md`

- Figma 파일: https://www.figma.com/design/KkbbKvds1P7tM7ho7Wgec6 (파일 키 `KkbbKvds1P7tM7ho7Wgec6`)
- 적용 대상: 화면·컴포넌트의 마크업이나 스타일을 새로 만들거나 바꾸는 작업. 라우팅, API 연동, 상태 관리, 이벤트 전송, 테스트, 설정처럼 화면 모양이 바뀌지 않는 작업에는 Figma 조회와 시각 검증을 하지 않는다.
- 확정된 Figma 디자인이 frontend UI 구현의 공식 디자인 기준이다.
  - 기준 페이지: `🛒 Consumer`, `🏢 Business`, `🛠 Admin`(화면), `🎨 Foundations`(색상·글꼴·간격·모서리), `🧩 Components`(공통 컴포넌트).
  - 기준이 아닌 것: `🗂 PoC Original`, `🗄 LEGACY`, 이름에 "이전안"이 붙은 프레임, `label · …` 설명 프레임. 참고로만 본다.
- 대상 프레임 찾는 순서
  1. 작업에 프레임 링크(`node-id` 포함)가 있으면 그것을 쓴다.
  2. 없으면 화면 ID(`SCR-xxx`)와 화면 이름으로 찾는다. 프레임 이름은 `SCR-xxx 화면 이름 · 상태` 형식이고, `📘 Guide` 페이지의 "SCR-ID 대응표"와 수정 방향 메모를 함께 본다.
  3. 후보가 여럿이거나 하나도 없어 프레임을 특정할 수 없을 때만 사용자에게 확인한다.
- 레이아웃·크기·간격·색상·폰트·이미지·아이콘을 임의로 단순화하거나 바꾸지 않는다. 확인하지 않은 값을 추측해 넣지 않는다.
- Figma의 디자인 토큰과 공통 컴포넌트는 저장소의 Tailwind 테마(`src/index.css`의 `@theme`)와 공통 컴포넌트로 최대한 재사용한다. 같은 값을 하드코딩한 사본을 새로 만들지 않는다.
- 구현 후 실제 브라우저에서 Figma 원본과 같은 너비(데스크톱 1440, 모바일 390)로 비교하고 차이를 고친다.
- 실제로 비교하지 못한 항목은 "검증 완료"가 아니라 "미검증"으로 이유와 함께 보고한다.
- Figma가 확정 요구사항, API 명세, 확정 ADR, 위 "지킬 것"과 충돌하면 해당 부분만 구현을 보류하고 나머지는 진행한다. 보류한 부분은 충돌 내용과 함께 사용자에게 보고한다.
