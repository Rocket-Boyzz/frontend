# Figma에 없던 누름·등장 모션과 상품 이미지 외곽선을 공통 규칙으로 채택

- 상태: 확정
- 날짜: 2026-11-12
- 범위: frontend
- 결정한 사람: dannyk20
- 관련: Jira ROC-277, 관련 ADR [Figma 기반 UI 구현 및 시각적 검증 정책](2026-10-29-figma-based-ui-publishing.md), [공통 컴포넌트 hover 규칙과 웹폰트 포함 방식](2026-10-29-hover-rules-and-webfont.md)

## 배경

2026-11-11 UI 검토(better-ui)에서 결함은 아니지만 품질을 높이는 제안 5개가 나왔다. 누름 효과, 등장·퇴장 애니메이션, 상품 이미지 외곽선이 그중 셋인데, Figma에 없는 시각 변화다. "Figma 값을 임의로 바꾸지 않는다"는 원칙과 부딪히므로 채택 여부와 Figma 반영 방식을 정해야 했다.

## 결정

### 1. 다섯 항목을 모두 채택한다

| 항목                  | 규칙                                                                                                                                                                        |
| --------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 버튼 누름 효과        | 공통 버튼(`buttonStyles.ts`)과 채움 색 주요 행동 버튼(로그인 `SocialButton`, `SearchField` 검색 제출)은 누르면 `scale 0.96`, `150ms ease-out`. 비활성(`disabled`·`aria-disabled`)에는 걸지 않는다. 아이콘·탭·칩·수량·글자 버튼과 목록 행에는 넣지 않는다                                                    |
| 등장·퇴장 애니메이션  | Modal·Sheet·Toast·카테고리 드롭다운·장보기 소분류 패널·모바일 검색 시트. 등장은 opacity + translateY 12px + blur 4px로 `300ms ease-out`, 퇴장은 `150ms`. CSS 키프레임(`--animate-pop-in/out`, `--animate-dim-in/out`)으로 그리고, 퇴장은 `ExitPresence`가 150ms 동안 마운트를 유지한 뒤 뺀다(`<dialog>`는 그동안 modal 상태를 유지한다) |
| 상품 이미지 외곽선    | 흰 바탕에 놓이는 상품 사진(`ProductImage`, `ProductImageField` 미리보기)에 안쪽 1px 외곽선(`--color-image-edge`, 검정 10%). 로고·일러스트·배너 배경에는 넣지 않는다                                                                             |
| 스크롤 전파 막기      | 모달·시트의 스크롤 영역에 `overscroll-contain`                                                                                                                              |
| 고대비 모드용 테두리  | 그림자만으로 구분되는 패널에 투명 `outline` 1px(`PANEL_EDGE_CLASS`). `border`는 패널 안쪽을 1px 밀어 Figma 치수가 바뀌므로 쓰지 않는다                                                                                                                       |

### 2. 모션은 동작 줄이기 설정에서 끈다

- `prefers-reduced-motion: reduce`이면 누름 효과와 등장·퇴장 애니메이션을 모두 끈다(`motion-safe:` / `motion-reduce:`).
- 시간·곡선·키프레임은 `src/index.css`의 `@theme`에 `--animate-*` 토큰으로 둔다.

### 3. Figma에도 규칙을 기록한다

- `🎨 Foundations`(모션·이미지 외곽선)와 `🧩 Components`(Button 누름 상태, Modal·Toast 등장/퇴장)에 설명 프레임(`label · …`)으로 남긴다. 기존 디자인 노드는 바꾸지 않는다.
- 이후 Figma 기준과 코드가 다르다는 판단은 이 메모를 포함해서 한다.

## 고려한 대안

- 정지 상태에 영향이 없는 항목(overscroll·투명 테두리)만 채택: 누름 피드백이 없는 문제와 흰 사진이 흰 화면에 묻히는 문제가 남아 제외.
- 코드에만 반영하고 Figma는 그대로 두기: 다음 퍼블리싱·검토 때 "Figma와 다름"으로 다시 지적될 수 있어 제외.
- `<dialog>` 등장·퇴장에 `@starting-style`과 `display`·`overlay`의 `allow-discrete` 전환 쓰기: 퇴장하려면 먼저 `close()`로 modal 상태를 풀어야 해서 포커스 복귀 시점이 어긋나고, Firefox 지원이 불확실해 제외.
- 고대비용 테두리를 `border border-transparent`로: 패널 안쪽이 1px씩 밀려 Figma 치수(예: 장바구니 상자 너비 480, 안쪽 여백 24)가 바뀌어 제외.

## 영향

- 바뀌는 것: 공통 Button, Modal·CartModal·CheckoutModal·OrderCompleteModal·CategorySheet·Toast·카테고리 드롭다운·장보기 소분류 패널·모바일 검색 시트, 상품 이미지 표시 컴포넌트, `@theme` 모션 토큰.
- 수정해야 할 문서: `src/components/ui/README.md`에 누름·모션·외곽선 사용 규칙.
- 후속 작업: 없음(ROC-277에서 함께 반영).

## 확인 필요

- 로그인 화면 장식 카드의 작은 상품 사진(`ConsumerPanelStage`)을 상품 사진으로 보고 외곽선을 넣을지, 일러스트로 보고 뺄지. 지금은 넣지 않았다.
- Windows 고대비(forced-colors) 모드에서 투명 `outline`이 보이는지 실제 확인.
