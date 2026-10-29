# 공통 UI 컴포넌트

Figma `🧩 Components` 페이지(파일 키 `KkbbKvds1P7tM7ho7Wgec6`)를 옮긴 공통 컴포넌트입니다. 화면에서는 `src/components/ui`에서 가져다 씁니다.

```tsx
import { Button, TextField, ConfirmModal, Notice } from '../components/ui';
```

- 색·글자·모서리는 `src/index.css`의 `@theme` 토큰(`bg-primary`, `text-body`, `rounded-sm` 등)을 씁니다.
- 각 컴포넌트의 `className`은 바깥 여백·너비 같은 배치용입니다. 색·크기를 덮어쓰지 마세요(같은 속성의 클래스가 충돌하면 결과를 보장하지 않습니다).
- 키보드 포커스는 모든 컴포넌트에서 `action/primary` 색 2px 외곽선으로 표시합니다(`classNames.ts`의 `FOCUS_RING`).
- 개발 서버(`npm run dev`)에서 `/__dev/ui`를 열면 모든 컴포넌트와 상태를 볼 수 있습니다. 운영 빌드에는 들어가지 않습니다.

## Button (Figma `29:26`)

| props      | 값                                    | 기본값      | 설명                                               |
| ---------- | ------------------------------------- | ----------- | -------------------------------------------------- |
| `variant`  | `'point'` · `'primary'` · `'default'` | `'default'` | point=주요 행동, primary=로그인·확정, default=보조 |
| `size`     | `'lg'`(48px) · `'sm'`(36px)           | `'lg'`      |                                                    |
| `type`     | `button` 속성                         | `'button'`  | 폼 제출 버튼은 `type="submit"`을 명시              |
| `disabled` | boolean                               |             | 50% 투명(Figma Disabled), 누를 수 없음             |

그 밖의 `<button>` 속성은 그대로 전달됩니다.

```tsx
<Button variant="point" onClick={handleRequest}>진열 요청</Button>
<Button variant="default" size="sm" disabled>임시 저장</Button>
```

## 입력 필드: TextField · SelectField · TextareaField (Figma `30:54`)

| props          | 설명                                                                                  |
| -------------- | ------------------------------------------------------------------------------------- |
| `label`        | 필수. 화면 레이블이자 입력칸 이름                                                     |
| `required`     | 빨간 `*`와 `aria-required`. 브라우저 기본 검증 말풍선은 띄우지 않으므로 화면에서 검증 |
| `hint`         | 레이블 옆 보조 설명                                                                   |
| `helperText`   | 입력칸 아래 도움말                                                                    |
| `errorMessage` | 값이 있으면 오류 상태(빨간 테두리·문구). `aria-invalid`·`aria-describedby`로 연결     |
| `className`    | 감싸는 요소에 붙는 배치용 클래스                                                      |

그 밖의 `<input>`·`<select>`·`<textarea>` 속성(`value`, `onChange`, `placeholder`, `disabled`, `id` 등)은 입력칸에 전달됩니다. `SelectField`는 `<option>`을 children으로 받습니다.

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

```tsx
<ConfirmModal
  open={isConfirmOpen}
  title="진열을 요청할까요?"
  description="요청하면 운영자가 검토합니다."
  onConfirm={handleConfirm}
  onCancel={() => setIsConfirmOpen(false)}
/>
```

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

## Notice (Figma `29:82`) — 안내·오류 표시

| props       | 값·설명                                                                                       |
| ----------- | --------------------------------------------------------------------------------------------- |
| `tone`      | `'note'`(기본) · `'warn'` · `'error'` · `'success'`                                           |
| `children`  | 문구. 오류는 서버 오류 응답의 `message`를 그대로 넘깁니다(코드별 문구를 컴포넌트에 두지 않음) |
| `requestId` | 서버 오류의 `requestId`. "요청 ID"로 표시                                                     |
| `traceId`   | AI 실행 오류의 `details.traceId`. "실행 ID"로 표시                                            |
| `actions`   | 문구 아래 행동 버튼(재시도·직접 작성 등). `Button size="sm"` 권장                             |
| `className` | 배치용 클래스                                                                                 |

`error`는 `role="alert"`, `success`는 `role="status"`로 알립니다. `note`·`warn`은 알림 역할이 없습니다.

```tsx
<Notice
  tone="error"
  requestId={error.requestId}
  traceId={error.details?.traceId}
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

| props        | 설명                                                                                       |
| ------------ | ------------------------------------------------------------------------------------------ |
| `open`       | true일 때 보임                                                                             |
| `message`    | 문구                                                                                       |
| `showIcon`   | 앞쪽 체크 표시(✓). 기본 true                                                               |
| `onClose`    | 표시 시간이 끝나면 호출. `open`을 false로 바꾸는 건 부모                                   |
| `durationMs` | 표시 시간(ms). 기본 `TOAST_DEFAULT_DURATION_MS`(4000, 임시값). null이면 자동으로 닫지 않음 |

- 화면 하단 가운데(아래에서 48px, 임시값)에 뜹니다.
- 알림 영역(`role="status"`)을 항상 그려 두므로, 화면에 `<Toast>`를 하나 두고 `open`·`message`만 바꿉니다.
- 여러 개 쌓기, 닫기 버튼, 마우스를 올렸을 때 멈추기는 아직 정하지 않았습니다.

```tsx
<Toast open={isToastOpen} message="로그아웃했어요" onClose={() => setIsToastOpen(false)} />
```

## Icon (Figma `Icon/*` `92:55`~`92:83`)

| props       | 설명                                                                                   |
| ----------- | -------------------------------------------------------------------------------------- |
| `name`      | `search` · `cart` · `user` · `home` · `menu` · `trophy` · `back` · `next` · `close`    |
| `label`     | 의미가 있는 아이콘이면 읽어 줄 이름(`role="img"`). 없으면 장식으로 숨김(`aria-hidden`) |
| `className` | 배치용 클래스                                                                          |

크기는 24×24 고정입니다. 선 색은 글자색을 따르므로 감싸는 요소의 `text-*`로 바꿉니다(Figma 기본은 `text-fg`).

```tsx
<button type="button" aria-label="장바구니" className="text-fg">
  <Icon name="cart" />
</button>
<span className="text-primary"><Icon name="home" label="홈" /></span>
```
