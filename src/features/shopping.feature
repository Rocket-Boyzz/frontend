Feature: 가상 구매와 주문 내역
  가상 구매는 실제 결제·주문·배송을 일으키지 않는다. 소비자는 본인 가상 주문만 조회한다.
  근거: ADR-009, ADR-012, 요구사항 BR-001·FR-049, 데이터 스키마(virtualOrder·virtualOrderItem)

  Background:
    Given 진열 중인 상품 A의 가격은 3,000원이다

  # 화면 확인용으로 나눈 시나리오. 주문 저장·외부 결제는 위 시나리오(@BE)가 확인한다
  # 메모: "실제 지출 0원" 표시 문구는 화면 흐름도 SCR-010 기준
  @TC-SHOP-016 @P0 @BR-001 @AC-08 @FE @E2E
  Scenario: 가상 구매를 완료하면 주문 완료 화면에 실제 지출 0원이 보인다
    Given 소비자 C1이 로그인해 있고
    When C1이 상품 A를 2개 바로 구매하면
    Then 주문 완료 화면에 실제 지출 0원이 보인다

  # 화면 확인용 시나리오(SCR-011 마이페이지 주문 내역, frontend ROC-39). 주문 데이터의 정확성은 위 시나리오(@BE)가 확인한다
  # 메모: 가상 배송 진행 5단계(공통 ADR-051, 제안)와 소셜 로그인 제공자 표시(frontend ADR)는 RTM 요구사항이 없어 시나리오로 쓰지 않았다. 요구사항 추가 여부 확인 필요
  @TC-SHOP-011 @P1 @FR-049 @FE
  Scenario: 주문 내역에 주문번호·주문 시각·품목·합계가 보인다
    Given 소비자 C1이 2026-11-05T03:00:00Z에 상품 A를 2개 산 가상 주문 O1이 있고
    When C1이 주문 내역 화면을 보면
    Then O1 카드에 주문번호가 보인다
    And O1 카드의 주문 시각은 한국 시간 12:00으로 보인다
    And O1 카드에 품목 상품 A 수량 2와 합계 6,000원이 보인다

  @TC-SHOP-011 @P2 @FR-049 @FE
  Scenario: 주문이 없으면 주문 내역이 없다는 안내가 보인다
    Given 소비자 C1의 가상 주문이 없고
    When C1이 주문 내역 화면을 보면
    Then 주문 내역이 없다는 안내가 보인다

  @TC-SHOP-011 @P2 @FR-049 @FE
  Scenario: 주문 내역을 불러오지 못하면 다시 시도할 수 있다
    Given 주문 내역 조회가 실패하고
    When C1이 주문 내역 화면을 보면
    Then 다시 시도 버튼이 보인다

  @TC-SHOP-011 @P2 @FR-049 @FE
  Scenario: 주문이 더 있으면 주문 더 보기 버튼이 보인다
    Given 소비자 C1의 가상 주문이 한 번에 보이는 수보다 많고
    When C1이 주문 내역 화면을 보면
    Then 주문 더 보기 버튼이 보인다

  # 메모: test-data/seed.sql에는 테스트 상품(upcoming)이 없다. E2E를 돌리려면 승인된 테스트 상품 시드가 필요하다
  # 메모: 소비자 화면에서 기존 상품과 테스트 상품을 구분해 표시하는지는 정해지지 않았다(테스트 상품은 브랜드명 없이 진열, project-context 11-1)
  @TC-SHOP-002 @P1 @FR-023 @BE @FE @E2E @todo
  Scenario: 장보기 상품 목록에 기존 상품과 테스트 상품이 함께 나온다
    Given 진열 중인 기존 상품 B와 진열 중인 테스트 상품 T가 같은 카테고리에 있고
    And 소비자 C1이 로그인해 있고
    When C1이 장보기 상품 목록을 보면
    Then 목록에 상품 B와 상품 T가 모두 있다

  @TC-SHOP-003 @P1 @FR-024 @FE @todo
  Scenario: 장보기에서 카테고리를 고르면 그 카테고리 검색 결과가 보인다
    Given 카테고리 M의 검색 결과가 상품 B와 C이고
    And 소비자 C1이 로그인해 있고
    When C1이 장보기에서 카테고리 M을 고르면
    Then 상품 B와 C만 보인다

  # 메모: 안내 문구는 API 명세 §8 "조건에 맞는 상품이 없습니다."와 카테고리 바로가기(backend ADR 2026-11-02-shopping-search 영향). 화면 문구는 Figma SCR-006 97:251 기준으로 확인 필요
  @TC-SHOP-004 @P2 @FR-024 @FE @todo
  Scenario: 검색 결과가 없으면 결과 없음 안내가 보인다
    Given 키워드 "수박"의 검색 결과가 없고
    And 소비자 C1이 로그인해 있고
    When C1이 키워드 "수박"으로 상품을 검색하면
    Then 조건에 맞는 상품이 없다는 안내가 보인다

  @TC-SHOP-005 @P1 @FR-025 @FE @E2E @todo
  Scenario: 상품 상세 화면에 상품명·가격·용량/구성·소개문·대표 이미지가 보인다
    Given 소비자 C1이 로그인해 있고
    When C1이 상품 A 상세 화면을 보면
    Then 상품 A의 상품명, 가격 3,000원, 용량/구성, 소개문, 대표 이미지가 보인다

  # 기준: 장바구니는 서버 API 없이 브라우저에 저장한다(BR-008, API 명세 §8)
  # 메모: 같은 상품을 다시 담으면 한 행으로 합치고 99개까지(frontend ADR 2026-11-09-local-cart-storage), 계정별 저장 키는 frontend 구현 결정. 요구사항에는 없다
  @TC-SHOP-006 @P1 @FR-027 @BR-008 @FE @E2E @todo
  Scenario: 상품을 장바구니에 담으면 장바구니에 담은 수량이 보인다
    Given 소비자 C1이 로그인해 있고
    When C1이 상품 A를 2개 장바구니에 담으면
    Then 장바구니에 상품 A 수량 2가 보인다

  @TC-SHOP-006 @P1 @FR-027 @BR-008 @FE @todo
  Scenario: 장바구니에 담은 상품은 페이지를 새로 불러와도 남아 있다
    Given 소비자 C1이 로그인해 있고
    And C1이 상품 A를 2개 장바구니에 담았고
    When C1이 페이지를 새로 불러오면
    Then 장바구니에 상품 A 수량 2가 보인다

  # 메모: cart_add는 담기로 수량이 실제로 늘었을 때만 1건 보낸다(공통 ADR-059). 서버 저장은 TC-EVT-001이 확인한다
  @TC-SHOP-006 @P1 @FR-027 @BR-008 @FE @todo
  Scenario: 상품을 장바구니에 담으면 장바구니 담기 이벤트를 한 번 보낸다
    Given 소비자 C1이 로그인해 있고
    When C1이 상품 A를 2개 장바구니에 담으면
    Then 상품 A의 장바구니 담기 이벤트를 한 번 보낸다

  # 설계 기법: 경계값 (수량 1, 99)
  # 메모: 수량 변경·빼기는 장바구니 담기 이벤트를 보내지 않는다(공통 ADR-059)
  @TC-SHOP-007 @P1 @FR-027 @FE @todo
  Scenario Outline: 장바구니에서 수량을 바꾸면 바꾼 수량이 남는다
    Given 소비자 C1이 로그인해 있고
    And C1이 상품 A를 2개 장바구니에 담았고
    When C1이 장바구니에서 상품 A 수량을 <바꾼 수량>으로 바꾸면
    Then 장바구니에 상품 A 수량 <바꾼 수량>이 보인다
    And 장바구니 담기 이벤트를 더 보내지 않는다

    Examples:
      | 바꾼 수량 |
      | 1         |
      | 3         |
      | 99        |

  # 설계 기법: 경계값 (수량 0이면 제거)
  # 메모: 별도 삭제 버튼 없이 수량 1에서 줄이기("장바구니에서 빼기")가 삭제다(frontend CartModal)
  @TC-SHOP-007 @P1 @FR-027 @FE @todo
  Scenario: 장바구니에서 수량을 0으로 줄이면 그 상품이 빠진다
    Given 소비자 C1이 로그인해 있고
    And C1이 상품 A를 1개 장바구니에 담았고
    When C1이 장바구니에서 상품 A 수량을 0으로 바꾸면
    Then 장바구니에 상품 A가 없다
    And 장바구니 담기 이벤트를 더 보내지 않는다

  # 메모: 장바구니 → 가상 결제 연결과 결제 뒤 장바구니 비우기는 frontend ROC-40에서 한다(frontend ADR 2026-11-09-local-cart-storage)
  @TC-SHOP-008 @P1 @FR-026 @FE @E2E @todo
  Scenario: 장바구니에서 가상 결제하면 주문 완료 화면에 실제 지출 0원이 보인다
    Given 소비자 C1이 로그인해 있고
    And C1이 상품 A를 2개 장바구니에 담았고
    When C1이 장바구니에서 가상 결제하면
    Then 주문 완료 화면에 실제 지출 0원이 보인다

  # 기준: Idempotency-Key는 결제 모달을 연 주문 시도마다 새로 만들고, 그 시도 안에서 다시 누르면 같은 값을 쓴다(frontend ProductDetailContainer)
  @TC-SHOP-010 @P0 @FR-026 @FE @todo
  Scenario: 가상 결제가 실패해 다시 결제하면 같은 Idempotency-Key로 다시 보낸다
    Given 소비자 C1이 로그인해 있고
    And C1의 상품 A 바로 구매 요청이 네트워크 오류로 실패했고
    When C1이 결제 화면에서 다시 가상 결제하면
    Then 다시 보낸 주문 요청의 Idempotency-Key는 처음 요청과 같다

  # 메모: 360px에서 가로 스크롤·잘림 같은 배치 확인은 .feature가 아니라 탐색 테스트 기록으로 남긴다(test-cases/README "BDD 형식이 맞지 않는 테스트")
  @TC-SHOP-013 @P2 @NFR-011 @FE @E2E @todo
  Scenario: 360px 화면에서 장보기부터 가상 결제까지 끝낼 수 있다
    Given 소비자 C1이 로그인해 있고
    And 화면 너비가 360px이고
    When C1이 상품 A를 2개 바로 구매하면
    Then 주문 완료 화면에 실제 지출 0원이 보인다

  # 설계 기법: 동등 분할 (장보기 흐름의 화면마다)
  # 메모: 화면 이름은 화면 흐름도 SCR-006 장보기, SCR-007 상품 상세, SCR-008 장바구니, SCR-009 가상 주문·결제
  @TC-SHOP-014 @P2 @NFR-012 @FE @todo
  Scenario Outline: 장보기 흐름 화면의 입력과 버튼에는 모두 접근 가능한 이름이 있다
    Given 소비자 C1이 로그인해 있고
    When C1이 <화면>을 보면
    Then 그 화면의 모든 입력과 버튼에 접근 가능한 이름이 있다

    Examples:
      | 화면                |
      | 장보기 화면         |
      | 상품 A 상세 화면    |
      | 장바구니 화면       |
      | 가상 주문·결제 화면 |

  @TC-SHOP-014 @P2 @NFR-012 @FE @E2E @todo
  Scenario: 키보드만으로 장보기부터 가상 결제까지 끝낼 수 있다
    Given 소비자 C1이 로그인해 있고
    When C1이 키보드만으로 상품 A를 1개 바로 구매하면
    Then 주문 완료 화면에 실제 지출 0원이 보인다
