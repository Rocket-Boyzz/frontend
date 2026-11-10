# 상품 정보 입력 화면은 목데이터로 먼저 만들고 API 연동은 ROC-44에서 한다

- 상태: 대체됨(→ [2026-11-03-price-stats-median-fields.md](2026-11-03-price-stats-median-fields.md), 가격 통계 필드·모바일 가격 문구 부분)
- 날짜: 2026-11-02
- 범위: frontend
- 결정한 사람: 강태훈
- 관련: Jira ROC-43(상품 정보·가격 참고 입력 UI), ROC-44(입력·가격 참고 데이터 연동), backend ROC-123(카테고리 가격 통계 API)·ROC-172(수정본 필드 변경)·ROC-173(카테고리 목록 API), Confluence 백엔드 API 명세서 `GET /categories`·`GET /categories/{categoryId}/price-stats`, Figma SCR-019 `193:3440`·`50:347`·`50:537`·`53:1312`, 관련 ADR [화면 상태는 화면 Task에서 구성](2026-10-29-screen-states-to-screen-tasks.md), 공통 ADR [ADR-033](https://rocket-boyzz.atlassian.net/wiki/spaces/VZCMZ/pages/8617985/ADR+2026-11-02)(제안)

## 배경
SCR-019 상품 페이지 작성 화면은 카테고리 목록과 카테고리 가격 통계가 있어야 채워진다. 2026-11-02 기준 backend에 `GET /categories`가 없고, 가격 통계 API(ROC-123)는 시작 전이다.
API를 기다리면 11/6 MVP 시연 흐름의 첫 단계인 상품 등록 화면이 늦어진다.

## 결정
- ROC-43은 API를 부르지 않는다. 카테고리 목록과 가격 통계는 목데이터로 넣는다.
- 목데이터는 백엔드 API 명세서의 응답 형식을 그대로 따른다. ROC-44에서 목데이터를 실제 요청으로 바꾸기만 하면 되게 한다.
  - 카테고리: `GET /categories`의 `items[]`(`id`, `parentCategoryId`, `depth`, `name`, `isOpen`, `sortOrder`, `naverCategoryCode`)
  - 가격 통계: `GET /categories/{categoryId}/price-stats`(`status` ok·insufficient, `sampleCount`, `avgPrice`, `refLowPrice`, `refHighPrice`, `methodVersion`, `computedAt`)와 오류 `404 PRICE_STATS_NOT_FOUND`
- 가격 참고 영역의 미선택·로딩·정상·표본 부족·통계 없음·조회 오류 상태는 ROC-43에서 화면으로 만들고, 개발용 화면 상태 미리보기에서 바꿔 볼 수 있게 한다.
- 입력 필드는 공통 ADR-033(제안)을 따른다. 핵심 특징(`keyFeatures`)과 상품 상세 설명(`description`)을 필수로 받고, `companyDescription`은 화면과 타입에 넣지 않는다.
- "임시 저장" 버튼은 ROC-43에서 배치만 한다. 브라우저 저장 동작은 ROC-44에서 붙인다(공통 ADR-005: 서버 임시 저장 없음).
- 모바일(390)은 Figma `53:1312`를 따른다. 분류 안내 문구, 용량·구성의 낱개 도움말은 숨기고, 검색 키워드 보조 설명은 "선택"만, 가격 참고 정상 문구는 "가격 참고: 평균 · 범위 · N개"로 줄인다. 데스크톱은 요구사항 FR-007·AC-03대로 비교 기준·갱신 시점까지 보여 준다.

## 고려한 대안
- ROC-43에서 API 클라이언트까지 만들고, 서버가 없으면 목으로 대체: ROC-44 범위를 당겨 오고, 아직 확정되지 않은 응답 형식(카테고리 목록, 비교 기준)에 맞춘 코드를 미리 쓰게 되어 고르지 않았다.

## 영향
- 바뀌는 것: `/biz/create` SCR-019 입력 화면, 개발용 화면 상태 미리보기
- 수정해야 할 문서: 없음
- 후속 작업: ROC-44에서 목데이터를 `GET /categories`(ROC-173)·price-stats(ROC-123) 호출로 교체. 수정본 필드는 ROC-172 이후 맞춘다
- 해결됨(ROC-44): 분류 목록·가격 참고·대표 이미지 업로드·등록 건 생성·수정본 저장·임시 저장을 실제 API·브라우저 저장으로 바꿨다. 목데이터 파일은 화면 상태 미리보기와 테스트가 아직 쓰는 카테고리·가격 통계 예시만 남겼다(실제 응답 모양: `amountUnit`, 100g(ml)당 가격).

## 확인 필요
- 모바일 가격 참고 문구에는 비교 기준·갱신 시점이 빠져 FR-007·AC-03과 다르다. Figma 모바일을 고칠지 요구사항을 데스크톱 기준으로 볼지 팀 확인이 필요하다.
