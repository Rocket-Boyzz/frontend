Feature: 행동 이벤트 수집
  소비자의 상세 조회·장바구니 담기·가상 구매를 behaviorEvent에 추가만 한다.
  상세 조회·장바구니 담기는 브라우저가 이벤트 ID를 만들어 보내고, 같은 ID는 한 번만 저장한다.
  가상 구매 이벤트는 주문 API가 주문과 함께 기록하고, 브라우저가 보내면 거절한다. 소비자 속성은 서버가 프로필에서 채운다.
  근거: ADR-015, ADR-026, ADR-028(제안), 데이터 스키마 behaviorEvent, 백엔드 API 명세(POST /events)

  Background:
    Given 20대 여성 소비자 C1이 로그인해 있고
    And 진열 중인 상품 A의 제시 가격은 3,000원이다

  # 설계 기법: 경계값 (처음 1번 + 재시도 3번)
  # 기준: 연결 실패·시간 초과·5xx·429는 재시도 대상, 대기 1·2·4초(frontend ADR 2026-10-30-behavior-event-delivery)
  # 메모: 재시도 간격·대상 오류는 frontend 구현값. 서비스 플로우 4-4는 "최대 3회"만 정했다
  @TC-EVT-006 @P1 @QA-04 @FE @todo
  Scenario Outline: 이벤트 전송이 실패하면 최대 3번 다시 보낸다
    Given 이벤트 수집 API가 <실패>로 계속 실패하고
    When C1이 상품 A 상세 화면을 보면
    Then 상세 조회 이벤트 전송은 처음 1번과 재시도 3번, 모두 4번 시도된다
    And 상품 A 상세 화면은 그대로 보인다

    Examples:
      | 실패      |
      | 연결 실패 |
      | 503 응답  |

  # 기준: 이벤트는 만들자마자 브라우저 임시 큐에 저장하고 서버가 받은 것만 지운다(frontend ADR 2026-10-30-behavior-event-delivery)
  @TC-EVT-006 @P1 @QA-04 @FE @todo
  Scenario: 재시도까지 실패한 이벤트는 임시 큐에 남는다
    Given 이벤트 수집 API가 연결 실패로 계속 실패하고
    When C1이 상품 A 상세 화면을 보면
    Then 상세 조회 이벤트가 임시 큐에 남는다

  # 설계 기법: 동등 분할 (다시 보내는 계기)
  # 메모: 같은 이벤트 ID로 다시 보내야 서버가 중복을 거른다(TC-EVT-003)
  @TC-EVT-006 @P1 @QA-04 @FE @todo
  Scenario Outline: 임시 큐에 남은 이벤트는 다시 보낼 수 있을 때 같은 이벤트 ID로 보낸다
    Given 상세 조회 이벤트 E1이 임시 큐에 남아 있고
    And 이벤트 수집 API가 다시 응답하고
    When <계기>
    Then 이벤트 E1을 같은 이벤트 ID로 다시 보낸다
    And 서버가 받은 뒤 임시 큐에서 E1이 지워진다

    Examples:
      | 계기                          |
      | 네트워크 연결이 돌아오면      |
      | C1이 서비스를 다시 열면       |

  # 기준: 400 INVALID_EVENT를 받으면 details.eventIds의 이벤트만 버리고 나머지는 바로 다시 보낸다(frontend ADR 2026-10-30-behavior-event-delivery)
  @TC-EVT-008 @P0 @NFR-002 @FE @todo
  Scenario: 묶음 중 일부가 거부되면 거부된 이벤트만 버리고 나머지는 다시 보낸다
    Given 임시 큐에 상세 조회 이벤트 E1·E2·E3이 있고
    And 이벤트 수집 API가 E2만 틀렸다고 거부하고
    When 임시 큐의 이벤트를 보내면
    Then E1과 E3을 다시 보낸다
    And 임시 큐에서 E2가 지워진다
