# Figma 공통 컴포넌트와 화면 프레임 값이 다르면 화면 프레임을 따른다

- 상태: 확정
- 날짜: 2026-11-11
- 범위: frontend
- 결정한 사람: 강태훈
- 관련: Jira ROC-276, 관련 ADR [Figma 기준 UI 퍼블리싱](2026-10-29-figma-based-ui-publishing.md), [색 토큰 대비 기준](2026-11-11-color-token-contrast.md)

## 배경

ROC-276(UI 검토 반영 4)에서 같은 요소를 여러 방식으로 그린 곳을 Figma `🧩 Components` 값 하나로 맞추려 했다.
Figma를 확인해 보니, 공통 컴포넌트와 그 요소를 실제로 쓰는 화면 프레임의 값이 다른 곳이 있었다.
같은 화면군 안에서 값이 다른 곳도 있었다.
[Figma 기준 UI 퍼블리싱 ADR](2026-10-29-figma-based-ui-publishing.md)은 이런 Figma 내부 불일치를 어떻게 처리할지 정하지 않았다.
그래서 구현 중에 어느 쪽 값을 쓸지 정해야 했다.

## 결정

1. 공통 컴포넌트(`🧩 Components`)와 화면 프레임(`🛒 Consumer`·`🏢 Business`·`🛠 Admin`)의 값이 다르면 화면 프레임 값을 따른다.
   한 값으로 통일하려고 화면 프레임과 다른 값을 넣지 않는다.
2. 닫기 X
   - 장바구니, 결제, 주문 완료 모달과 카테고리 시트는 24px, 색 `fg`다(Icon/Close `92:83`).
     - 근거 프레임: 장바구니 데스크톱 `100:320`, 장바구니 모바일 `103:1109`, 카테고리 모바일 `187:2159`.
   - 확인 모달(`Modal.tsx`)은 20px, 색 `sub`다(Modal/Confirm `30:122`).
   - 두 경우 모두 `<Icon name="close" size={…} />`로 그리고, 아이콘 버튼은 공통 `ICON_BUTTON_CLASS`(`-m-1 p-1`, 눌림 영역은 아이콘 크기 + 8px)를 쓴다.
3. Figma 안에서 값이 엇갈렸던 항목은 강태훈이 아래처럼 정하고 코드와 Figma에 함께 반영했다.

| 항목 | 엇갈렸던 값(근거 노드) | 결정 |
| --- | --- | --- |
| 16px 아이콘 선 굵기 | back 16 = 1.8(Breadcrumb `93:182`), menu 16 = 1.33(SCR-006 카테고리 칩 `246:2760`, 아이콘은 `Icon/Menu/16` `704:147` 인스턴스 `704:6291`로 교체됨) | 1.8로 통일. Notice·Check Item의 상태 아이콘(Close/Check/Dash 16, 선 2.4)은 다른 계열이라 그대로 둔다 |
| 흰 카드 테두리 | `line`(KPI Card `30:78`, Insight Card `63:206`), `line3`(Metric Card `114:115`, SCR-018 `486:5101`), `line2`(Upload Box `30:61`) | Idea·대시보드·인사이트 흰 카드는 `line`(Figma `border/default`). 업로드 박스는 입력 컨트롤이라 `line-control`, 구분선·표 줄·인증 팁 카드는 `line3`를 유지한다 |
| ✓ · › · ← · ▾ 기호 | Toast, 주문 완료(SCR-010 `100:1214`), Breadcrumb `93:181`, SCR-007 `98:308`, Mega Menu `185:107`이 글자로 그림. 교체 후 아이콘 노드: Toast `709:177`, Breadcrumb `709:160`·`709:162`, Mega Menu `709:167`·`709:169`·`709:173`, SCR-007 `710:3966` | `Icon`으로 통일(aria-hidden, 접근성 이름은 글자만). Figma에 `Icon/Next/16`, `Icon/Chev-down/16`, `Icon/Check`(24)를 추가했다 |
| 성별 막대 모서리 | `487:4835` 반경 4px(각짐), 대시보드는 pill | `rounded-full`(Figma `radius/full`)로 통일 |
| 떠 있는 요소 가장자리 | Mega Menu `185:107`은 `line3` 테두리 + 그림자, Modal/Confirm `30:122`은 그림자만 | 그대로 둔다. 드롭다운은 흰 바탕 위에 겹쳐 테두리가 있어야 경계가 보인다 |

4. 색이 박힌 img SVG는 `Icon`(currentColor)으로 그린다. 다만 상태마다 채움과 선 굵기가 달라지는 아이콘(결제 수단 라디오 `100:566`·`100:571`)은 단색 마스크로 표현할 수 없으므로 img로 남긴다.

## 고려한 대안

- 공통 컴포넌트 값으로 전부 통일(닫기 X를 모두 20px·sub로): ROC-276 처음 지시였다. 하지만 장바구니·카테고리 시트의 X가 화면 프레임보다 작고 연해져서 제외했다.
- 화면 프레임 값으로 전부 통일(확인 모달까지 24px·fg로): Modal/Confirm 컴포넌트와 달라져서 제외했다.
- 엇갈린 값을 코드에서만 먼저 통일: 코드와 Figma가 달라져서 제외했다. 3번 항목은 결정한 뒤 코드와 Figma를 함께 고쳤다.

## 영향

- 바뀌는 것: `src/components/ui/Icon.tsx`(`size` 옵션, 크기별 원본), `classNames.ts`(`ICON_BUTTON_CLASS`), 모달·시트 닫기 버튼, `src/components/ui/README.md`.
- 수정해야 할 문서: 없음. `CLAUDE.md`의 "Figma 디자인 기준"은 그대로 둔다. Figma 내부 불일치는 이 ADR을 따른다.
- 후속 작업
  - Figma 반영(ROC-276 안에서 함께 처리, 2026-11-11 완료): ROC-276에서 코드로 정리한 내용을 Figma에도 맞췄다. 크기별 Icon `704:147`~`704:171`, Icon Button `704:10155`를 추가했다. 컴포넌트·화면의 낱개 아이콘 벡터를 Icon 인스턴스로 바꿨다. 바꾸기 전후 스크린샷은 픽셀 차이가 없었다.
    - `🧩 Components` Icon에 크기별 변형을 둔다(10·14·16·18·20·24).
    - 아이콘 버튼 hover 영역(아이콘 + 8px)을 반영한다.
    - 결제 처리 중 모달과 상품 생성 도우미 머리의 단계 표시가 StepList를 쓰도록 맞춘다.
    - 닫기 X 결정(확인 모달 20px·sub, 나머지 24px·fg)을 Modal/Confirm `30:122`과 화면 프레임에 맞게 정리한다.
  - 3번 표의 결정도 ROC-276에서 Figma에 반영했다(`Icon/Menu/16` 선 1.8, 흰 카드 `border/default`, 기호를 Icon 인스턴스로, 성별 막대 `radius/full`).

## 확인 필요

- Figma의 Tab Chip·Button 인스턴스 안에서 글자로 덮어쓴 기호(예: "✓ 불향 마라 비빔면", "← 수정")는 아이콘으로 바꾸지 못했다. 인스턴스 안에는 아이콘을 넣을 수 없어서다. 해당 컴포넌트에 선택형 아이콘 슬롯을 둘지 정해야 한다.
- 새로 그린 `Icon/Check`(24), `Icon/Next/16`, `Icon/Chev-down/16`은 Figma에 원본이 없어 기존 아이콘 모양과 선 1.8을 기준으로 만들었다. 디자인 확인이 필요하다.
