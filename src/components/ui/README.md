# 공통 UI 컴포넌트

Figma `🧩 Components` 페이지(파일 키 `KkbbKvds1P7tM7ho7Wgec6`)를 옮긴 공통 컴포넌트입니다. 화면에서는 `src/components/ui`에서 가져다 씁니다.

```tsx
import { Button, TextField, ConfirmModal, Notice } from '../components/ui';
```

- 색·글자·모서리는 `src/index.css`의 `@theme` 토큰(`bg-primary`, `text-body`, `rounded-sm` 등)을 씁니다.
- 연보라(`tint`)·회색(`sunk`·`sunk2`) 바탕 위 남보라 글자는 `text-primary`가 아니라 `text-primary-ink`입니다. `primary`는 그 바탕 위에서 글자 대비 4.5:1에 못 미칩니다(흰 바탕은 `text-primary` 4.64:1). 글자 대비 기준 4.5:1, 조작 요소 테두리 3:1(`border-line-control`)을 지킵니다.
- 각 컴포넌트의 `className`은 바깥 여백·너비 같은 배치용입니다. 색·크기를 덮어쓰지 마세요(같은 속성의 클래스가 충돌하면 결과를 보장하지 않습니다).
- 키보드 포커스는 모든 컴포넌트에서 `action/primary` 색 2px 외곽선으로 표시합니다(`classNames.ts`의 `FOCUS_RING`).
- 개발 서버(`npm run dev`)에서 `/__dev/ui`를 열면 모든 컴포넌트와 상태를 볼 수 있습니다. 운영 빌드에는 들어가지 않습니다.

## hover 규칙

Figma에는 `action/primary-hover`(`primary-d`) 말고 hover 값이 없습니다. 새 색을 만들지 않고 Foundations 토큰 안에서 아래 순서로 정합니다. 화면에서 직접 만드는 조작 요소도 같은 규칙을 따릅니다.

1. Figma에 hover 토큰이 있으면 그 토큰: `primary` 바탕 → `primary-d`
2. 흰 바탕(`surface`) 조작 요소 → 바탕을 `bg/sunken`(`bg-sunk`)으로
3. 색이 채워졌는데 hover 토큰이 없는 조작 요소 → `action/ink`를 8% 겹치는 상태 레이어(`state-dim`, `src/index.css`). 바탕이 그라데이션(`background-image`)이면 같은 요소에 걸 때 그라데이션을 덮어쓰므로 `::after` 층에 겁니다(`relative overflow-hidden after:pointer-events-none after:absolute after:inset-0 hover:after:state-dim`, [결제 모달 ADR](../../../docs/adr/2026-10-29-checkout-modal-decisions.md))
4. 글자 링크 → 글자색을 한 단계 진하게(`text-sub` → `text-fg`, `text-fg2` → `text-fg`). 탭처럼 기본 글자가 `text-cap`이면 `text-sub`로 한 단계만 올립니다([보충 ADR](../../../docs/adr/2026-10-29-hover-rule-caption-tab.md)). 어두운 바탕(`ink` 등) 위 글자 링크는 바탕과 대비가 더 큰 쪽으로 한 단계 올립니다(`text-tint2` → `text-on-ink`, [보충 ADR](../../../docs/adr/2026-10-29-hover-rule-dark-background-link.md))
5. 정보만 보여 주는 요소(Notice·Toast·Skeleton·Icon)에는 hover를 두지 않습니다. 그 안의 버튼은 Button 규칙을 따릅니다.
6. 비활성 요소에는 hover를 걸지 않습니다(`not-disabled:hover:`·`enabled:hover:`). Button은 `aria-disabled="true"`도 비활성으로 봅니다(`not-disabled:not-aria-disabled:hover:`). 입력칸은 입력 중(포커스)에도 바탕을 바꾸지 않습니다.

| 컴포넌트·변형                  | hover                              | 규칙 |
| ------------------------------ | ---------------------------------- | ---- |
| Button `primary`               | `bg-primary` → `bg-primary-d`      | 1    |
| Button `default`               | `bg-surface` → `bg-sunk`           | 2    |
| Button `point`                 | `bg-point` + `state-dim`           | 3    |
| TextField·SelectField·Textarea | `bg-surface` → `bg-sunk`           | 2, 6 |
| Checkbox 미체크                | 상자 `bg-surface` → `bg-sunk`      | 2    |
| Checkbox 체크                  | 상자 `bg-primary` → `bg-primary-d` | 1    |
| SelectTileGroup 고르지 않은 타일 | `bg-surface` → `bg-sunk`         | 2, 6 |
| Modal 닫기 버튼                | 투명 → `bg-sunk`                   | 2    |
| 가상 카드(SCR-009, 고르지 않음) | 그라데이션 + `::after` `state-dim`  | 3    |
| 어두운 바탕 위 글자 링크       | `text-tint2` → `text-on-ink`       | 4    |
| 탭(현재가 아닌 탭)             | `text-cap` → `text-sub`            | 4    |
| Notice·Toast·Skeleton·Icon     | 없음                               | 5    |

## 누름 효과 (Figma에 없는 시각 변화, ROC-277)

결정 배경: [누름·등장 모션과 상품 이미지 외곽선 ADR](../../../docs/adr/2026-11-12-ui-polish-motion-outline.md). 모션 규칙(누름·등장·퇴장·동작 줄이기)은 아래 "누름 효과"와 "등장·퇴장 애니메이션", 상품 이미지 외곽선(`image-edge` 토큰)과 패널 경계는 "패널 경계와 스크롤 가두기"에 있습니다.

버튼을 누르는 동안 96%로 줄어들고(`scale-[0.96]`) 놓으면 150ms ease-out으로 돌아옵니다. `buttonClassName`(= `Button`, 버튼 모양 링크)에 들어 있고, 직접 만든 `<button>`에는 주요 행동 버튼에만 `classNames.ts`의 `PRESS_CLASS`를 붙입니다(로그인 소셜 버튼, 검색 실행 버튼).

- 비활성(`disabled`, `aria-disabled="true"`)에는 걸리지 않습니다. 링크(`<a>`)에는 `:enabled`가 없으므로 `enabled:` 대신 `not-disabled:not-aria-disabled:`를 씁니다.
- 동작 줄이기 설정(`prefers-reduced-motion: reduce`)이면 줄어들지 않습니다(`motion-safe:`).
- 아이콘 버튼·탭·칩·수량 조절·목록 줄·글자 버튼·끌어 놓기 상자에는 붙이지 않습니다. 작은 조작 요소가 눌릴 때마다 흔들려 보이고, 누르는 대상이 주요 행동이 아닙니다.

## Button (Figma `29:26`)

| props      | 값                                    | 기본값      | 설명                                               |
| ---------- | ------------------------------------- | ----------- | -------------------------------------------------- |
| `variant`  | `'point'` · `'primary'` · `'default'` | `'default'` | point=주요 행동, primary=로그인·확정, default=보조 |
| `size`     | `'lg'`(48px) · `'sm'`(36px) · `'xl'`(60px) | `'lg'` | xl은 L을 1.25배 키운 큰 시작 버튼(랜딩 SCR-001 v4 첫 화면 `906:5970`, 모서리 `radius-cta` 7.5px, 글자 `text-cta` 18.75px). point·primary 전용이고 랜딩 첫 화면 밖에서는 쓰지 않습니다 |
| `type`     | `button` 속성                         | `'button'`  | 폼 제출 버튼은 `type="submit"`을 명시              |
| `disabled` | boolean                               |             | 50% 투명(Figma Disabled), 누를 수 없음             |
| `aria-disabled` | boolean                          |             | 50% 투명·hover 없음·누를 수 없음. 포커스는 남아 "누를 수 없음"을 알릴 수 있음 |

그 밖의 `<button>` 속성은 그대로 전달됩니다.

```tsx
<Button variant="point" onClick={handleRequest}>진열 요청</Button>
<Button variant="default" size="sm" disabled>임시 저장</Button>
```

페이지 이동은 `<button>`이 아니라 링크로 만듭니다. 버튼 모양이 필요하면 `buttonClassName`으로 같은 클래스를 붙입니다(`variant`·`size`·`className`, 기본값은 Button과 같음).

```tsx
<Link to={homePath} className={buttonClassName({ variant: 'point' })}>
  홈으로 돌아가기
</Link>
```

## 입력 필드: TextField · SelectField · TextareaField (Figma `30:54`)

| props          | 설명                                                                                   |
| -------------- | -------------------------------------------------------------------------------------- |
| `label`        | 필수. 화면 레이블이자 입력칸 이름                                                      |
| `required`     | 빨간 `*`와 `aria-required`. 브라우저 기본 검증 말풍선은 띄우지 않으므로 화면에서 검증  |
| `hint`         | 레이블 옆 보조 설명. 화면 너비별로 문구가 다르면 요소(ReactNode)로 넘김                |
| `helperText`   | 입력칸 아래 도움말. 화면 너비별로 문구가 다르면 요소(ReactNode)로 넘김                 |
| `errorMessage` | 값이 있으면 오류 상태(빨간 테두리·문구). `aria-invalid`·`aria-describedby`로 연결      |
| `isInvalid`    | 문구 없이 오류 상태(빨간 테두리·`aria-invalid`)만. 문구를 다른 칸 아래 한 곳에만 둘 때 |
| `isLabelHidden` | 레이블 줄을 화면에서 숨기고 입력칸 이름으로만 남김. 레이블을 화면이 다른 모양(제목 + 버튼 줄 등)으로 직접 그릴 때(SCR-019 상품 상세 설명) |
| `labelHiddenBelow` | `'xl'`이면 xl보다 좁은 화면에서만 레이블 줄을 숨기고 입력칸 이름으로 남김. 데스크톱만 칸 위 레이블이 있을 때(SCR-023 상품·기간 선택) |
| `suffix`       | `TextField`만. 입력칸 안쪽 오른쪽에 고정으로 보이는 단위(예: `g`). 입력값에는 넣지 않고 입력칸 설명으로 읽힘(SCR-019 전체 중량) |
| `className`    | 감싸는 요소에 붙는 배치용 클래스                                                       |

그 밖의 `<input>`·`<select>`·`<textarea>` 속성(`value`, `onChange`, `placeholder`, `disabled`, `id` 등)은 입력칸에 전달됩니다. `SelectField`는 `<option>`을 children으로 받습니다. 값이 빈 문자열인 옵션(`<option value="">선택</option>`)을 고른 동안에는 Figma 자리표시 글자처럼 `text-cap`으로 보입니다.

```tsx
<TextField label="상품명" required value={name} onChange={handleNameChange}
  errorMessage={errors.name} />
<SelectField label="카테고리" value={category} onChange={handleCategoryChange}>
  <option value="">선택</option>
  <option value="snack">과자</option>
</SelectField>
<TextareaField label="상품 소개" hint="선택" helperText="200자 이내" />
```

서버 오류 응답의 `details.fields`를 받으면 해당 필드의 `errorMessage`로 넘깁니다.

## Checkbox (Figma `29:91`)

| props          | 설명                                                                                         |
| -------------- | -------------------------------------------------------------------------------------------- |
| `label`        | 필수. 체크 상자 오른쪽 문구                                                                  |
| `errorMessage` | 값이 있으면 16px 아래에 오류 Notice를 띄우고 체크 상자와 연결(SCR-009 동의 미체크 오류 기준) |
| `className`    | 배치용 클래스                                                                                |

그 밖의 `<input type="checkbox">` 속성(`checked`, `defaultChecked`, `onChange`, `disabled` 등)은 그대로 전달됩니다.

```tsx
<Checkbox
  label="실제 돈이 나가지 않는 가상 결제임을 확인했습니다."
  checked={isAgreed}
  onChange={(event) => setIsAgreed(event.target.checked)}
  errorMessage={
    isSubmitted && !isAgreed ? '주문 내용과 가상 결제 안내를 확인하고 동의해 주세요.' : undefined
  }
/>
```

## Modal · ConfirmModal (Figma `30:122`)

`Modal`은 틀, `ConfirmModal`은 Figma Modal/Confirm 그대로(취소 + 확인)입니다. 열림 상태는 부모가 관리합니다.

| Modal props   | 설명                                                           |
| ------------- | -------------------------------------------------------------- |
| `open`        | true일 때만 그림. 닫으면 안쪽 상태가 초기화됨                  |
| `onClose`     | 닫기 버튼·Esc·딤 클릭 때 호출. `open`을 false로 바꾸는 건 부모 |
| `title`       | 제목(모달 이름)                                                |
| `description` | 제목 아래 설명(모달 설명)                                      |
| `children`    | 설명 아래 추가 내용                                            |
| `actions`     | 오른쪽 아래 버튼 영역                                          |
| `closeLabel`  | 닫기 버튼 이름. 기본 `'닫기'`                                  |

| ConfirmModal props             | 설명                            |
| ------------------------------ | ------------------------------- |
| `open`, `title`, `description` | Modal과 같음                    |
| `onConfirm`                    | 확인(Point) 버튼                |
| `onCancel`                     | 취소 버튼·닫기 버튼·Esc·딤 클릭 |
| `confirmLabel` · `cancelLabel` | 기본 `'확인'` · `'취소'`        |

- 브라우저 `<dialog>`의 `showModal()`로 띄워 배경을 비활성으로 만들고, 닫으면 열기 전에 포커스가 있던 요소로 포커스를 돌려줍니다.
- 열려 있는 동안 배경 스크롤을 막습니다.

### ModalFrame — 패널 모양이 다른 모달

위 동작(포커스 복귀·Esc·딤 클릭·배경 스크롤 막기)만 쓰고 흰 상자는 화면이 직접 그릴 때 씁니다(SCR-008 장바구니, SCR-009 가상 주문·결제, SCR-010 가상 주문 완료처럼 크기가 다르거나 모바일에서 전체 화면 시트인 모달). 그리는 동안 열려 있으므로 `open`이 false면 부모가 그리지 않습니다. 퇴장 애니메이션이 필요하면 부모가 `ExitPresence`로 감쌉니다(아래).

| props              | 설명                                                                            |
| ------------------ | ------------------------------------------------------------------------------- |
| `onClose`          | Esc·딤 클릭·브라우저가 닫은 경우                                                |
| `labelledBy`       | 모달 이름이 되는 제목의 id                                                      |
| `describedBy`      | 모달 설명이 되는 요소의 id                                                      |
| `isDismissible`    | false면 Esc·딤 클릭으로 닫지 않음(결제 처리 중). 기본 true                      |
| `paddingClassName` | 화면 가장자리와 패널 사이 여백. 기본 `p-4`. 모바일 전체 화면 시트는 `p-0 xl:p-4` |
| `children`         | 패널. 크기·모서리·그림자(`shadow-modal`)는 패널이 정함                          |

```tsx
<ModalFrame onClose={onClose} labelledBy={titleId} paddingClassName="p-0 xl:p-4">
  <div className="flex h-full w-full flex-col bg-surface xl:h-auto xl:w-130 xl:rounded-md xl:shadow-modal">
    <h2 id={titleId}>가상 주문·결제</h2>
    …
  </div>
</ModalFrame>
```

```tsx
<ConfirmModal
  open={isConfirmOpen}
  title="진열을 요청할까요?"
  description="요청하면 운영자가 검토합니다."
  onConfirm={handleConfirm}
  onCancel={() => setIsConfirmOpen(false)}
/>
```

## 등장·퇴장 애니메이션 (Figma에 없는 시각 변화, ROC-277)

모달·시트(`Modal`, `ModalFrame`을 쓰는 장바구니·결제·주문 완료·카테고리 시트·모바일 검색), `Toast`, 카테고리 펼침 메뉴, 장보기 소분류 패널이 쓴다.

| | 시간 | 움직임 | 토큰(`src/index.css` `@theme`) |
| --- | --- | --- | --- |
| 등장 | 300ms ease-out | 불투명도 0→1, 아래 12px→0, 흐림 4px→0 | `--animate-pop-in` |
| 퇴장 | 150ms ease-out | 등장의 반대. 끝 모습에 머문 채 빠짐 | `--animate-pop-out` |
| 뒤 딤(`::backdrop`, 카테고리 메뉴 딤) | 등장 300ms·퇴장 150ms | 불투명도만 | `--animate-dim-in`·`--animate-dim-out` |

- 동작 줄이기 설정(`prefers-reduced-motion: reduce`)이면 애니메이션이 없고 바로 나타나고 사라집니다. 클래스는 항상 `motion-safe:` 안에서만 걸고, 퇴장을 기다리는 `ExitPresence`도 바로 뺍니다.
- 퇴장을 기다리는 시간(150ms)은 CSS 토큰이 아니라 `exitPresenceContext.ts`의 `EXIT_DURATION_MS`입니다. `animationend`가 아니라 타이머로 빼서 탭이 가려져도 반드시 빠집니다. 토큰의 시간을 바꾸면 이 값도 같이 바꿉니다.
- 등장은 `animation-fill-mode`를 두지 않습니다. 끝난 뒤에도 `filter`·`transform`이 남으면 안쪽 `fixed` 요소의 기준이 바뀌기 때문입니다.
- 모달은 `<dialog>`가 열릴 때 CSS 애니메이션이 자동으로 시작되므로 `@starting-style`이 필요 없습니다. 퇴장 동안 `showModal()` 상태를 유지해서(배경 비활성·포커스 가두기 그대로) `display`·`overlay` 전환(`allow-discrete`)도 필요 없습니다.

### 패널 경계와 스크롤 가두기 (ROC-277)

- 그림자(`shadow-modal`)로만 경계가 보이는 패널(`Modal`·장바구니·결제·결제 처리 중·주문 완료 상자, `Toast`)에는 `classNames.ts`의 `PANEL_EDGE_CLASS`(`outline outline-1 outline-transparent`)를 붙입니다. 평소에는 보이지 않고, 그림자와 배경색을 없애는 고대비(forced-colors) 모드에서 패널 경계가 시스템 색으로 남습니다. `border border-transparent`가 아니라 outline을 쓰는 이유는 border가 안쪽을 1px씩 밀어 Figma 치수(너비·안쪽 여백)가 바뀌기 때문입니다.
- 모달 안의 스크롤 영역(`Modal` 패널, 장바구니·결제·주문 완료의 본문과 데스크톱 패널, 카테고리 시트의 중분류·소분류 열)에는 `overscroll-contain`을 걸어 스크롤이 끝에 닿아도 뒤 화면이 따라 스크롤되지 않게 합니다. 새 모달에 스크롤 영역을 만들면 같이 붙입니다.
- 상품 사진의 1px 안쪽 외곽선은 `classNames.ts`의 `PRODUCT_PHOTO_EDGE_CLASS`(`outline outline-1 -outline-offset-1 outline-image-edge`)로 그립니다(색은 `--color-image-edge`, 검정 10%). 쓰는 곳은 `ProductImage`, 기업 상품 등록의 대표 이미지 미리보기(`ProductImageField`), 로그인 장식 카드의 샘플 상품 사진(`ConsumerPanelStage`)입니다. 둥근 틀 안의 사진이면 `rounded-[inherit]`를 함께 붙입니다. 로고·일러스트·배너 같은 사진이 아닌 이미지에는 쓰지 않습니다.

### ExitPresence

열고 닫는 것을 부모가 `{isOpen && <Foo />}`처럼 그리거나 빼서 정하는 요소에 퇴장을 붙이는 래퍼입니다. `show`가 false가 되면 퇴장 시간 동안 마지막으로 그린 내용을 `useIsExiting()`이 true인 채로 더 그린 뒤 뺍니다. `Modal`·`CartModal`·`CheckoutModal`·`OrderCompleteModal`·`Toast`는 안에서 이미 감쌌으므로 `open`만 바꾸면 되고, 조건부로 그리는 화면(`{isOpen && <Foo />}`, 닫히면 `order`처럼 필수 값이 null이 되는 모달)은 바깥에서 직접 감쌉니다. 두 겹이 되어도 안쪽은 바깥의 퇴장 상태를 이어받으므로 퇴장 애니메이션과 닫기 차단이 그대로 동작합니다.

```tsx
<ExitPresence show={isCategoryMenuOpen}>
  {isCategoryMenuOpen && <CategorySheet onClose={handleCloseCategoryMenu} />}
</ExitPresence>

{/* 퇴장 중인지를 직접 받아야 하는 요소는 함수로 받습니다. */}
<ExitPresence show={isOpen}>{(isExiting) => <Panel data-closing={isExiting ? '' : undefined} />}</ExitPresence>
```

- 퇴장 중에 다시 열리면 안쪽 요소를 새로 만듭니다(닫으면 안쪽 상태가 초기화된다는 약속).
- 퇴장 중 모달은 Esc·딤 클릭·`cancel`로 닫기를 다시 요청하지 않습니다. 퇴장 중 모달 안에 포커스가 있을 때 새 모달이 열리면(장바구니 → 결제) 새 모달은 사라질 모달 안의 요소가 아니라 그 모달이 돌려줄 요소를 이어받고, 배경 스크롤 잠금은 겹쳐 열린 개수를 세서 앞 모달이 빠져도 풀리지 않습니다.
- 테스트 환경(jsdom)은 `matchMedia`가 없으면 애니메이션이 없는 것으로 보고 바로 뺍니다. 퇴장을 확인하려면 `matchMedia`를 stub하고 가짜 타이머로 `EXIT_DURATION_MS`만큼 넘깁니다(`ModalExit.test.tsx`).

## Skeleton · SkeletonGroup (Figma `198:107`)

| props                     | 설명                                                                  |
| ------------------------- | --------------------------------------------------------------------- |
| `Skeleton.className`      | 크기 클래스. 없으면 Figma 기본 240×16. 글줄은 높이 12~16(`h-3`~`h-4`) |
| `SkeletonGroup.label`     | 필수. 화면 읽기 프로그램에 알릴 로딩 안내                             |
| `SkeletonGroup.className` | 묶음 배치용 클래스                                                    |

```tsx
<SkeletonGroup label="상품 목록을 불러오는 중" className="flex flex-col gap-2">
  <Skeleton className="h-40 w-full" />
  <Skeleton className="h-4 w-3/4" />
</SkeletonGroup>
```

## Spinner (Figma `642:137`)

| props       | 설명                                                                  |
| ----------- | --------------------------------------------------------------------- |
| `size`      | `28`(기본, 인사이트 생성 중) 또는 `14`(Agent Row 진행 중)             |
| `className` | 바깥 여백 같은 배치용 클래스                                          |

장식이라 화면 읽기 프로그램에서 숨기므로 진행 상태는 옆 글자나 `role="status"` 영역으로 알립니다. 움직임 줄이기 설정이면 멈춥니다(`motion-reduce:animate-none`).

```tsx
<Spinner />
<Spinner size={14} />
```

## StepList (Figma `Step` 29:67) — 세로 단계 목록

| props          | 설명                                                        |
| -------------- | ----------------------------------------------------------- |
| `label`        | 필수. 목록 이름(화면 읽기 프로그램용)                       |
| `steps`        | 단계 이름 목록                                              |
| `currentIndex` | 현재 단계(0부터). 앞은 완료(체크), 뒤는 할 일(번호)로 보인다 |

```tsx
<StepList label="리포트 생성 단계" steps={['집계', '작성', '검사']} currentIndex={1} />
```

결제 처리 중 모달(`CheckoutModal`)과 상품 생성 도우미 단계(`ProductCreatePage`)는 같은 모양을 각자 그리고 있어, 나중에 이 컴포넌트로 옮길 수 있습니다.

## Notice (Figma `29:82`) — 안내·오류 표시

| props       | 값·설명                                                                                       |
| ----------- | --------------------------------------------------------------------------------------------- |
| `tone`      | `'note'`(기본) · `'warn'` · `'error'` · `'success'`                                           |
| `children`  | 문구. 오류는 서버 오류 응답의 `message`를 그대로 넘깁니다(코드별 문구를 컴포넌트에 두지 않음) |
| `requestId` | 서버 오류의 `requestId`. "요청 ID"로 표시. AI 실행 ID(`traceId`)는 화면에 보이지 않습니다(ROC-313) |
| `actions`   | 문구 아래 행동 버튼(재시도·직접 작성 등). `Button size="sm"` 권장                             |
| `className` | 배치용 클래스                                                                                 |
| `id`        | 입력칸의 `aria-describedby`로 이 문구를 연결할 때 쓰는 id                                     |

`error`는 `role="alert"`, `success`는 `role="status"`로 알립니다. `note`·`warn`은 알림 역할이 없습니다.

```tsx
<Notice
  tone="error"
  requestId={error.requestId}
  actions={
    <Button size="sm" onClick={retry}>
      다시 시도
    </Button>
  }
>
  {error.message}
</Notice>
```

## Toast (Figma `198:108`)

| props                | 설명                                                                                       |
| -------------------- | ------------------------------------------------------------------------------------------ |
| `open`               | true일 때 보임                                                                             |
| `message`            | 문구                                                                                       |
| `showIcon`           | 앞쪽 체크 표시(✓). 기본 true                                                               |
| `onClose`            | 표시 시간이 끝나면 호출. `open`을 false로 바꾸는 건 부모                                   |
| `durationMs`         | 표시 시간(ms). 기본 `TOAST_DEFAULT_DURATION_MS`(4000, 임시값). null이면 자동으로 닫지 않음 |
| `placementClassName` | 위치 클래스. 기본 `TOAST_DEFAULT_PLACEMENT`(`inset-x-4 bottom-12`)                         |

- 화면 하단 가운데(아래에서 48px)에 뜹니다. Figma 데스크톱 프레임(SCR-001 201:3795, SCR-024 201:661)이 모두 48px입니다.
- 화면 아래 고정 버튼을 피하거나(SCR-001 모바일 100px) 분할 화면의 오른쪽 영역 가운데에 띄울 때(SCR-024)는 `placementClassName`으로 바꿉니다.
- 알림 영역(`role="status"`)을 항상 그려 두므로, 화면에 `<Toast>`를 하나 두고 `open`·`message`만 바꿉니다.
- 여러 개 쌓기, 닫기 버튼, 마우스를 올렸을 때 멈추기는 아직 정하지 않았습니다.

```tsx
<Toast open={isToastOpen} message="로그아웃했어요" onClose={() => setIsToastOpen(false)} />
```

### ToastBubble (말풍선만)

`Toast`의 말풍선(Figma Toast 모양)만 따로 쓰는 공개 컴포넌트입니다. 알림 영역(`role="status"`)·화면 고정 위치·표시 시간 타이머가 없어서, 화면 안의 정지한 장식(랜딩 이용 방법 02의 "장바구니에 담았어요")처럼 모양만 필요할 때 씁니다. 실제 알림은 `Toast`를 씁니다.

| props      | 설명                                                                                                |
| ---------- | --------------------------------------------------------------------------------------------------- |
| `message`  | 문구                                                                                                |
| `showIcon` | 앞쪽 체크 표시                                                                                      |
| `animated` | 등장·퇴장 애니메이션(`animate-pop-in`·`animate-pop-out`) 여부. 기본 true, 정지한 장식이면 `false`   |

```tsx
<ToastBubble message="장바구니에 담았어요" showIcon animated={false} />
```

## Icon (Figma `Icon/*` `92:55`~`92:83`, `Icon/Trash` `634:138`)

| props       | 설명                                                                                   |
| ----------- | -------------------------------------------------------------------------------------- |
| `name`      | `search` · `cart` · `user` · `home` · `menu` · `trophy` · `back` · `next` · `close` · `check` · `trash` |
| `size`      | 24px가 아닌 크기를 고를 때. 이름마다 가능한 크기가 정해져 있습니다(아래 표). 생략하면 24px |
| `label`     | 의미가 있는 아이콘이면 읽어 줄 이름(`role="img"`). 없으면 장식으로 숨김(`aria-hidden`) |
| `className` | 배치용 클래스                                                                          |

기본 크기는 24×24입니다. 선 색은 글자색을 따르므로 감싸는 요소의 `text-*`로 바꿉니다(Figma 기본은 `text-fg`). 색이 박힌 `<img>` SVG나 `✓`·`›` 같은 글자 기호 대신 이 컴포넌트를 씁니다.

`size`로 고르는 크기는 Figma가 크기마다 선 굵기를 따로 그린 원본이라 24px 원본을 줄여 쓰지 않습니다(`SIZED_ICON_SOURCES`).

| `name` · `size`             | 쓰는 곳(Figma)                                       |
| --------------------------- | ---------------------------------------------------- |
| `close` 20                  | 확인 모달(`Modal`) 닫기(Modal/Confirm `30:125`, 선 2.2, `text-sub`). 장바구니·결제·주문 완료·카테고리 시트의 닫기는 화면 프레임대로 24px(`size` 생략, `text-fg`) |
| `close` 16 · `check` 16 · `dash` 16 | Notice·검사 결과 아이콘(선 2.4)              |
| `check` 14                  | Step 완료·Checkbox 체크(선 2.4)                      |
| `back` 16                   | Breadcrumb(`93:182`, 선 1.8)                         |
| `menu` 16                   | SCR-006 카테고리 칩(`246:2762`, 선 1.8로 통일)       |
| `next` 16 · `chevDown` 16   | 글자 기호 `›`·`▾`를 바꾼 아이콘(선 1.8). `▴`는 `chevDown`을 180도 돌려 쓴다 |
| `chevDown` 18               | Select 화살표(선 2)                                  |
| `disclosure` 10             | SCR-018 접기 표시(채운 삼각형)                       |

아이콘만 있는 버튼(닫기·뒤로·검색)은 `classNames.ts`의 `ICON_BUTTON_CLASS`(`-m-1 p-1` + hover `bg-sunk`)를 씁니다.

```tsx
<button type="button" aria-label="장바구니" className="text-fg">
  <Icon name="cart" />
</button>
<span className="text-primary"><Icon name="home" label="홈" /></span>
```

## Logo (Figma `Logo/Horizontal` 154:107, `Logo/Symbol` 154:108)

| props       | 설명                                                                                        |
| ----------- | ------------------------------------------------------------------------------------------- |
| `variant`   | `horizontal`(가로형 logo_h.png) · `symbol`(심볼 logo.png)                                   |
| `className` | 크기 클래스. 원본 비율을 유지한 채 상자 안에 맞춤(object-contain). 예: `h-9 w-33`, `size-8` |
| `alt`       | 기본 서비스 이름(`SERVICE_NAME`). 옆에 서비스 이름 글자가 있으면 빈 문자열로 숨김           |

```tsx
<Logo variant="horizontal" className="h-9 w-33" />
<Logo variant="symbol" alt="" className="size-8" />
```

## TabChip (Figma `Tab Chip` 29:53)

| props       | 설명                                                                                           |
| ----------- | ---------------------------------------------------------------------------------------------- |
| `selected`  | 고른 칩이면 true(`aria-pressed`). 다른 화면을 여는 칩(장보기 모바일 '카테고리')은 비워 둡니다 |
| `tone`      | 고른 칩의 색. 기본 `ink`, 장보기 소분류 패널은 `tint`(`bg/tint` 바탕 + `primary-ink` 굵은 글자) |
| `children`  | 칩 글자. 아이콘을 함께 넣으면 6px 간격으로 놓입니다                                            |
| `className` | 배치용 클래스                                                                                  |

높이 36, 좌우 14, `radius/pill`. 고른 칩은 `action/ink` 바탕에 굵은 글자, 고르지 않은 칩은 흰 바탕에 `border/strong` 테두리입니다. 그 밖의 `<button>` 속성은 그대로 전달됩니다.

| 상태        | hover                     | 규칙 |
| ----------- | ------------------------- | ---- |
| 고르지 않음 | `bg-surface` → `bg-sunk`  | 2    |
| 고름        | `bg-ink` 또는 `bg-tint`(tone=tint) + `state-dim` | 3 |

```tsx
<TabChip selected={categoryId === null} onClick={() => onSelect(null)}>전체</TabChip>
```

페이지 이동은 `<button>`이 아니라 링크로 만듭니다. 칩 모양이 필요하면 `tabChipClassName`으로 같은 클래스를 붙입니다(`selected`·`tone`·`className`).

```tsx
<Link to={shopCategoryPath(2)} className={tabChipClassName()}>과자/떡/베이커리</Link>
```

## QtyStepper (Figma `Qty Stepper` 93:189)

| props           | 설명                                                                                                  |
| --------------- | ----------------------------------------------------------------------------------------------------- |
| `value`         | 현재 수량                                                                                             |
| `onChange`      | 새 수량을 받는 함수                                                                                   |
| `label`         | 묶음 이름. 기본 `수량`. 버튼은 "{label} 줄이기"·"{label} 늘리기"로 읽힘                               |
| `decreaseLabel` | 줄이기 버튼 이름. 기본 "{label} 줄이기". 장바구니(SCR-008)는 수량 1일 때 "{상품명} 장바구니에서 빼기" |
| `min`·`max`     | 기본 `QTY_STEPPER_MIN`(1)·`QTY_STEPPER_MAX`(99). 가상 주문 API 범위(Figma 설명도 1~99)                |
| `disabled`      | 두 버튼 모두 비활성                                                                                   |

− 36 · 값 40 · + 36, `border/default` 테두리, `radius/sm`. 범위 끝에서는 해당 버튼이 비활성(50% 투명)입니다. 버튼 hover는 규칙 2(`bg-sunk`)입니다.

```tsx
<QtyStepper value={quantity} onChange={setQuantity} />
```

장바구니처럼 0으로 줄여 항목을 빼는 곳은 `min={0}`을 주고, 0이 된 값을 받으면 항목을 지웁니다(`src/components/cart/CartModal.tsx`).

## SelectTileGroup (Figma `Select Tile` 177:127)

하나만 고르는 큰 선택 타일 묶음입니다(온보딩·내 정보 수정의 연령대·성별). 네이티브 라디오(같은 `name`)와 `fieldset`·`legend`로 그려서 그룹 이름, 선택 상태, 화살표 키 이동, Tab 한 번으로 묶음에 들어가기를 브라우저가 맡습니다.

| props      | 설명                                                                                  |
| ---------- | ------------------------------------------------------------------------------------- |
| `legend`   | 묶음 이름(그룹의 접근 가능한 이름)                                                    |
| `name`     | 라디오 `name`. 같은 화면 안에서 묶음마다 다르게                                        |
| `options`  | `{ value, label }` 목록. `label`이 타일 글자이자 라디오 이름                            |
| `value`    | 고른 값. 아직 고르지 않았으면 `null`                                                  |
| `onChange` | 고른 값을 받는 함수                                                                   |
| `columns`  | 한 줄 타일 수(`2`·`3`)                                                                |
| `hint`     | 타일 아래 안내(Caption·`status/err`). 그룹 설명(`aria-describedby`)으로 연결         |
| `disabled` | 모든 타일을 고를 수 없게(저장 요청 중 등)                                             |

고르지 않은 타일은 흰 바탕에 `border/default` 1px, 고른 타일은 `bg/tint` 바탕에 `action/primary` 2px 테두리, `primary-ink` 글자입니다. 모서리 12, 글자 Body/Strong, 높이는 SCR-004 화면 값(모바일 52·1024px 이상 56)입니다. 키보드 포커스는 타일 외곽선으로 보입니다.

| 상태        | hover                    | 규칙 |
| ----------- | ------------------------ | ---- |
| 고르지 않음 | `bg-surface` → `bg-sunk` | 2    |
| 고름        | 없음(Figma 값 그대로)    | -    |

```tsx
<SelectTileGroup
  legend="성별"
  name="gender"
  options={[{ value: '여', label: '여성' }, { value: '남', label: '남성' }]}
  value={gender}
  onChange={setGender}
  columns={2}
/>
```
