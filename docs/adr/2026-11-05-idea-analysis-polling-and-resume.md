# 1차 분석 작업 조회: 서버 상태만 표시하고, 진행 중 작업을 보관해 이어 조회한다

- 상태: 확정
- 날짜: 2026-11-05
- 범위: frontend
- 결정한 사람: 강태훈
- 관련: Jira ROC-42(1차 분석 연동), ROC-197, backend `docs/adr/2026-11-04-idea-analysis.md`(ROC-195), 관련 ADR [1차 분석 결과·입력 보관](2026-11-03-idea-analysis-storage-and-start-route.md), Figma SCR-017 분석 중 `171:3105`

## 배경
ROC-42에서 1차 분석을 목에서 실제 API(`POST /api/v1/idea-analyses`, `GET /api/v1/ai-jobs/{jobId}` 2초 조회)로 바꿨다.
서버가 주는 작업 상태는 `CREATED`·`RUNNING`·`COMPLETED`·`FAILED`뿐이다. 그런데 Figma SCR-017 분석 중 화면은 "카테고리 분류 완료 / 가격 참고 진행 중 / 키워드 트렌드 대기"처럼 단계마다 상태가 다르다.
또 네이버 조회는 작업 조회 요청이 들어와야 진행된다. 화면이 조회를 멈추면 분석도 멈추고, 30분 뒤 `WAIT_EXPIRED`로 실패한다(backend ADR).

## 결정
1. **분석 중 단계 표시**
   - 서버 상태만 반영한다. `CREATED`(접수 요청 중·첫 조회 전 포함)면 세 단계 모두 "대기", `RUNNING`이면 모두 "진행 중"이다.
   - "완료"로는 바꾸지 않는다(`agentStatusesForRunning`).
   - Figma의 단계별 상태 칩은 서버가 단계를 알려 주지 않아 보류한다. 기존 `AgentRow`·토큰은 그대로 쓴다.
2. **진행 중 작업 보관**
   - 접수에 성공하면 localStorage `naeil.biz.ideaJob`에 `{ jobId, oneLiner, startedAt }`를 둔다.
   - SCR-017에 다시 들어오면 새로 접수하지 않고 그 `jobId`로 이어서 조회한다. 첫 조회는 바로, 그 뒤는 2초 간격이다. 한 줄 소개 입력칸도 보관한 소개로 채운다.
   - 지우는 때: `COMPLETED`(결과는 `naeil.biz.ideaAnalysis`에 저장), `FAILED`, 조회 4xx(404 `JOB_NOT_FOUND`·403 `FORBIDDEN_COMPANY` 등), 응답 모양 오류, 사용자 취소(분석 중 시작 방식 탭 전환·"입력 수정"), 로그아웃·세션 만료·새 로그인(`clearIdeaAnalysisStorage`).
   - 남기는 때: 화면을 떠나 조회가 멈출 때, 일시 오류(연결 끊김·5xx·시간 초과)로 실패 화면이 뜰 때. 서버 작업은 살아 있을 수 있다.
   - 접수 응답이 화면을 떠난 뒤 도착하면 보관하지 않는다.
3. **조회 재시도**
   - 기존 `shouldRetryQuery`를 쓴다. 연결 끊김·5xx는 연속 2번(`MAX_QUERY_RETRIES`)까지 폴링 간격(2초)으로 다시 조회한다. 한 번 성공하면 연속 실패 횟수를 다시 센다.
   - 4xx·응답 모양 오류·시간 초과는 바로 실패다.
4. **접수는 자동 재시도하지 않는다**
   - `POST /idea-analyses`는 실패해도 자동으로 다시 보내지 않는다. 서버가 중복 요청을 막지 않으므로, 같은 소개로 작업이 둘 생기지 않게 한다.
   - 사용자가 "다시 시도"를 누르면 새로 접수한다. 분석 중에는 버튼과 폼 제출을 막는다.

## 고려한 대안
- 조회 횟수로 단계를 넘기는 기존 목 방식: 실제와 다른 진행을 보여 주게 되어 택하지 않았다.
- 보관하지 않기(화면을 떠나면 끝): 새로고침 한 번에 분석이 멈추고 30분 뒤 실패해 택하지 않았다.
- 취소해도 보관 남기기: 그만둔 분석이 새로고침 뒤 되살아나 택하지 않았다.
- 접수 자동 재시도: 중복 작업과 AI 비용이 생겨 택하지 않았다.

## 영향
- 바뀌는 것: `src/api/ideaAnalyses.ts`·`ideaAnalysisGuards.ts`, `src/pages/biz/useIdeaAnalysis.ts`·`ideaAnalysisStorage.ts`·`ideaAnalysisText.ts`·`ProductCreateContainer.tsx`
- 수정해야 할 문서: Figma SCR-017 분석 중(`171:3105`)의 칩. 디자인 담당에게 알린다.
- 후속 작업: 없음

## 확인 필요
- 디자인 쪽에서 "서버 상태만 아는 분석 중" 프레임이 필요한지.
- 시간 초과(timeout)도 일시 오류로 보고 재시도할지. 지금은 바로 실패하고 보관은 남는다.
- backend가 단계별 진행 상태를 주게 되면 결정 1을 다시 본다.
