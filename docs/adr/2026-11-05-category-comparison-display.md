# 카테고리 비교에서 상품 개수를 표시하지 않고 판정 색은 서버 tone을 따른다

- 상태: 확정
- 날짜: 2026-11-05
- 범위: frontend
- 결정한 사람: 강태훈
- 관련: Jira ROC-59, Confluence 요구사항 정의서 FR-037·FR-038, 공통 ADR-049·ADR-050(ADR 2026-11-04), ADR-040(ADR 2026-11-03), backend `docs/adr/2026-11-04-dashboard-category-baseline.md`, [Figma 기준 퍼블리싱](2026-10-29-figma-based-ui-publishing.md)

## 배경
ROC-59에서 수요 검증 대시보드(SCR-023)의 상품 비교 UI를 만든다.
Figma 비교 패널(`117:2049`)에는 "다른 테스트 상품 평균(N개) / 기존 상품 평균(N개)"처럼 상품 개수가 있다. 하지만 backend 확정 ADR과 공통 ADR-050은 다른 기업 상품 수가 드러나지 않도록 상품·기업 개수를 응답에 넣지 않기로 했다.
판정 보류의 색도 서로 다르다. 기존 목과 Figma는 빨간 계열(`negative`)이고, backend는 판정 보류를 `tone: neutral`로 보낸다.

## 결정
- 비교 패널에서 상품 개수 "(N개)"를 표시하지 않는다. 대체 문구도 넣지 않는다. 표본은 응답의 `uniqueViewers`·`smallSample`로만 보여 준다.
- 판정 pill의 색은 서버 응답의 `judgement.tone`을 그대로 따른다. Figma 색과 다르면 서버 tone이 우선이다. 판정 보류(`code: insufficient`)는 `neutral`이다.
- 판정 문구는 서버 `label`을 그대로 표시하고, 문구나 `code`로 색을 따로 정하지 않는다.
- 목·테스트 데이터도 서버 규칙과 같은 tone을 쓴다.

## 고려한 대안
- Figma대로 개수 표시: 응답에 개수가 없고, 넣으면 ADR-049의 다른 기업 데이터 공개 범위와 어긋나서 제외
- 개수 대신 조회자 수 문구로 바꿔 쓰기: Figma에 없는 문구를 새로 만드는 것이라 제외
- Figma 색(`negative`) 유지: 같은 판정이 서버 응답과 화면에서 다른 의미로 보여서 제외

## 영향
- 바뀌는 것: `src/pages/dashboard` 비교 패널·판정 카드, `src/pages/insights` 판정 카드, `dashboardMocks.ts`·`src/test/proposedWire.ts`의 판정 tone
- 수정해야 할 문서: Figma `117:2049`의 "(N개)" 표기와 판정 보류 pill 색(디자인 담당에게 알림)
- 후속 작업: 없음

## 확인 필요
- 공통 ADR-049·050이 아직 `제안` 상태다. 팀 합의에서 개수 공개나 tone 규칙이 바뀌면 이 ADR도 다시 본다.
