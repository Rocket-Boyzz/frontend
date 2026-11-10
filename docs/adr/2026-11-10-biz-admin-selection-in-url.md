# 기업 관리자 페이지의 상품·기간 선택을 주소 검색어에 둔다

- 상태: 확정
- 날짜: 2026-11-10
- 범위: frontend
- 결정한 사람: 강태훈
- 관련: Jira ROC-64(이 작업), ROC-63(실패해도 지난 리포트 유지), ROC-220(실패 안내 두 갈래), ROC-222(서버가 정하는 생성 가능 여부), 공통 ADR-064(제안, 실패 후 30초 대기), 관련 ADR `2026-11-06-insight-failure-keeps-history.md`(후속 작업: 대시보드 이동 시 상품·기간 전달)

## 배경
대시보드와 AI 인사이트 탭은 상품·기간 선택을 탭마다 따로 `useState`로 들고 있었다(`useProductMetrics`). 탭을 바꾸면 컨테이너가 다시 만들어져 선택이 처음으로 돌아갔다. 인사이트 실패 안내의 "대시보드에서 지표 보기"를 누르면 보던 상품·기간이 아니라 첫 상품·전체 기간으로 열려, 실패한 그 상품의 지표를 직접 확인하려는 목적(AC-12)에 맞지 않았다.

## 결정
1. 상품·기간 선택을 주소 검색어 `product`·`period`에 둔다(`/biz/admin?tab=dashboard&product=…&period=…`). `useProductMetrics`가 `useSearchParams`로 읽고 쓴다.
2. 선택을 바꾸는 동작(상품 고르기, 기간 고르기)은 history를 쌓지 않는 replace로 처리한다. 탭 이동과 "대시보드에서 지표 보기" 링크는 새 항목(push)이다.
3. 상품을 바꾸면 `period`는 주소에서 뺀다(기존 "상품을 바꾸면 그 상품의 운영 기간 전체로" 규칙). `tab` 같은 다른 검색어는 그대로 둔다.
4. 목록에 없는 상품·기간 값은 기존처럼 기본값(첫 상품·그 상품의 운영 기간 전체)으로 떨어진다.
5. 대시보드 ↔ AI 인사이트 탭 버튼과 "대시보드에서 지표 보기" 링크는 선택을 가져간다. 상품·진열 요청 탭으로 가면 비운다.
6. 추이 단위(일·주)는 싣지 않는다. 인사이트는 주 단위 고정이고 대시보드는 기본값을 쓴다.
7. 링크는 현재 주소의 `product`·`period`를 그대로 옮겨 싣는다(`bizAdminTabPath(tab, selection)`). props를 여러 단계로 내리지 않는다.

## 고려한 대안
- 선택 상태를 `BizAdminContainer`로 끌어올려 두 탭이 공유한다: 새로고침·뒤로 가기에서 선택이 사라지고, 실패 안내 링크가 클릭 핸들러나 props 전달(`InsightsTab` → `InsightReportPanel` → `InsightFailureNotice`)을 거쳐야 한다. 링크를 일반 `<Link>`로 둘 수 없다.
- 선택을 상태로 두고 링크 이동 때만 `location.state`로 넘긴다: 새로고침하면 사라지고 주소만으로 같은 화면을 다시 열 수 없다.

## 영향
- 바뀌는 것: `bizAdminTabs.ts`(`bizAdminTabPath`·`bizAdminSelectionOf`·검색어 이름 상수), `useProductMetrics.ts`, `BizAdminContainer.tsx`(탭 버튼이 선택을 가져감), `InsightFailureNotice.tsx`(`DashboardLink`). `useProductMetrics`를 쓰는 화면과 테스트는 라우터 안에서 그려야 한다.
- 후속 메모: 상품 목록(`CompanyProductsPage`)의 "대시보드" 링크도 같은 검색어(`bizAdminTabPath('dashboard', { productId })`)를 쓸 수 있다. 이번 범위에는 넣지 않았다.

## 확인 필요
- 기간 id(`last-week` 등)는 오늘 기준 상대값이라, 주소를 저장해 두었다가 다른 날 열면 다른 날짜 범위를 가리킨다. 지금은 허용했다.
