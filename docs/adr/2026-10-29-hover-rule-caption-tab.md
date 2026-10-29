# hover 규칙 보충: 캡션 색 글자의 탭

- 상태: 확정
- 날짜: 2026-10-29
- 범위: frontend
- 결정한 사람: dannyk20
- 관련: Jira ROC-31, 보충하는 ADR [공통 컴포넌트 hover 규칙과 웹폰트 포함 방식](2026-10-29-hover-rules-and-webfont.md), [어두운 바탕 위 글자 링크](2026-10-29-hover-rule-dark-background-link.md)

## 배경

hover 규칙 ADR의 규칙 4는 "글자 링크는 글자색을 한 단계 진하게(`sub`·`fg2` → `fg`)"로 정했다.
ROC-31의 소비자 모바일 하단 탭(`Tab Bar/Consumer` `93:180`)과 상품 상세의 상품 설명·상품 정보 탭은 현재가 아닌 탭의 글자가 Figma에서 `cap`이다. 규칙 4에 `cap`의 경우가 없고 Figma에도 hover 값이 없다.

## 결정

- 규칙 4를 보충한다: **기본 글자가 `cap`인 탭은 hover 때 `sub`로 한 단계만 올린다.**
- 현재 적용: 소비자 모바일 하단 탭(`ConsumerTabBar`), 상품 상세 탭(`ProductDetailPage`)의 현재가 아닌 탭.
- 현재 탭은 hover 때도 현재 탭 색을 유지한다.
- 기존 hover 규칙 1~6은 바꾸지 않는다. 새 색 값은 만들지 않는다.

## 고려한 대안

- 규칙 4를 그대로 적용해 `cap` → `fg`: 두 단계를 건너뛰어 현재 탭과 hover 탭의 구분이 약해져 제외.
- 탭에는 hover 없음: 같은 화면의 다른 글자 링크와 동작이 달라져 제외.

## 영향

- 바뀌는 것: 없음(ROC-31 구현을 규칙으로 기록).
- 수정해야 할 문서: `src/components/ui/README.md` hover 규칙 4와 규칙표(반영함).
- 트레이드오프: `cap`(#68748a)과 `sub`(#56617a)의 차이가 작아 hover가 약하게 보인다.
- 후속 작업: Figma에 hover가 정의되면 그 값으로 바꾼다.

## 확인 필요

없음.
