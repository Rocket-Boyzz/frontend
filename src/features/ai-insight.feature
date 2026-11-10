Feature: AI 인사이트 검증
  인사이트는 서버 집계 결과만 근거로 8개 항목과 차트 표시 여부(charts)를 만들고, 네 가지 검사(schema·numbers·bannedPhrases·smallSample)를
  모두 통과해야 기업에게 보인다. 실패하면 최초 포함 3번까지 다시 만들고, 모두 실패하면 보여주지 않는다.
  다시 만들 때는 직전 검증의 실패 사유를 함께 넘긴다. 8개 항목은 항목마다 서버 판정과 어긋나지 않는지도 검사한다(TC-AI-021~027·030·031, 제안).
  근거: ADR-014, ADR-016, ADR-017, ADR-029(서버 판정), ADR-030(한 줄 결론 추가), ADR-037(판정 검사, 제안),
  AI 서버 API 명세(POST /insights), ai 저장소 ADR 2026-11-02 인사이트 수치 대조 허용 범위와 금지 표현 목록(ROC-158),
  ai 저장소 ADR 2026-11-05 인사이트 카테고리·가격 판정 카드 해석과 검사(ROC-207), ADR-061(charts·강조 표시)

  Background:
    Given 상품 A의 집계 결과가 다음과 같고
      | 지표                | 값  |
      | 고유 조회자 수      | 100 |
      | 고유 가상 구매자 수 | 15  |
      | 가상 구매 전환율(%) | 15  |

  # 기준: 항목별 charts가 false면 그 항목은 문장만 보이고 차트를 그리지 않는다. charts가 없는 이전 저장 결과는 차트를 그린다(ADR-061, frontend InsightReport isChartAllowed)
  # 메모: 차트 숫자는 backend 대시보드 지표로 그린다. 인사이트 결과에는 차트 데이터가 없다. 화면 차트 이름은 frontend InsightReport.tsx
  @TC-AI-032 @P1 @FR-042 @FE @todo
  Scenario: 차트 표시 여부가 false인 항목은 인사이트 리포트에서 차트 없이 문장만 보인다
    Given 인사이트 결과의 charts가 target만 false이고 나머지는 true이고
    When 기업 K가 상품 A의 AI 인사이트 리포트를 보면
    Then "핵심 타깃" 항목에 "고객군별 가상 구매 전환율" 차트가 보이지 않고
    And "관심도·가상 구매 반응" 항목에 "가상 구매 전환율 비교" 차트가 보인다

  # 설계 기법: 예외 흐름 (항목 하나만 잘못 온 결과)
  # 기준: 결과 안 항목 하나가 빠지거나 형식이 다르면 그 항목만 "이 항목을 불러오지 못했어요."로 보이고 나머지는 그대로 보인다
  #   (frontend insightContent readInsightContent, frontend ADR 2026-11-10-insight-result-item-fallback)
  # 메모: 서버는 8개 항목이 모두 채워져야 결과를 내므로(TC-AI-003) 정상 흐름에서는 생기지 않는다. 결과 모양이 어긋나도 리포트 전체가 오류 화면이 되지 않게 하는 방어 동작이다
  @TC-AI-034 @P2 @FR-042 @FE @todo
  Scenario: 인사이트 결과의 한 항목만 잘못 오면 그 항목만 대체 문구로 보이고 나머지 항목은 그대로 보인다
    Given 검사를 모두 통과한 인사이트 결과에서 risk 항목이 빠져 있고
    When 기업 K가 상품 A의 AI 인사이트 리포트를 보면
    Then "위험 요인" 항목에 "이 항목을 불러오지 못했어요."가 보이고
    And "핵심 타깃" 항목에 결과의 target 문장이 보인다

  # 설계 기법: 경계값 (화면에서 같아 보이는 전환율)
  # 기준: 한 줄 결론 옆 대표 핵심 타깃과 "핵심 타깃" 항목의 막대는 서버가 정한 순위(keyTargetGap.first, keyTargetGroups 순서)를 그대로 쓰고
  #   화면에서 전환율을 다시 비교하지 않는다. 서버는 화면에 보이는 전환율(소수 셋째 자리)로 순위를 매긴다(backend ROC-212, frontend ADR 2026-11-10-key-target-server-ranking)
  # 메모: 화면이 따로 고르면 화면의 1위가 리포트 문장·대시보드의 핵심 타깃과 어긋날 수 있다(frontend ROC-244)
  @TC-AI-035 @P1 @FR-042 @FE @todo
  Scenario: 인사이트 리포트의 대표 핵심 타깃과 핵심 타깃 막대는 서버가 정한 순위를 따른다
    Given 서버가 고른 핵심 타깃 후보가 20대 여성, 30대 여성 순이고
    And 두 고객군의 가상 구매 전환율이 모두 18.0%이고
    When 기업 K가 상품 A의 AI 인사이트 리포트를 보면
    Then 한 줄 결론 옆 핵심 타깃 수치는 20대 여성 18.0%이고
    And "핵심 타깃" 항목의 막대는 20대 여성, 30대 여성 순서다

  # 기준: 오늘 새로 만들 수 있는지는 생성 기록 목록의 서버 값(canCreateToday)만 따르고 브라우저 시각으로 판단하지 않는다.
  #   같은 날 다시 요청해 서버가 저장된 결과를 다시 주면 그 리포트를 보이고 새로 만들기를 막는다(frontend ADR 2026-11-10-insight-create-lock-by-server, ROC-222)
  # 메모: PC 시계가 서버와 달라도 결과가 같아야 한다. 시계가 하루 앞·뒤인 경우는 frontend 단위 테스트가 확인한다
  # 설계 기법: 상태 변화 (오늘 만든 기록이 있음)
  @TC-AI-028 @P1 @FR-041 @NFR-009 @FE @todo
  Scenario: 오늘 이미 만든 리포트가 있으면 새로 만들기를 막고 자정 이후 다시 만들 수 있다고 안내한다
    Given 기업 K가 오늘 상품 A의 리포트를 이미 만들었고
    When 기업 K가 같은 기간으로 상품 A의 AI 인사이트 탭을 열면
    Then 새로 만들기 버튼은 누를 수 없고
    And "오늘 이미 만들었어요. 자정(00:00) 이후 다시 만들 수 있어요."가 보인다

  # 설계 기법: 상태 변화 (화면을 연 뒤 다른 기기에서 만든 경우)
  @TC-AI-028 @P1 @FR-041 @NFR-009 @FE @todo
  Scenario: 화면을 연 뒤 다른 기기에서 오늘 만든 리포트가 있으면 리포트 만들기를 눌렀을 때 그 리포트를 보이고 새로 만들기를 막는다
    Given 기업 K가 상품 A의 AI 인사이트 탭을 연 뒤 다른 기기에서 같은 기간의 리포트를 오늘 만들었고
    When 기업 K가 상품 A의 AI 인사이트 탭에서 리포트 만들기를 누르면
    Then 다른 기기에서 만든 리포트가 보이고
    And 새로 만들기 버튼은 누를 수 없다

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
  @TC-AI-016 @P1 @QA-05 @FE @E2E
  Scenario: 리포트 생성이 실패하면 실패 안내와 함께 대시보드로 가는 링크를 보여준다
    Given 상품 A의 AI 인사이트 작업이 실패하고
    When 기업 K가 상품 A의 AI 인사이트 탭에서 리포트 만들기를 누르면
    Then "리포트를 만들지 못했어요."가 보이고
    And "대시보드에서 지표 보기" 링크가 보인다

  @TC-AI-016 @P1 @QA-05 @FE @E2E
  Scenario: 리포트 생성이 실패한 뒤에도 대시보드 화면에서 지표를 볼 수 있다
    Given 상품 A의 AI 인사이트 작업이 실패했고
    When 기업 K가 상품 A의 대시보드 화면을 열면
    Then 고유 조회자 자리에 100명이 보이고
    And 가상 구매 전환율 자리에 15.0%가 보인다

  # 기준: "대시보드에서 지표 보기"는 보던 상품·기간을 대시보드로 가져간다(frontend ADR 2026-11-10-biz-admin-selection-in-url, ROC-64).
  #   기간 선택지는 전체(기본)·최근 2주·최근 1주이고, 최근 1주는 운영 기간이 7일보다 길 때만 있다(frontend dashboardPeriods)
  # 메모: 상품 목록의 첫 상품과 기본 기간(전체)이 아닌 선택으로 확인해야 기본값으로 열리는 경우와 구별된다
  @TC-AI-016 @P1 @QA-05 @FE @todo
  Scenario: 리포트 생성이 실패한 뒤 대시보드 링크를 누르면 보던 상품과 기간의 대시보드가 열린다
    Given 기업 K가 AI 인사이트 탭에서 상품 목록의 두 번째 상품 C와 기간 최근 1주를 고른 뒤 리포트 생성이 실패했고
    When 기업 K가 "대시보드에서 지표 보기" 링크를 누르면
    Then 대시보드 화면에서 상품 C와 기간 최근 1주가 선택돼 있다

  # 기준: 예산 상한은 일시 중단 안내로 보이고 다시 시도 버튼을 두지 않는다. 대시보드 경로는 그대로 둔다(frontend InsightFailureNotice paused, ROC-220)
  @TC-AI-018 @P2 @NFR-009 @FE @todo
  Scenario: 예산 상한으로 리포트를 만들지 못하면 일시 중단 안내를 보이고 다시 시도 버튼은 두지 않는다
    Given 인사이트 요청이 503 AI_BUDGET_EXCEEDED로 거절되고
    When 기업 K가 상품 A의 AI 인사이트 탭에서 리포트 만들기를 누르면
    Then "리포트 생성을 일시 중단했어요."가 보이고
    And 다시 시도 버튼은 보이지 않는다
    And "대시보드에서 지표 보기" 링크가 보인다
