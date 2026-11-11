Feature: 진열 요청과 운영자 승인
  기업은 최신 수정본의 최신 내용 검사가 pass일 때만 진열 요청할 수 있다.
  테스트 상품은 운영자가 승인하기 전까지 장보기에 보이지 않고 행동 이벤트도 받지 않는다.
  기업은 진열 중인 상품을 고칠 수 없고, 승인 없이 내릴 수 있다.
  근거: ADR-006, ADR-017, 데이터 스키마(productDraft·productRevision·productCheck·productReview·categoryPriceStat)

  Background:
    Given 기업 K 계정으로 로그인해 있고
    And 기업 K의 테스트 상품 등록 건 D1이 있다

  # 설계 기법: 동등 분할 (진입 경로 2가지)
  # 메모: 진입 경로 이름은 데스크톱 표기다(frontend CreateFlowHeader). 모바일은 "아이디어 분석부터"·"바로 만들기"로 줄여 보인다
  @TC-REG-015 @P1 @FR-008 @AC-02 @FE @todo
  Scenario Outline: 고른 진입 경로에 따라 첫 입력 화면이 다르다
    Given 기업 K가 상품 등록 시작 화면에 있고
    When 기업 K가 "<진입 경로>"를 고르면
    Then <첫 화면>이 보인다

    Examples:
      | 진입 경로                      | 첫 화면               |
      | 1차 · 아이디어 사전 분석       | 한 줄 소개 입력 화면  |
      | 2차 · 상품 페이지 바로 만들기  | 상품 페이지 작성 화면 |

  @TC-REG-015 @P1 @FR-008 @AC-02 @FE @E2E @todo
  Scenario: 상품 페이지 바로 만들기는 1차 분석 없이 상품 페이지 작성으로 간다
    Given 기업 K가 상품 등록 시작 화면에 있고
    When 기업 K가 "2차 · 상품 페이지 바로 만들기"를 고르면
    Then 상품 페이지 작성 화면이 보이고
    And 1차 분석 결과는 보이지 않는다

  # 메모: 데스크톱 문구 기준(frontend priceReferenceText). 모바일 짧은 문구에는 비교 기준·기준 시점이 없다
  @TC-REG-001 @P0 @FR-007 @AC-03 @FE @todo
  Scenario: 가격 참고 정보는 산출 상품 수·비교 기준·기준 시점과 함께 보인다
    Given 가격 참고 정보가 100g당 중앙값 3000원, 참고 범위 2000원~4000원, 산출 상품 수 12개로 와 있고
    When 기업 K가 가격 참고 정보를 보면
    Then 100g당 중앙값과 참고 범위가 보이고
    And 산출 상품 수 12개, 비교 기준(같은 소분류), 기준 시점(날짜)이 함께 보인다

  @TC-REG-002 @P0 @FR-007 @FE @todo
  Scenario: 가격 참고 정보를 산출할 수 없으면 가격 대신 산출 불가 안내가 보인다
    Given 가격 참고 정보가 산출 불가, 산출 상품 수 4개로 와 있고
    When 기업 K가 가격 참고 정보를 보면
    Then 산출할 수 없다는 안내와 산출 상품 수 4개가 보이고
    And 100g당 가격은 보이지 않는다

  @TC-REG-016 @P0 @BR-015 @AC-03 @FE @todo
  Scenario Outline: 가격 참고 정보가 보여도 테스트 가격 칸은 기업이 입력한 값 그대로다
    Given 상품 페이지 작성 화면의 테스트 가격 칸이 <입력한 가격>이고
    And 세부 카테고리 C의 100g당 중앙값이 3000원이고
    When 기업이 세부 카테고리 C를 고르면
    Then 가격 참고 정보에 100g당 중앙값 3000원이 보이고
    And 테스트 가격 칸은 <입력한 가격> 그대로다

    Examples:
      | 입력한 가격 |
      | 비어 있음   |
      | 1500원      |

  @TC-REG-004 @P1 @FR-014 @FE
  Scenario Outline: 필수 항목이 비어 있으면 그 칸에 안내가 보이고 최종 미리보기로 넘어가지 않는다
    Given 상품 페이지 작성 화면에서 <빠진 항목>을 비워 두었고
    When 기업 K가 최종 미리보기로 넘어가려 하면
    Then <빠진 항목> 칸에 입력 안내가 보이고
    And 최종 미리보기 화면은 보이지 않는다

    Examples:
      | 빠진 항목   |
      | 상품명      |
      | 카테고리    |
      | 테스트 가격 |
      | 용량/구성   |
      | 전체 중량   |
      | 핵심 특징   |
      | 상품 설명   |

  @TC-REG-017 @P1 @FR-015 @FE @todo
  Scenario: 대표 이미지를 올리면 미리보기로 보인다
    Given 기업 K가 상품 페이지 작성 화면에 있고
    When 기업 K가 png 대표 이미지를 올리면
    Then 올린 대표 이미지가 미리보기로 보인다

  @TC-REG-019 @P0 @FR-015 @BR-017 @AC-06 @AIR-002 @FE @E2E @todo
  Scenario: 대표 이미지를 올리지 않으면 최종 미리보기로 넘어가지 않는다
    Given 상품 페이지 작성 화면에서 대표 이미지를 비워 두었고
    When 기업 K가 최종 미리보기로 넘어가려 하면
    Then 대표 이미지 칸에 입력 안내가 보이고
    And 최종 미리보기 화면은 보이지 않는다

  @TC-REG-020 @P0 @FR-019 @AC-05 @FE @todo
  Scenario Outline: 두 진입 경로 모두 최종 미리보기에 입력한 상품 정보가 그대로 보인다
    Given 기업 K가 "<진입 경로>"로 상품 페이지를 작성했고
    When 기업 K가 최종 미리보기를 열면
    Then 상품명·테스트 가격·용량/구성·상품 설명·대표 이미지가 입력한 값 그대로 보인다

    Examples:
      | 진입 경로              |
      | 아이디어 분석부터      |
      | 상품 페이지 바로 만들기 |

  @TC-REG-020 @P0 @FR-019 @AC-05 @FE @E2E @todo
  Scenario: 고친 상품 정보가 최종 미리보기에 반영된다
    Given 상품 페이지 작성 화면에서 상품명을 "구운 김 스낵"에서 "구운 김 칩"으로 고쳤고
    When 기업 K가 최종 미리보기를 열면
    Then 상품명은 "구운 김 칩"으로 보인다

  # 메모: BR-013(낱개 상품만)은 묶음 여부를 자동으로 막는 검사가 없고 운영자 승인 때 확인한다(RTM). 화면에 묶음·옵션 입력이 없는지만 확인한다
  # 메모: 입력 칸(요소) 기준으로 본다. 화면의 안내 문구("맛·색상 옵션은 받지 않아요", "묶음이면 합계로 입력해요")는 대상이 아니다
  @TC-REG-021 @P1 @BR-013 @BR-014 @FE @todo
  Scenario: 상품 페이지 작성 화면에 선택 옵션과 묶음 구성 입력 칸이 없다
    When 기업 K가 상품 페이지 작성 화면을 열면
    Then 맛·색상 같은 선택 옵션 입력 칸은 보이지 않고
    And 묶음·구성 상품 추가 칸은 보이지 않는다

  @TC-REG-021 @P1 @BR-014 @FE @todo
  Scenario: 장보기 상품 상세에 선택 옵션이 없다
    Given D1의 상태가 approved이고
    When 소비자가 D1 상품의 상세 화면에 들어가면
    Then 맛·색상 같은 선택 옵션은 보이지 않는다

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

  # 메모: 화면은 최종 미리보기로 넘어갈 때 수정본을 저장하고 검사 결과를 받아, 미통과면 작성 화면에 머문다(frontend ProductCreatePage applySaveOutcome).
  #   진열 요청 단계의 거부(CONTENT_CHECK_FAILED)는 위 @BE 시나리오가 본다
  @TC-REG-005 @P0 @AIR-004 @AC-06 @FE @E2E @todo
  Scenario: 금지어가 들어간 상품은 최종 미리보기로 넘어가지 못하고 걸린 표현이 보인다
    Given 상품 페이지 작성 화면에서 소개문에 "신라면보다 맛있는"을 넣었고
    When 기업 K가 최종 미리보기로 넘어가려 하면
    Then 걸린 표현 "신라면"이 보이고
    And 최종 미리보기 화면은 보이지 않는다

  @TC-REG-008 @P0 @FR-018 @BR-003 @FE @E2E @todo
  Scenario: 진열된 테스트 상품의 상세 화면에 기업 이름이 보이지 않는다
    Given D1의 상태가 approved이고
    When 소비자가 D1 상품의 상세 화면에 들어가면
    Then D1 상품이 보이고
    And 기업 K의 이름은 보이지 않는다

  @TC-REG-009 @P1 @QA-01 @FE @E2E @todo
  Scenario: 반려된 등록 건을 열면 반려 사유가 보인다
    Given D1이 사유 "상품명에 실제 상표가 들어 있어요"로 반려되었고
    When 기업 K가 D1의 반려 수정 화면에 들어가면
    Then 반려 사유 "상품명에 실제 상표가 들어 있어요"가 보인다

  @TC-REG-010 @P1 @QA-01 @FE @E2E @todo
  Scenario: 반려 사유를 보고 고쳐 다시 요청하면 승인 대기로 바뀐다
    Given D1이 사유 "상품명에 실제 상표가 들어 있어요"로 반려되었고
    And 기업 K가 D1의 반려 수정 화면에서 상품명을 고쳤고
    When 기업 K가 D1의 진열을 다시 요청하면
    Then 진열 요청 완료 화면이 보이고
    And 상품 관리 목록에서 D1은 승인 대기로 보인다

  @TC-REG-013 @P0 @FR-048 @FE @E2E @todo
  Scenario: 기업이 상품을 내리면 장보기에서 사라진다
    Given 기업 K가 진열 중이던 D1 상품을 내렸고
    When 소비자가 장보기에 들어가면
    Then D1 상품은 보이지 않는다
