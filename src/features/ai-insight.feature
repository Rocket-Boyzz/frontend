Feature: AI 인사이트 검증
  인사이트는 서버 집계 결과만 근거로 8개 항목을 만들고, 네 가지 검사(schema·numbers·bannedPhrases·smallSample)를
  모두 통과해야 기업에게 보인다. 실패하면 최초 포함 3번까지 다시 만들고, 모두 실패하면 보여주지 않는다.
  다시 만들 때는 직전 검증의 실패 사유를 함께 넘긴다. 8개 항목은 항목마다 서버 판정과 어긋나지 않는지도 검사한다(TC-AI-021~027·030·031, 제안).
  근거: ADR-014, ADR-016, ADR-017, ADR-029(서버 판정), ADR-030(한 줄 결론 추가), ADR-037(판정 검사, 제안),
  AI 서버 API 명세(POST /insights), ai 저장소 ADR 2026-11-02 인사이트 수치 대조 허용 범위와 금지 표현 목록(ROC-158),
  ai 저장소 ADR 2026-11-05 인사이트 카테고리·가격 판정 카드 해석과 검사(ROC-207)

  Background:
    Given 상품 A의 집계 결과가 다음과 같고
      | 지표                | 값  |
      | 고유 조회자 수      | 100 |
      | 고유 가상 구매자 수 | 15  |
      | 가상 구매 전환율(%) | 15  |

  # 설계 기법: 상태 변화 (생성 중 화면)
  # 기준: 화면은 작업 조회를 2초마다 부르고 CREATED·RUNNING이면 생성 중 화면을 보인다. 실행 ID는 생성 중에도 보인다(frontend InsightReportPanel, useInsightJob)
  @TC-AI-002 @P2 @FR-041 @FE @todo
  Scenario Outline: 리포트를 만드는 동안 생성 중 안내와 실행 ID를 보여준다
    Given 인사이트 작업 조회가 상태 <상태>와 실행 ID "trace-001"을 돌려주고
    When 기업 K가 상품 A의 AI 인사이트 탭에서 리포트 만들기를 누르면
    Then "AI가 리포트를 만들고 있어요"가 보이고
    And "실행 ID trace-001"이 보이고
    And "만드는 중…" 버튼은 누를 수 없다

    Examples:
      | 상태    |
      | CREATED |
      | RUNNING |

  @TC-AI-002 @P2 @FR-041 @FE @todo
  Scenario: 인사이트 작업이 실패로 끝나면 생성 중 안내 대신 실패 안내와 실행 ID를 보여준다
    Given 인사이트 작업 조회가 처음에는 RUNNING을, 다음에는 FAILED와 실행 ID "trace-001"을 돌려주고
    When 기업 K가 상품 A의 AI 인사이트 탭에서 리포트 만들기를 누르면
    Then "리포트를 만들지 못했어요."가 보이고
    And "실행 ID trace-001 — 문의할 때 알려 주세요."가 보이고
    And "AI가 리포트를 만들고 있어요"는 보이지 않는다

  # 기준: 요청 전인데 수집된 반응이 없거나 NO_DATA를 받으면 데이터 없음 화면을 보이고 만들기 버튼을 두지 않는다(frontend insightView·InsightReportPanel)
  @TC-AI-015 @P1 @QA-05 @FE @E2E @todo
  Scenario: 조회한 소비자가 없는 상품의 AI 인사이트 탭은 데이터 없음 안내를 보이고 리포트 만들기 버튼을 두지 않는다
    Given 기업 K의 상품 B는 2026-11-01~2026-11-05에 고유 조회자가 0명이고
    When 기업 K가 상품 B의 AI 인사이트 탭을 열면
    Then "아직 이 기간에 조회한 소비자가 없어요"가 보이고
    And 리포트 만들기 버튼은 보이지 않는다

  # 기준: 실패 안내에 다시 시도와 대시보드 경로를 둔다(AC-12, frontend InsightFailureNotice)
  @TC-AI-016 @P1 @QA-05 @FE @E2E @todo
  Scenario: 리포트 생성이 실패하면 실패 안내와 함께 대시보드로 가는 링크를 보여준다
    Given 상품 A의 AI 인사이트 작업이 실패하고
    When 기업 K가 상품 A의 AI 인사이트 탭에서 리포트 만들기를 누르면
    Then "리포트를 만들지 못했어요."가 보이고
    And "대시보드에서 지표 보기" 링크가 보인다

  @TC-AI-016 @P1 @QA-05 @FE @E2E @todo
  Scenario: 리포트 생성이 실패한 뒤에도 대시보드 화면에서 지표를 볼 수 있다
    Given 상품 A의 AI 인사이트 작업이 실패했고
    When 기업 K가 상품 A의 대시보드 화면을 열면
    Then 고유 조회자 자리에 100명이 보이고
    And 가상 구매 전환율 자리에 15.0%가 보인다
