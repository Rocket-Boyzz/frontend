Feature: 가상 구매와 주문 내역
  가상 구매는 실제 결제·주문·배송을 일으키지 않는다. 소비자는 본인 가상 주문만 조회한다.
  근거: ADR-009, ADR-012, 요구사항 BR-001·FR-049, 데이터 스키마(virtualOrder·virtualOrderItem)

  Background:
    Given 진열 중인 상품 A의 가격은 3,000원이다

  # 화면 확인용으로 나눈 시나리오. 주문 저장·외부 결제는 위 시나리오(@BE)가 확인한다
  @TC-SHOP-016 @P0 @BR-001 @AC-08 @FE @todo
  Scenario: 가상 구매를 완료하면 주문 완료 화면에 실제 지출 0원이 보인다
    Given 소비자 C1이 로그인해 있고
    When C1이 상품 A를 2개 바로 구매하면
    Then 주문 완료 화면에 실제 지출 0원이 보인다
