# 인사이트 새로 만들기 가능 여부를 서버 응답으로 정한다

- 상태: 확정
- 날짜: 2026-11-10
- 범위: frontend
- 결정한 사람: 사용자(Jira ROC-222 작업 지시). 구현하면서 정한 세부는 결정자 확인 전이라 "확인 필요"에 따로 적었다.
- 관련: Jira ROC-222(이 작업), ROC-221, ROC-230(backend 생성 기록 API), ROC-229(생성 기록·잠금 화면), 관련 ADR `2026-11-06-insight-failure-keeps-history.md`(결정 6)·`2026-11-09-insight-api-integration.md`, backend ADR `2026-11-06-insight-generation-times`·`2026-11-09-insight-history`·`2026-11-05-insight-result-reuse`, 공통 ADR-053

## 배경
인사이트는 같은 기업·상품·기간으로 하루(KST, 접수일 기준) 한 번만 새로 만든다. ROC-229에서는 브라우저 시각으로 "오늘 만든 기록이 있는지"를 따지고 다음 KST 자정 타이머로 버튼을 풀었다. PC 시계가 틀리면 잠금이 서버와 어긋나고, 다른 기기에서 만든 결과는 목록에 늦게 보이는 한계가 있었다. backend가 생성 기록 목록에 `canCreateToday`·`regenerableAt`을 주고, 같은 날 재요청은 오류 없이 `202 COMPLETED`로 이미 만든 결과를 다시 돌려준다. 이제 서버가 판단한 값을 따른다.

## 결정
1. 같은 날 재요청의 "서버 거절"은 별도 오류가 아니라 `202` + status `COMPLETED`(+ `regenerableAt`, 결과 재사용)로 처리한다. 화면은 이어지는 작업 조회로 결과를 보이고, 접수 응답을 받자마자(목록 응답을 기다리지 않고) 버튼을 비활성하고 "오늘 이미 만들었어요. 자정(00:00) 이후 다시 만들 수 있어요." 안내로 바꾼 뒤 생성 기록 목록을 다시 불러온다. 409 같은 명시적 오류는 요청하지 않는다. 필요해지면 backend Task로 요청한다.
2. 새로 만들기·리포트 만들기 버튼과 실패 안내의 다시 시도는 생성 기록 목록의 `canCreateToday`만으로 정한다(기존 ADR `2026-11-06-insight-failure-keeps-history.md` 결정 6의 "오늘 기록으로 잠기면 다시 시도도 함께 비활성"은 같은 값으로 유지). 브라우저 시각으로 "오늘 만든 기록이 있는지" 판단하는 로직과 자정 타이머는 없앴다. 기록 고르기의 "· 오늘" 표시는 표시 전용이라 브라우저 시각으로 둔다.
   - `canCreateToday`가 false이고 `regenerableAt`이 있으면, 브라우저 시각 기준으로 `regenerableAt`이 되었을 때 생성 기록 목록을 다시 불러와 서버가 판단하게 한다. 여전히 false면 1분 뒤 다시 묻는다. 지연은 최소 1분이라, `regenerableAt`이 이미 지났거나 PC 시계가 빨라도 1분보다 자주 묻지 않는다. `regenerableAt`이 없는데 false면 타이머 없이 둔다.
   - 창이 포커스를 받거나 다시 보이면 목록을 다시 불러온다. 화면을 떠나거나 상품·기간을 바꾸면 이전 타이머는 지운다.
   - 목록 조회가 실패하면 버튼을 켜 둔다. 서버가 같은 날 결과를 다시 써서 중복 생성되지 않는다.
   - 상품·기간(from·to)을 바꾸면 그 조합의 `canCreateToday`를 따른다.

## 고려한 대안
- 서버 `Date` 응답 헤더로 PC 시계 오차를 보정한다: 다른 출처(cross-origin)면 CORS `Access-Control-Expose-Headers`에 `Date`가 있어야 읽을 수 있어 backend·infra 설정이 필요하다. 보류했다.
- `regenerableAt`과 브라우저 시각을 직접 비교해 풀린 것으로 본다: PC 시계 오차에 그대로 취약하다. 시계가 빠르면 서버가 거절할 버튼이 풀리고, 느리면 풀리는 것이 늦다.
- 같은 날 재요청에 409 등 오류를 받는다: backend가 오류를 주지 않고 결과를 재사용하는 동작(공통 ADR-053)과 다르고, 다른 기기에서 만든 결과도 이미 보여 주는 이 방식이 더 단순하다.

## 영향
- 바뀌는 것: frontend `useInsightHistory.ts`(`canCreateToday`·`markCreatedToday`·재조회 타이머·포커스 재조회), `useInsightJob.ts`(`onAccepted`), `InsightsContainer.tsx`, `InsightReport.tsx`·`InsightReportPanel.tsx`(잠금 판단을 서버 값으로, 브라우저 자정 타이머 제거), `insightMocks.ts`·`src/test/insightApi.ts`(서버처럼 오늘 행으로 `canCreateToday`·`regenerableAt`을 계산하고 같은 날 재접수를 `202 COMPLETED`로 재현)
- 수정해야 할 문서: 없음(Figma 프레임은 ROC-229에 이미 있음)
- 한계
  - PC 시계가 느리면 자정 뒤 해제가 늦어질 수 있다. 창 포커스 재조회로 완화한다.
  - 저장 실패로 `insightId`가 없으면 목록이 true로 올 수 있다. 이때 다시 요청하면 `202 COMPLETED`로 처리된다(결정 1).
- 후속 작업: 없음(다시 시도 횟수·대기 제한은 ROC-64)

## 확인 필요
아래는 구현하면서 정한 것이고 결정자 확인 전이다. 다른 안을 원하면 바꾼다.
- 생성 기록 목록을 처음 불러오는 중에는 버튼을 켜 둔다(기존 동작과 같다. 리포트 칸이 자리표시라 버튼이 아예 보이지 않는 경우가 많다).
- 이미 받은 목록을 다시 불러오다(타이머·포커스) 실패하면, 목록 오류로 바꾸지 않고 마지막으로 받은 잠금과 목록을 그대로 둔다. 결정 2의 "조회 실패 시 켜 둔다"는 처음 불러오기 실패에만 적용했다. 타이머는 이어서 다시 묻는다.
- 새로 만든 작업이 완료되면(재사용이 아니어도) 바로 잠그고 목록을 다시 불러와 서버가 판단하게 한다. 서버가 true로 돌려주면(저장 실패 등) 풀린다.
- 목록 조회가 실패했거나 기록이 없는 화면(리포트 만들기 버튼·실패 화면의 다시 시도)도 서버가 false라고 하면 같은 규칙으로 막는다. 기록이 없는데 false인 경우(목록과 서버가 어긋남)에는 같은 자정 안내를 보인다.
- 창 포커스 재조회는 TanStack Query의 `refetchOnWindowFocus`가 아니라 `window`의 `focus`·`visibilitychange` 이벤트로 직접 한다. 생성 기록 목록은 이 훅(`useInsightHistory`)이 직접 상태를 들고 있어 TanStack Query를 쓰지 않는다.
