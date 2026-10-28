# 내일의 장

기업이 테스트 상품을 등록하면 가상 쇼핑몰에서 소비자의 조회·가상 구매 반응을 모아 수요 검증 대시보드와 AI 인사이트로 돌려주는 서비스.

- 개발 기간: 2026-10-26 ~ 11-20. Must 기능 우선.
- 저장소: `Rocket-Boyzz/frontend`(React·TypeScript), `backend`(Spring Boot), `ai`(FastAPI·LangGraph), `infra`, `qa`, `tomorrow-market`(공통 문서)
- Jira 프로젝트: `ROC`(내일의장)

## 작업 방식
- 팀 문서(Confluence·ADR) 내용이 필요하면 `docs-reader` 서브에이전트에 묻는다. 세션당 하나만 만들고, 이후에는 같은 docs-reader를 이어서 부른다.
- 코드 구현은 `implementer` 서브에이전트에 맡긴다. 작업을 넘길 때 Jira 키, 대상 저장소, 완료 기준, docs-reader에게 받은 내용 중 그 작업에 필요한 부분을 함께 준다.
- 구현이 끝나면 `reviewer` 서브에이전트로 검토한다.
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
- 테스트: `npm run test` (Vitest + React Testing Library, 감시 모드: `npm run test:watch`)

## 이 저장소에서 지킬 것
- 브라우저는 백엔드 `/api/v1`만 부른다. AI 서버는 직접 부르지 않는다.
- AI 요청(1차 분석, 소개문 초안, 인사이트)은 `202` + `jobId`를 받은 뒤 `GET /api/v1/ai-jobs/{jobId}`를 2초 간격으로 조회해 진행 상태를 보여 준다.
- 1차 분석 결과는 localStorage에 두었다가 2차 상품 정보 입력칸에 채운다. 서버에 저장하지 않는다.
- 장바구니 내용은 브라우저에만 저장하고, 담기 행동만 `POST /events`(`cart_add`)로 보낸다.
- 행동 이벤트(`impression`, `product_view`, `cart_add`, `virtual_purchase`)는 브라우저가 이벤트 `id`를 만들어 보낸다. 전송 실패 시 최대 3회 재시도하고, 그래도 실패하면 임시 큐에 두었다가 다시 보낸다. 사용자 화면은 멈추지 않는다.
- 데이터 조회 화면은 로딩·빈 결과·오류 상태를 모두 처리한다.
