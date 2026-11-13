# AI 인사이트 API 연동: 결과 타입 기준·기록 연동 범위·폴링 상한

- 상태: 확정(일부 대체됨: 완료 result의 모양이 다를 때의 처리 → [2026-11-10-insight-result-item-fallback.md](2026-11-10-insight-result-item-fallback.md))
- 변경: 2026-11-12 ROC-313에서 화면의 실행 ID(traceId) 표시와 "운영자가 실행 ID로 원인을 확인할 수 있어요." 문구를 모두 없앴다(외부 노출 방지, 사용자 결정). 이 문서의 실행 ID 표시 관련 내용은 더 이상 적용되지 않는다.
- 날짜: 2026-11-09
- 범위: frontend
- 결정한 사람: 강태훈
- 관련: Jira ROC-62(이 작업), ROC-61(화면·목), ROC-219(결과 항목 렌더링·charts), ROC-220(실패 문구 분리), ROC-222(오늘 생성 가능 버튼), ROC-64(재시도·대시보드 이동), ROC-230(backend 생성 기록 API), ROC-210(ai charts 출력), 공통 ADR-017·053·061(제안), backend ADR `2026-11-04-insight-jobs`·`2026-11-05-insight-result-reuse`·`2026-11-06-insight-generation-times`·`2026-11-09-insight-history`·`2026-11-09-insight-failure-codes`

## 배경
ROC-61·229는 인사이트 화면을 목(`createMockInsightApi`·`createMockInsightHistoryApi`)으로 만들었다. ROC-62에서 실제 backend API에 연결하는데, 목의 결과 모양(`evidence.unit`, `result.generatedAt`, `result.traceId`)이 ADR-061(제안)과 실제 backend·ai 구현과 달라 기준을 먼저 정해야 했다. 생성 기록 목록·상세 API(ROC-230)가 backend에 이미 들어와, 기록 연동을 어느 작업에서 할지와 폴링을 언제 멈출지도 정해야 했다.

## 결정
1. **결과 타입은 ADR-061(제안)과 실제 backend·ai 구현을 기준으로 맞춘다.**
   - `evidence`는 `{ metric, value }`이고 `unit`이 없다. 단위는 지표 이름 끝에 있다(`(%)`·`(원)`·`(배)`·`(%p)`, 없으면 개수). 비율은 퍼센트 값이다(17.7 = 17.7%).
   - `checks`는 5개(`schema`·`numbers`·`bannedPhrases`·`smallSample`·`judgement`)이고, 모두 `pass`인 결과만 보여 준다(ADR-017). `judgement`가 없거나 `pass`가 아니어도 표시하지 않는다.
   - `charts`(`{ summary, target, improve, risk, limit }: boolean`)는 선택 필드로 받아 둔다. ai는 아직 내보내지 않는다(ROC-210). 렌더링은 ROC-219 범위다. (위치는 `result.insight.charts`다. 2026-11-10-insight-result-item-fallback.md)
   - `generatedAt`·`traceId`·`insightId`·`regenerableAt`은 결과 안이 아니라 작업 응답 최상위에 있다.
   - 이전 모양(`unit`, `result.generatedAt`, `result.traceId`)이 와도 깨지지 않게 관대하게 읽는다.
2. **생성 기록 목록·상세 API(ROC-230) 연동도 ROC-62에서 한다.**
   - ROC-222에는 목록 응답의 `canCreateToday`·`regenerableAt`으로 버튼 상태를 서버 기준으로 바꾸는 일만 남긴다.
   - ROC-62에서는 두 값을 타입에 받아 두기만 하고 버튼 로직은 바꾸지 않는다.
3. **폴링 상한은 5분이다.** 접수 뒤 5분 안에 끝나지 않으면 폴링을 멈추고 일반 실패로 보여 준다. 사용자는 다시 시도할 수 있다.

## 구현하면서 정한 기본값 (확인 필요 항목 참고)
- 접수 응답이 이미 `COMPLETED`(같은 날 결과 재사용)면 2초를 기다리지 않고 바로 작업 조회를 한 번 한다(ADR-053, backend ADR의 FE 후속). 결과를 받기 전까지 화면은 실패가 아니라 진행 중(`CREATED`)으로 보인다.
- 늦게 온 완료 응답(화면을 떠났거나 같은 상품·기간을 다시 시작함)은 생성 기록에 넣지 않는다.
- 작업 조회 중 오류
  - 5xx(503 `AI_UNAVAILABLE`·504 `AI_TIMEOUT`·500)와 연결 실패는 작업이 그대로라 다음 조회가 다시 시도한다. 5분 상한은 그대로 적용된다.
  - 404 `JOB_NOT_FOUND`·403·예상과 다른 응답 등은 다시 해도 같아 멈추고, 접수 거절과 같은 `rejected` 상태로 코드를 넘긴다. 사용자는 다시 요청할 수 있다.
- 상한에 걸린 작업은 마지막으로 받은 실행 ID를 남기고 `FAILED`(client 코드 `INSIGHT_POLL_TIMEOUT`)로 보인다. 화면은 일반 실패(`failed`)로 그린다.
- 모르는 작업 상태는 `FAILED`로 읽는다. 완료인데 `result`가 없거나 `result.insight`가 객체가 아니거나 `checks`가 객체가 아니면 문장·숫자를 지어내지 않고 예상과 다른 응답 오류로 처리한다. (`insight` 안의 항목이 빠지거나 타입이 다른 경우는 2026-11-10-insight-result-item-fallback.md가 항목 단위 대체 문구로 바꿨다.)
- 생성 기록 목록에서 `id`·`generatedAt`을 읽을 수 없는 항목은 건너뛰고, `canCreateToday`가 `false`가 아니면 `true`로 읽는다.
- 새로 만든 결과를 기록에 넣을 때 기록 id는 작업 응답의 `insightId`를 쓴다. 없으면(저장 전·저장 실패) `jobId`로 대신한다.
- 화면이 읽는 `result.traceId`·`result.generatedAt`은 작업 응답 최상위(새 결과) 또는 목록 기록(상세 결과)의 값을 결과에 채워서 쓴다(`withResultMeta`). 결과 안에 값이 있으면 그것을 우선한다.
- `AI_BUDGET_EXCEEDED`(503)는 서버 문구를 그대로 안내에 쓴다(기존 `getApiErrorMessage`는 5xx를 "서버와 연결하지 못했어요"로 바꿔 "리포트 생성을 일시 중단했어요. …" 문장이 어색해진다).
- 목은 화면 기본값이 아니라 테스트·상태 미리보기(`/__dev/screens`) 픽스처로만 남긴다. 화면 기본값은 실제 API(`src/api/insights.ts`)다.

## 고려한 대안
- 결과 타입을 이전 모양(`unit`, 결과 안의 `generatedAt`·`traceId`)으로 유지하고 연동 계층에서 변환한다: ai·backend가 이미 새 모양을 내보내므로 타입을 두 벌로 관리하게 된다.
- 기록 연동을 ROC-222로 미룬다: ROC-222는 서버 값으로 버튼을 바꾸는 일이라, 목록·상세가 먼저 연결돼야 하고 backend API가 이미 있다.
- 폴링 상한 없이 서버 보관 기간(24시간)에 맡긴다: 화면이 무한히 "생성 중"에 머문다.
- 조회 오류를 모두 멈춤으로 처리한다(기존 목 흐름): AI 연결이 잠깐 끊기면 서버 작업은 살아 있는데 화면만 실패로 끝난다.

## 영향
- 바뀌는 것: frontend `src/api/insights.ts`·`insightGuards.ts`(새로), `src/pages/insights/`의 `insightTypes.ts`·`useInsightJob.ts`·`useInsightHistory.ts`(`list` 응답 모양)·`insightFormat.ts`(검사 5개)·`insightView.ts`·`InsightsContainer.tsx`(실제 API 기본 연결), 테스트 가짜 서버(`src/test/insightApi.ts`)
- 수정해야 할 문서(목록만)
  - 백엔드 API 명세서 §11(인사이트 접수·작업 조회): 접수 202 `COMPLETED`의 `regenerableAt`, 작업 조회 최상위 `generatedAt`·`regenerableAt`·`insightId`, 실패 `error.code`가 `NO_DATA`·`INSIGHT_FAILED` 두 가지이고 `message`가 서버 고정 문장이라는 점, `result`의 `evidence`에 `unit`이 없고 `checks`가 5개라는 점, `traceId`·`generatedAt`은 결과 안이 아니라는 점, 접수 오류 코드(`PRODUCT_NOT_FOUND`·`INVALID_RANGE`·`NO_DATA`·`AI_UNAVAILABLE` 등)
  - 백엔드 API 명세서 §12(생성 기록): 목록 응답 `{ from, to, items, canCreateToday, regenerableAt? }`와 상세 응답이 저장된 결과 JSON 그대로라는 점, `NOT_FOUND`·`INVALID_INPUT` 오류
- 후속 작업: ROC-219(근거 지표 표기를 지표 이름 끝 단위 규칙으로, 항목 렌더링·charts), ROC-220(실패 문구 `NO_DATA`/`INSIGHT_FAILED` 분리), ROC-222(`canCreateToday`·`regenerableAt`으로 버튼 상태), ROC-64(재시도·대시보드 이동)

## 확인 필요
- 폴링 상한에 걸렸을 때 안내 문구("생성이 오래 걸리고 있어요. 잠시 후 다시 시도해 주세요.")는 구현하면서 정했다. 서버는 상한 이후에도 작업을 계속할 수 있어, 다시 시도하면 같은 기간의 진행 중 작업의 `jobId`를 돌려받을 수 있다(backend 중복 방지).
- 조회 오류 중 "다시 시도할 것"의 기준을 5xx·연결 실패로 잡았다. 429 등 그 밖의 오류를 다시 시도할지는 정하지 않았다.
- `insightId`가 없는 완료 응답(저장 실패)의 기록은 `jobId`를 id로 임시로 둔다. 서버에 없는 기록이라 세션 동안(목록을 다시 불러와도) 화면에 남고 새로고침하면 사라진다. 그 id로 상세를 부르면 backend가 400 `INVALID_INPUT`을 줄 수 있어 결과를 화면 안에 두고 부르지 않는다. 생성 시각이 응답에 없으면(서버는 늘 주므로 거의 없다) 이 브라우저의 현재 시각으로 임시로 채운다. 저장 실패를 사용자에게 알릴지는 정하지 않았다.
- 검사 5개 중 `judgement`가 빠진 결과(이전 ai 버전 저장분)는 "검사를 통과하지 못한 리포트"로 보인다. 이전 저장분을 보여 줄지는 정하지 않았다.
- 근거 지표 값은 지금 `unit`이 없으면 숫자 그대로 보인다(예: 17.7). 지표 이름 끝 단위(`(%)` 등)를 읽어 표기하는 일은 ROC-219에서 한다. (ROC-219에서 구현: 2026-11-10-insight-result-item-fallback.md)
