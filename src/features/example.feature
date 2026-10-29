# 실행 환경 확인용 예시. 첫 TC .feature가 들어오면 이 파일과 example.feature.spec.tsx를 지운다.
Feature: BDD 실행 환경 확인

  Scenario: 화면에 문구를 그린다
    Given 빈 화면이 준비돼 있고
    When 안녕하세요 문구를 화면에 그리면
    Then 화면에 안녕하세요가 보인다

  @todo
  Scenario: 구현 전 시나리오는 기본 실행에서 빠진다
    Given 빈 화면이 준비돼 있고
    When 안녕하세요 문구를 화면에 그리면
    Then 아직 연결 코드가 없는 문장이다
