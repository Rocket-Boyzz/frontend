# 색 토큰을 글자 대비 4.5:1 기준으로 다시 정하고 역할별 토큰을 나눈다

- 상태: 확정
- 날짜: 2026-11-11
- 범위: frontend
- 결정한 사람: 강태훈
- 갱신: 2026-11-11 결정 8의 배송 하늘 항목(ROC-293, 공통 ADR-069)
- 관련: Jira ROC-275, 관련 ADR [hover 규칙: cap 탭](2026-10-29-hover-rule-caption-tab.md), [Figma 기준 UI 퍼블리싱](2026-10-29-figma-based-ui-publishing.md)

## 배경
2026-11-11 UI 검토(better-colors)에서 대비를 직접 계산해 보니 기준(글자 4.5:1, 큰 글자 3:1, 조작 요소 테두리 3:1)에 못 미치는 곳이 많았다.
- primary 채움 위 흰 글자 4.47, 연보라 바탕 위 primary 글자 3.74, 회색 바탕 위 cap 3.93, 입력칸 테두리 1.41
- 판정 색도 섞여 있었다. "긍정"이 대시보드에서는 초록, 분석 배지에서는 남보라였다. point(살구)는 "이 상품 강조"와 "주의·약함"을 함께 맡았다.
- 그래프 채움은 테두리 토큰이나 글자 토큰을 빌려 썼다.

토큰 하나를 바꾸면 모든 화면이 바뀌므로, 값과 역할을 한 번에 정해야 했다.

## 결정
**1. primary는 값 자체를 조금 어둡게 한다(A안)**
- `primary` #6366f1 → **#6163ee**(흰 글자 4.64), `primary-d`(hover) #4f46e5 → **#4e44e3**(6.44)
- 브랜드 색 변화는 ΔE 0.008로 눈으로 거의 구별되지 않는다.

**2. 보조 글자 cap과 sub를 함께 내린다**
- `cap` #68748a → **#5e6a80**, `sub` #56617a → **#4d5870**
- cap은 회색·연보라 바탕 위에서 4.54 이상이 된다. 사용처 약 360곳은 고치지 않는다.
- cap → sub hover 단계([cap 탭 hover 규칙](2026-10-29-hover-rule-caption-tab.md))의 간격도 유지된다.

**3. 판정 색은 하나로 통일한다**

| 판정 | 바탕 | 글자 |
|---|---|---|
| 긍정·상승 | `ok-tint` | `ok` |
| 주의·유의·약함·하락 | `warn-tint` | `warn-ink` |
| 부정 | `err` 채움 | `on-err` |

- 1차 분석(SCR-018) 배지의 유의·약함·하락은 warn을 쓴다. err 채움은 대시보드의 "부정"에만 쓴다.
- 배지는 테두리 없는 채움형이다.

**4. 글자용 토큰과 조작용 토큰을 나눈다**
- `primary-ink`(= primary-d 값): 연보라나 회색 바탕 위의 남보라 글자. 흰 바탕 위 남보라 글자는 `primary`를 그대로 쓴다.
- `warn-tint` #fff1e3 / `warn-ink` #a5531a (4.92)
- `line-control` #878b9b: 입력칸·체크박스·수량 조절 테두리(흰 바탕 3.39, sunk 3.05). 장식 구분선은 `line`·`line2`를 유지한다.
  - Tailwind에서 `border-border-control`이 되지 않게 `border-control`이 아닌 이 이름을 쓴다.

**5. 그래프 채움은 `chart-*` 역할 토큰만 쓴다**
- main, main-strong, main-soft, range, band, highlight, muted, reference, compare, marker
- "이 상품 강조"는 `chart-highlight`가 맡는다. point는 주요 버튼과 일러스트에만 남긴다.

**6. 상태 색 값도 내린다**
- `ok` → **#077a31**: ok-tint 4.85, tint 4.58, sunk2 4.56
  - #087e33은 연보라 바탕에서 4.34, #077b31은 sunk2에서 4.499로 미달이었다.
- `err` #d13b3b → **#c52f31**: 흰 바탕 5.49, sunk 4.95, sunk2 4.57, tint 4.59. err 채움 위 흰 글자도 5.49다.
  - 같은 색상에서 밝기만 내린 값이다(OKLCH L 0.576 → 0.544).
  - #cb3636은 sunk2 4.24, tint 4.26이라 기준에 못 미쳐 고르지 않았다.

**7. 토큰을 정리한다**
- 쓰이지 않는 `navy-tint2`·`star`는 삭제한다.
- `navy-tint`는 `tint`나 `chart-band`로, `thumb`은 `sunk`로 합친다.
- `primary-soft`는 `chart-main-soft`로 이름을 바꾼다.

**8. 그라데이션 위 글자**
- 배송 하늘 "배송 중"은 글자를 어둡게 하고 주황 정지점을 30%로 옮긴다.
- "배송 출발"은 via 정지점을 80%로 옮기고 설명 글자의 opacity를 없앤다.
  - 위 배송 하늘 두 항목은 ROC-293에서 하늘 배너를 없애면서 대상이 사라진다(2026-11-11 갱신). 배송 진행은 단계별 장면으로 바뀌고 단계 제목·설명은 장면 아래 흰 바탕에 둔다. 결정은 [공통 ADR-069](https://rocket-boyzz.atlassian.net/wiki/spaces/VZCMZ/pages/16351233)에 있다.
- 노을카드는 시작색을 #bf5420으로 바꾼다.
- 랜딩 히어로 목록 글자는 `on-ink`로 바꾼다.

**9. 적용 순서**
- 이번에는 사용자 결정에 따라 코드를 먼저 바꾸고, 같은 날 Figma Foundations에 반영했다.
- 앞으로 색 토큰을 바꿀 때도 [Figma 기준 UI 퍼블리싱](2026-10-29-figma-based-ui-publishing.md)대로 Figma 변수와 `@theme` 값을 일치시킨다.

## 고려한 대안
- **B안: 채움 버튼에만 primary-d를 쓴다.** 버튼이 확연히 진해지고(ΔE 0.078) hover 단계를 새로 만들어야 해서 제외했다.
- **cap만 내린다.** cap과 sub가 너무 가까워져 hover 단계가 거의 보이지 않아 제외했다.
- **회색 바탕용 `cap-ink`를 새로 만든다.** 80개 파일의 바탕을 하나하나 확인해야 하고, 잘못 쓸 위험이 커서 제외했다.
- **유의·약함·하락을 err(빨강)로 표시한다.** "부정"과 구별되지 않아 제외했다.
- **KPI처럼 그래프 채움도 3:1로 올린다.** 그래프 모양이 크게 바뀌어 이번에는 값을 유지했다(확인 필요 참고).

## 영향
- 바뀌는 것
  - `src/index.css` `@theme`
  - 공통 컴포넌트: Button, Notice, TabChip, Field, Checkbox, QtyStepper, SelectTile, 배지
  - 대시보드·인사이트 그래프, 배송 진행, 랜딩, 로그인 패널
  - SVG 아이콘 hex
- 수정해야 할 문서: Figma `🎨 Foundations` Color 변수와 관련 컴포넌트(ROC-275에서 반영). `src/components/ui/README.md`의 토큰 사용 규칙(반영함).
- 후속 작업
  - 토큰과 같은 hex를 직접 쓰는 나머지 SVG 27개를 currentColor로 바꾼다.
  - 1차 분석 해석의 "약점" 점은 아직 point라 warn으로 맞춘다.
  - Auth Link Card의 hover는 primary-ink에서 fg2로 색조가 바뀐다. hover 규칙에 이 경우를 추가할지 정한다.

## 확인 필요
- 흰 바탕 대비가 3:1에 못 미치는 그래프 채움 5종(highlight 1.70, muted 1.41, band 1.20, range 1.59, main-soft 2.21). 수치 글자를 함께 보여 주면 WCAG 1.4.11 예외에 해당하는데, 화면별로 판단하지 않았다.
- 범위 밖으로 남긴 대비 미달
  - 로그인 가상 카드의 장식 문구(opacity)
  - 소셜 브랜드 버튼
  - Toast의 ✓ 아이콘(ink 바탕 위 ok 3.24, 아이콘 기준 3:1은 통과)
