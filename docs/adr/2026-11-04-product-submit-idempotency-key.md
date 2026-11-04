# 진열 요청 Idempotency-Key는 결과를 모를 때만 유지하고 수정본 저장 때 버린다

- 상태: 확정
- 날짜: 2026-11-04
- 범위: frontend
- 결정한 사람: 강태훈
- 관련: Jira ROC-49(요청·재요청·내리기 연동), ROC-48(재요청 화면 연동), backend ADR `2026-10-29-product-review-submit-approve.md`·`2026-10-29-content-check.md`·`2026-11-02-product-review-reject-resubmit.md`, Confluence 백엔드 API 명세서 §6 `POST /product-drafts/{id}/submit`, 요구사항 FR-017·AC-06

## 배경
진열 요청 `POST /product-drafts/{id}/submit`은 `Idempotency-Key` 헤더가 필수다.
backend는 같은 키·같은 요청이면 처음 응답(201)을 재생한다. 업무 오류(4xx)와 저장 중 500은 키 기록까지 롤백한다. 반려 뒤 재요청은 새 키로 보내야 새 심사가 생긴다.
화면이 어떤 경우에 같은 키를 다시 쓰고 어떤 경우에 새 키를 만들지 정해야 중복 심사와 "고친 내용 대신 옛 결과 재생"을 함께 막을 수 있다.

## 결정
- 키 형식은 `submit-{uuid}`(ASCII)다. 등록 건별로 메모리에만 둔다(`src/api/productSubmitAttempts.ts`).
- **유지**: 서버가 처리했는지 알 수 없을 때는 같은 키를 남긴다. 사용자가 다시 누르면 같은 키로 보낸다.
  - 응답 없음(연결 실패, 시간 초과)
  - 5xx 전체(500 포함)
  - 2xx인데 응답 본문 모양이 틀림(`UNEXPECTED_RESPONSE`)
  - 판정 함수는 `isResultUnknown`(`src/api/idempotency.ts`)이다.
- **버림**: 다음 요청은 새 키로 보낸다.
  - 성공(201) 뒤. 그래서 반려 뒤 재요청도 새 키가 된다.
  - 업무 오류(4xx) 뒤
- **reset**: 같은 등록 건의 수정본 저장이 성공하면 남은 키를 버린다. 고친 내용을 보내야 하는데 옛 키로 처음 결과가 재생되는 것을 막는다.
- 재요청에 쓰는 API는 같은 `submitProductDraft`다. 반려된 수정본 그대로면 409 `CONFLICT`이므로, 새 수정본을 저장한 뒤 새 키로 보낸다.

## 고려한 대안
- 연결 실패·시간 초과만 키 유지: 500이나 2xx 본문 오류인데 서버가 실제로는 심사를 만든 경우, 새 키로 다시 보내면 409 `REVIEW_ALREADY_PENDING`을 받는다. 같은 키를 쓰면 롤백된 경우는 재실행되고 커밋된 경우는 재생되므로 어느 쪽이든 맞게 처리돼 고르지 않았다.
- 시도마다 항상 새 키: 응답을 못 받은 요청을 다시 보내면 중복 심사 시도가 되어 고르지 않았다.

## 영향
- 바뀌는 것: SCR-020 진열 요청(`ProductCreateContainer`), `src/api/idempotency.ts`·`productSubmitAttempts.ts`
- 수정해야 할 문서: 없음
- 후속 작업: ROC-48 재요청 화면(SCR-022)도 같은 규칙을 쓴다. 가상 주문의 `ProductDetailContainer.isOrderResultUnknown`(응답 없음·502·503·504)은 같은 개념이지만 아직 따로 있다. 합칠지는 별도로 정한다.

## 확인 필요
- 연결 실패·5xx 뒤 안내 문구는 지금 "서버와 연결하지 못했어요. 잠시 후 다시 시도해 주세요."다. "다시 눌러도 중복 접수되지 않아요"처럼 바꿀지는 정하지 않았다.
