# 행동 이벤트 전송: 묶음·재시도·계정·이벤트별 임시 큐

- 상태: 확정
- 날짜: 2026-10-30
- 범위: frontend
- 결정한 사람: 강태훈
- 관련: Jira ROC-52(에픽 ROC-8, 후속 ROC-38·ROC-76), 공통 ADR-015(확정)·ADR-026(제안)·ADR-028(제안), Confluence 서비스 플로우 §4-4, 백엔드 API 명세서 §9, 요구사항 FR-029·FR-030·NFR-001·NFR-002, 관련 ADR [로그인 유지(복원)·만료 처리·로그아웃 이동 방식](2026-10-30-session-restore-expiry-and-logout.md)

> **ROC-76에서 바뀐 부분**: 아래 두 가지는 [목록 노출 이벤트 ADR](2026-11-04-impression-event-tracking.md)로 바뀌었다. 나머지 결정은 그대로다.
> - 임시 큐가 계정당 500건을 넘을 때: "오래된 것부터"가 아니라 오래된 `impression`부터 지우고, `impression`이 없을 때만 다른 이벤트를 오래된 순서로 지운다.
> - 목록 노출: "상품마다 `trackEvent('impression')`"가 아니라 여러 건을 한 번에 넣는 `trackEvents(type, items)`를 쓰고, 보낸 기록(sessionStorage)으로 중복 전송을 막는다.

## 배경

`CLAUDE.md`와 공통 ADR-015는 "브라우저가 이벤트 `id`를 만들어 보내고, 전송 실패 시 최대 3회 재시도, 그래도 실패하면 임시 큐에 두었다가 다시 보낸다. 사용자 화면은 멈추지 않는다"만 정했다.
재시도 대상과 간격, 임시 큐의 저장 위치·한도, 다시 보내는 시점, 로그아웃·계정 전환 때 처리, 묶음 크기는 어느 문서에도 없었다.
ROC-32는 product_view를 실패하면 버리는 단건 전송으로 붙였고, 장바구니(ROC-38)·목록 노출(ROC-76)이 같은 전송을 쓸 예정이라 ROC-52에서 공통으로 정해야 했다.

백엔드 동작(BehaviorEventService·ReceivedEventParser): `POST /events`는 묶음을 받아 202 `{ saved, duplicates }`를 준다. 같은 `id`는 한 번만 저장하고 이미 있으면 `duplicates`에 넣는다. 묶음에 틀린 이벤트가 하나라도 있으면 400 `INVALID_EVENT`로 **묶음 전체**를 거부하고 `details.eventIds`(id를 못 읽으면 `eventIndexes`, 요청 묶음 기준 0부터)에 틀린 것을 담는다. 기업·운영자 403 `CONSUMER_ONLY`, 탈퇴 소비자 403 `ACCOUNT_WITHDRAWN`. consumerId는 토큰의 계정으로 서버가 채운다.

## 결정

### 화면이 쓰는 방법
- 화면은 `trackEvent(eventType, productId, presentedPrice)`(`src/events/trackEvent.ts`) 하나만 부른다. 동기로 바로 끝나고, 기다릴 Promise가 없으며, 예외를 던지지 않는다.
- 이벤트 종류는 `impression`·`product_view`·`cart_add`다. `virtual_purchase`는 서버가 가상 주문 저장과 같은 트랜잭션에서 기록하므로(ADR-028) 브라우저는 보내지 않는다.
- 세션(`getSession()`)이 로그인한 소비자일 때만 기록한다. 비로그인·가입 진행 중·기업·운영자는 만들지도 보내지도 않는다.
- 이벤트 `id`는 uuid v4다. `crypto.randomUUID`가 없는 환경(HTTP)에서는 `crypto.getRandomValues`로 만든다(`src/utils/uuid.ts`, 가상 주문 Idempotency-Key도 같이 쓴다).
- 앱 시작 때 `startEventTracker()`를 한 번 부른다(`src/main.tsx`).

### 임시 큐
- 이벤트를 만들자마자 localStorage에 저장하고(write-through), 서버가 받은 것(`saved`·`duplicates`)만 지운다. 응답 전에 탭이 닫혀도 잃지 않는다.
- 키는 이벤트마다 따로 둔다: `rocket.behaviorEventQueue.v1:<consumerId>:<eventId>`. 넣기는 `setItem`, 지우기는 `removeItem` 하나라서 같은 계정 탭 여럿이 동시에 써도 서로 덮어쓰지 않는다.
- 읽을 때 접두사로 키를 훑어 발생 시각 순으로 보낸다. 계정당 500건을 넘으면 오래된 것부터, 발생 후 7일이 지난 것은 훑을 때 지운다. (ROC-76에서 바뀜: 넘칠 때는 오래된 `impression`부터 지운다. [목록 노출 이벤트 ADR](2026-11-04-impression-event-tracking.md))
- localStorage를 쓸 수 없으면(용량 초과·사생활 보호 모드) 메모리에 두고, 저장소가 다시 되면 이벤트별 키로 옮긴다.

### 묶음
- 1초 안에 생긴 이벤트를 한 요청으로 보낸다. 한 요청은 최대 50건이고, 넘으면 나눠 보낸다. 큐가 50건에 닿으면 1초를 기다리지 않고 보낸다.
- 한 탭에서 진행 중인 전송은 하나뿐이다. 그사이 생긴 계기는 끝난 뒤 한 번만 다시 처리한다.

### 재시도와 응답 처리
| 결과 | 처리 |
|---|---|
| 202 (`saved`·`duplicates`) | 성공. 해당 이벤트를 큐에서 지운다. `duplicates`도 성공(ADR-026) |
| 2xx인데 응답 형식이 다름 | 서버가 받은 것으로 보고 성공 처리 |
| 연결 실패·시간 초과·5xx·429 | 처음 1번 + 재시도 3번, 대기 1·2·4초. 429·503에 `Retry-After`가 있으면 그 이상 기다리고, 30초를 넘으면 기다리지 않고 멈춘다 |
| 401 | apiClient가 이미 토큰을 갱신해 한 번 다시 보낸 뒤라 세션이 끝난 것으로 본다. 큐에 남긴다 |
| 400 `INVALID_EVENT` | `details.eventIds`·`eventIndexes`의 이벤트만 버리고 나머지는 바로 다시 보낸다. 틀린 것을 특정할 수 없으면 그 묶음을 버린다 |
| 403 `CONSUMER_ONLY`·`ACCOUNT_WITHDRAWN` | 그 계정 큐 전체를 버린다(그 계정으로는 저장될 수 없다) |
| 그 밖의 4xx | 그 묶음을 버린다 |

- 재시도까지 실패하면 그 계정은 30초(또는 `Retry-After`만큼) 쉰다. 쉬는 동안 새 이벤트·묶음 타이머·50건 도달로는 보내지 않고 큐에만 넣는다. 오프라인이나 429가 이어질 때 사용자가 움직일 때마다 요청 4번이 반복되는 것을 막는다.
- 버리거나 실패할 때 남기는 로그는 오류 코드와 건수뿐이다. 이벤트 내용·토큰·계정 정보는 남기지 않는다.

### 다시 보내는 시점
- 같은 소비자가 로그인 상태가 될 때(앱 시작 시 복원, 로그인), `online` 이벤트, 탭 숨김·닫힘(`visibilitychange` hidden, `pagehide`). 이 계기들은 쉬는 시간과 상관없이 바로 보낸다.
- 쉬는 시간이 끝난 뒤 다음 이벤트가 생길 때.
- `sendBeacon`은 Authorization 헤더를 붙일 수 없어 쓰지 않는다. 탭을 닫을 때의 전송은 시도에 그칠 수 있지만, 이벤트는 이미 큐에 있어 다음 방문 때 보낸다.

### 계정 분리
- 큐 주인은 세션의 `consumer.id`다. apiClient가 붙이는 accessToken과 같은 세션 객체에서 나온다.
- 로그아웃해도 큐는 그 계정 키에 남기고, 다음에 같은 계정이 로그인하면 보낸다. 다른 계정의 토큰으로는 보내지 않는다(서버가 토큰의 계정 이벤트로 저장하기 때문).
- 요청 직전과 재시도 대기 뒤마다 지금 세션 소비자가 큐 주인인지 확인하고, 다르면 보내지 않고 멈춘다. 쉬는 시간은 실패한 계정에만 적용한다.

## 고려한 대안
- 재시도까지 실패한 뒤에만 큐에 저장: 응답을 기다리는 동안 탭이 닫히면 이벤트를 잃어 고르지 않았다.
- 계정당 키 하나에 배열로 저장: 같은 계정 탭 두 개가 동시에 읽고 고쳐 쓰면 한쪽이 다른 탭의 이벤트를 덮어써 지운다(검토에서 지적). 이벤트별 키로 바꿨다.
- 계정 구분 없는 큐 하나: 로그아웃 뒤 다른 계정으로 로그인하면 앞 사람의 이벤트가 다른 사람 행동으로 저장돼 고르지 않았다.
- `sendBeacon`으로 탭 닫힘 전송: Authorization 헤더를 붙일 수 없어 백엔드가 401로 거부한다.
- 쉬는 시간 없이 새 이벤트마다 재시도: 오프라인·429가 이어지면 요청이 계속 반복돼 고르지 않았다.
- `navigator.locks`로 한 탭만 전송: 이벤트별 키로 덮어쓰기는 막혔고, 두 탭이 같은 이벤트를 동시에 보내도 서버가 `id`로 걸러 `duplicates`로 끝나므로 넣지 않았다.

## 영향
- 바뀌는 것
  - `src/events/`(eventQueueStore·eventTracker·trackEvent), `src/utils/uuid.ts`, `src/api/apiError.ts`(`retryAfterMs`), `src/main.tsx`(시작), `src/pages/shop/ProductDetailContainer.tsx`(product_view를 `trackEvent`로).
  - 장바구니 담기(ROC-38)는 `trackEvent('cart_add', …)`, 목록 노출(ROC-76)은 상품마다 `trackEvent('impression', …)`를 부르기로 했으나, 여러 건을 한 번에 넣는 `trackEvents`로 바뀌었다([목록 노출 이벤트 ADR](2026-11-04-impression-event-tracking.md)).
- 수정해야 할 문서
  - `CLAUDE.md` "이 저장소에서 지킬 것"의 행동 이벤트 목록에 `virtual_purchase`가 남아 있다. ADR-028에 따라 브라우저는 보내지 않는다(문구 수정 여부는 따로 정한다).
- 후속 작업
  - 목록 노출(ROC-76)에서 이벤트가 한꺼번에 많이 생기면 `trackEvent`마다 큐를 훑는 비용이 커진다. 여러 건을 한 번에 넣는 API를 검토한다. → ROC-76에서 `trackEvents(type, items)`로 해결([목록 노출 이벤트 ADR](2026-11-04-impression-event-tracking.md)).
  - 탭 닫힘 전송을 `fetch(…, { keepalive: true })`(Authorization 헤더 가능)로 바꿀지 검토한다.

## 확인 필요
- `src/api/sessionAuth.ts`(ROC-30)의 401 재시도는 그 사이 다른 계정으로 로그인했으면 새 계정 토큰으로 한 번 더 보낸다. 이 경로는 이벤트 모듈의 계정 확인을 거치지 않아 이벤트가 다른 계정으로 저장될 수 있다. 소셜 로그인은 페이지를 다시 불러와 실제로는 드물다. 재시도 전에 토큰의 계정(sub)이 같은지 확인할지 정해야 한다.
- 쉬는 시간 중 `online` 등으로 보낼 때는 서버의 `Retry-After`를 따르지 않는다.
- 500건·7일·30초·50건·1초는 이번에 정한 값이다. 베타 수집률(NFR-001 99%)을 보고 조정할 수 있다.
