# 라우팅 방식과 주소 체계

- 상태: 확정
- 날짜: 2026-10-29
- 범위: frontend
- 결정한 사람: 강태훈
- 관련: Jira ROC-21, Confluence 화면 흐름도 · 2장·3장, 백엔드 API 명세서(초안) · 3장·4장, Figma 「내일의장」 Guide(D1~D29)·SCR-ID 대응표, 관련 ADR 2026-10-29-access-control-policy.md

## 배경

ROC-21에서 랜딩·소비자·기업·운영자 화면의 경로를 정해야 했다. 화면 흐름도에는 화면 ID만 있고, 백엔드 API 명세서의 `#login`·`#store` 같은 주소는 PoC 참고 경로라 프론트 주소로 정해진 것이 없었다.
완성된 Figma를 최신 화면 구조 기준으로 쓰기로 했고, Figma SCR-034 변형 3종에 실제 주소(`/biz/admin`, `/shop`, `/admin`)가 일반 경로로 적혀 있다.

## 결정

- `BrowserRouter`(일반 경로 주소)를 쓴다. 해시 주소는 쓰지 않는다.
- 주소 상수와 근거는 `src/routes/paths.ts` 한 곳에서 관리하고, 근거를 `figma`(Figma에 주소 명시) · `poc`(Figma 화면 구성 + PoC 경로) · `proposed`(새 제안)로 구분한다.
- 라우트:

| 주소                            | 화면                                     | 근거     |
| ------------------------------- | ---------------------------------------- | -------- |
| `/`                             | SCR-001 랜딩                             | poc      |
| `/login`                        | SCR-002, SCR-003(같은 주소 안의 상태)    | poc      |
| `/join`                         | SCR-004 가입 중 추가 정보 입력·가입 환영 | poc      |
| `/biz/login`                    | SCR-014                                  | poc      |
| `/biz/signup`                   | SCR-015(2단계·가입 완료)                 | poc      |
| `/admin/login`                  | SCR-024                                  | poc      |
| `/home`                         | SCR-005                                  | poc      |
| `/shop`                         | SCR-006                                  | figma    |
| `/shop/products/:productId`     | SCR-007(페이지, D4)                      | proposed |
| `/my`                           | SCR-011(+SCR-012 영역)                   | poc      |
| `/my/profile`                   | SCR-004 마이페이지 정보 수정             | proposed |
| `/biz/admin`                    | SCR-016·SCR-023 탭                       | figma    |
| `/biz/create`                   | SCR-017~021(단계는 화면 내부 상태)       | poc      |
| `/biz/products/:productId/edit` | SCR-022(라우트만)                        | proposed |
| `/admin`                        | SCR-025                                  | figma    |
| `/admin/requests/:requestId`    | SCR-026                                  | proposed |
| `*`                             | 404                                      | proposed |

- 소비자 로그인·가입(SCR-002~004)은 Figma v2 정식안에서 모달이 아닌 전체 페이지이므로 페이지 라우트로 둔다. 가입 중 추가 정보 입력(`/join`)과 마이페이지 정보 수정(`/my/profile`)은 주소를 나눈다.
- 상품 생성 도우미는 `/biz/create` 단일 경로이고, 기업 상단 메뉴와 `/biz/admin` 화면 안 링크("상품 생성 도우미") 두 곳에서 진입한다.
- 운영자는 장보기(`/shop`, `/shop/products/:productId`)를 조회만 할 수 있고, 운영자 레이아웃 안에 그린다. 장바구니·가상 구매는 허용하지 않는다(백엔드 API 명세서 3장).
- 라우트를 만들지 않는 것: 신상 월드컵(Should, 담당 Task에서 추가), PoC 전용 화면(SCR-013, 027~033), 모달(SCR-008~010), 영역(SCR-012).

## 고려한 대안

- 해시 라우터(`#login`, `#store`): Figma에 명시된 일반 경로 주소와 맞지 않아 제외
- `/biz/create` 단계별 주소: Figma가 같은 주소 안의 단계로 정했으므로 제외. 단계별 뒤로 가기는 상품 생성 도우미 Task에서 정한다.
- 운영자 장보기 접근 차단: Figma 운영자 메뉴와 API 명세서가 조회를 허용하므로 조회만 허용으로 정함

## 영향

- 바뀌는 것: frontend 라우트 전체(`src/App.tsx`, `src/routes/paths.ts`)
- 수정해야 할 문서: 화면 흐름도 운영자 화면 목록에 장보기 추가, 화면 흐름도 2-4의 상품 생성 도우미 진입(상단 메뉴 + SCR-016), Figma SCR-016에 상품 생성 진입 추가(D10과 차이)
- 후속 작업: infra SPA fallback(모든 경로에서 index.html 반환), 상품 생성 도우미 Task(단계·이탈·데이터 유지), SCR-016·023 Task(`?tab=` 주소 규칙), SCR-022 Task(수정 가능 조건), 신상 월드컵 Task

## 확인 필요

- SCR-022 진열 중 상품 수정 허용 여부(Figma D1과 BR-018·화면 흐름도 충돌)
- `/biz/admin` 탭 주소 규칙
- 신상 월드컵 화면 ID와 주소
