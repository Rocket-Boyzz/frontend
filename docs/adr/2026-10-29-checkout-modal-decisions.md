# 결제·완료 모달의 그라데이션 hover, 처리 중 닫기 막기, 모바일 시트 분기점

- 상태: 확정
- 날짜: 2026-10-29
- 범위: frontend
- 결정한 사람: dannyk20
- 관련: Jira ROC-33, Figma SCR-009 가상 주문·결제(100:500·100:602·199:2392·103:1175)·SCR-010 가상 주문 완료(100:1165·103:1225), 관련 ADR [공통 컴포넌트 hover 규칙과 웹폰트 포함 방식](2026-10-29-hover-rules-and-webfont.md), [화면별 로딩·빈 상태·오류 구성을 각 화면 Task로 넘김](2026-10-29-screen-states-to-screen-tasks.md), [Figma 기반 UI 구현 및 시각적 검증 정책](2026-10-29-figma-based-ui-publishing.md)

## 배경

ROC-33에서 SCR-009 가상 주문·결제 모달과 SCR-010 가상 주문 완료 모달을 만들면서, Figma와 기존 규칙만으로는 정해지지 않는 점이 세 가지 나왔다.

1. 가상 카드(새벽·노을·한입카드)는 바탕이 그라데이션이다. hover 규칙 3(색이 채워진 조작 요소 → `state-dim`)을 따르려 해도 `state-dim`과 그라데이션이 모두 `background-image`라, 같은 요소에 걸면 hover 때 그라데이션이 사라진다.
2. Figma 결제 처리 중 프레임(100:602)에는 닫기 버튼이 없고 "창을 닫지 말고 잠시 기다려 주세요"라고 안내한다. 처리 중에 Esc나 딤 클릭으로 닫힐 수 있는지는 정해져 있지 않았다.
3. Figma는 데스크톱 모달(1440)과 모바일 390 전체 화면 시트 두 가지만 있다. 그 사이 너비에서 어느 모양을 쓸지 정해야 했다.

## 결정

### 1. 그라데이션 바탕 요소의 hover는 `::after` 층에 `state-dim`을 건다

- 바탕이 그라데이션(`background-image`)인 조작 요소는 hover 규칙 3의 `state-dim`을 요소 자신이 아니라 `::after` 층에 건다.
- 쓰는 법: 요소에 `relative overflow-hidden`, `after:pointer-events-none after:absolute after:inset-0`, `hover:after:state-dim`. 고른 상태(Figma 값이 있는 상태)에는 걸지 않는다.
- 첫 적용: SCR-009 가상 카드(`src/components/checkout/CheckoutModal.tsx`의 `VirtualCardPicker`).

### 2. 결제 처리 중에는 모달을 닫지 못하게 한다

- 처리 중(`isSubmitting`)에는 닫기 버튼을 두지 않고, Esc·딤 클릭·브라우저의 닫기 요청(cancel)도 무시한다.
- 공통 모달 틀 `ModalFrame`의 `isDismissible={false}`로 구현한다. 브라우저가 dialog를 직접 닫는 기본 동작은 계속 막는다.
- 처리 중에는 결제 버튼이 없고, 같은 렌더 안에서 다시 눌러도 `onSubmit`을 부르지 않는다(중복 주문 방지).
- 처리가 끝나 결제 화면으로 돌아오면(결제 실패) 포커스를 결제 버튼으로 옮긴다(NFR-012).

### 3. 결제·완료 모달은 1280px(`xl`) 미만에서 모바일 전체 화면 시트로 쓴다

- 1280px 이상: 가운데 상자(SCR-009 너비 520, SCR-010 480).
- 1280px 미만: 화면 전체를 덮는 시트. 머리는 아래 테두리와 H3, 동의·결제 버튼(SCR-009)과 행동 버튼(SCR-010)은 아래에 고정한다.
- 상품 상세(SCR-007) 등 다른 소비자 화면이 모바일·데스크톱을 나누는 분기점과 같다.
- 결제 처리 중 상자(Figma에 모바일 프레임 없음)는 모든 너비에서 가운데 상자로 띄운다.

## 고려한 대안

- 1의 대안 — 그라데이션 요소에는 hover를 두지 않기: 같은 모달 안 다른 클릭 요소(결제 수단 카드 등)는 hover가 있어 동작이 달라지므로 제외.
- 2의 대안 — 처리 중에 닫으면 요청을 취소하기: 가상 주문 취소 API가 없고, 닫은 뒤 주문이 만들어지면 사용자가 결과를 볼 수 없어 제외.
- 3의 대안 — `md`(768px)부터 데스크톱 모달: 태블릿 너비에서 다른 소비자 화면은 모바일 모양인데 결제만 데스크톱 모양이 되어 기준이 달라지므로 제외.

## 영향

- 바뀌는 것
  - `src/components/ui/Modal.tsx`: `ModalFrame`(동작만 맡는 틀)과 `isDismissible`을 추가했다. 기존 `Modal`·`ConfirmModal`은 이 틀 위에서 그대로 동작한다.
  - `src/components/ui/README.md`: hover 규칙 3에 그라데이션 바탕 요소의 `::after` 사용을 덧붙였고, `ModalFrame` 사용법을 추가했다.
  - `src/components/checkout/`: 결제·완료 모달이 위 결정을 따른다.
- 수정해야 할 문서: 없음.
- 후속 작업
  - Figma 공통 컴포넌트 Step(29:67)은 지금 결제 처리 중 상자 안(`CheckoutModal.tsx`의 `ProcessingPanel`)에만 따로 구현돼 있다. 상품 등록 도우미 등 다른 화면에서 Step이 필요해지면 `src/components/ui`로 옮겨 공통 컴포넌트로 만든다.
  - 장바구니 모달(SCR-008, ROC-37)도 이 시트 분기점과 `ModalFrame`을 따른다.

## 확인 필요

없음
