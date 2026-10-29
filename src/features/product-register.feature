Feature: 진열 요청과 운영자 승인
  기업은 최신 수정본의 최신 내용 검사가 pass일 때만 진열 요청할 수 있다.
  테스트 상품은 운영자가 승인하기 전까지 장보기에 보이지 않고 행동 이벤트도 받지 않는다.
  근거: ADR-006, ADR-017, 데이터 스키마(productDraft·productRevision·productCheck·productReview)

  Background:
    Given 기업 K 계정으로 로그인해 있고
    And 기업 K의 테스트 상품 등록 건 D1이 있다

  # 설계 기법: 상태 전이 (draft → pending → approved / rejected)
  @TC-REG-007 @P0 @FR-017 @BR-002 @AC-07 @BE @FE @E2E @todo
  Scenario Outline: 운영자 승인 전 상품은 장보기에 보이지 않는다
    Given D1의 상태가 <등록 상태>이고
    When 소비자가 장보기 목록을 조회하면
    Then D1의 상품은 목록에 <노출>

    Examples:
      | 등록 상태 | 노출   |
      | draft     | 없다   |
      | pending   | 없다   |
      | rejected  | 없다   |
      | approved  | 있다   |
