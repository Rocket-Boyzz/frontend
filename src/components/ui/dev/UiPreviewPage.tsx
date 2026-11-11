import { type ReactNode, useState } from 'react';
import {
  Button,
  type ButtonSize,
  type ButtonVariant,
  Checkbox,
  ConfirmModal,
  Icon,
  ICON_NAMES,
  Modal,
  Notice,
  type NoticeTone,
  QtyStepper,
  SelectField,
  Skeleton,
  SkeletonGroup,
  Spinner,
  TabChip,
  TextareaField,
  TextField,
  Toast,
} from '..';

const BUTTON_VARIANTS: readonly ButtonVariant[] = ['point', 'primary', 'default'];
const BUTTON_SIZES: readonly ButtonSize[] = ['lg', 'sm'];
const NOTICE_TONES: readonly NoticeTone[] = ['note', 'warn', 'error', 'success'];

interface SectionProps {
  title: string;
  figmaNode: string;
  children: ReactNode;
}

function Section({ title, figmaNode, children }: SectionProps) {
  return (
    <section className="flex flex-col gap-4 border-t border-line2 pt-6">
      <h2 className="text-h3 text-fg">
        {title} <span className="text-caption text-cap">Figma {figmaNode}</span>
      </h2>
      {children}
    </section>
  );
}

function ButtonSection() {
  return (
    <Section title="Button" figmaNode="29:26">
      {BUTTON_VARIANTS.map((variant) => (
        <div key={variant} className="flex flex-wrap items-center gap-3">
          <span className="w-16 text-caption text-cap">{variant}</span>
          {BUTTON_SIZES.map((size) => (
            <div key={size} className="flex flex-wrap items-center gap-3">
              <Button variant={variant} size={size}>
                버튼
              </Button>
              <Button variant={variant} size={size} disabled>
                버튼
              </Button>
            </div>
          ))}
        </div>
      ))}
    </Section>
  );
}

function FieldSection() {
  return (
    <Section title="Field" figmaNode="30:54">
      <div className="grid gap-6 md:grid-cols-2">
        <TextField label="항목 이름" required placeholder="입력값" />
        <TextField
          label="항목 이름"
          required
          defaultValue="입력값"
          errorMessage="항목 이름을 입력해 주세요."
        />
        <SelectField label="항목 이름" required defaultValue="a">
          <option value="a">입력값</option>
          <option value="b">다른 값</option>
        </SelectField>
        <SelectField
          label="항목 이름"
          required
          defaultValue="a"
          errorMessage="항목을 선택해 주세요."
        >
          <option value="a">입력값</option>
          <option value="b">다른 값</option>
        </SelectField>
        <TextareaField label="항목 이름" required defaultValue="입력값" />
        <TextareaField
          label="항목 이름"
          required
          defaultValue="입력값"
          errorMessage="상품 소개를 입력해 주세요."
        />
        <TextField
          label="보조 설명과 도움말"
          hint="선택 · 보조 설명"
          helperText="도움말"
          placeholder="입력값"
        />
        <TextField label="비활성" defaultValue="입력값" disabled />
      </div>
    </Section>
  );
}

function CheckboxSection() {
  const [isAgreed, setIsAgreed] = useState(false);
  const [isSubmitted, setIsSubmitted] = useState(false);
  const agreementError =
    isSubmitted && !isAgreed ? '주문 내용과 가상 결제 안내를 확인하고 동의해 주세요.' : undefined;

  return (
    <Section title="Checkbox" figmaNode="29:91">
      <div className="flex flex-wrap gap-4">
        <Checkbox label="확인 항목" defaultChecked />
        <Checkbox label="확인 항목" />
        <Checkbox label="비활성" disabled />
        <Checkbox label="비활성(체크)" disabled defaultChecked />
      </div>
      <Checkbox
        className="max-w-60"
        label="여러 줄 문구: 문구가 길어 줄이 바뀌면 상자는 첫 줄 가운데에 맞춥니다."
      />
      <p className="text-caption text-cap">오류: SCR-009 동의 미체크 오류 프레임 기준</p>
      <Checkbox
        label="실제 돈이 나가지 않는 가상 결제임을 확인했습니다."
        checked={isAgreed}
        onChange={(event) => setIsAgreed(event.target.checked)}
        errorMessage={agreementError}
      />
      <div>
        <Button variant="point" size="sm" onClick={() => setIsSubmitted(true)}>
          동의 확인
        </Button>
      </div>
    </Section>
  );
}

function ModalSection() {
  const [isConfirmOpen, setIsConfirmOpen] = useState(false);
  const [isContentOpen, setIsContentOpen] = useState(false);
  const [lastResult, setLastResult] = useState('');

  return (
    <Section title="Modal / Confirm" figmaNode="30:122">
      <div className="flex flex-wrap gap-3">
        <Button variant="default" onClick={() => setIsConfirmOpen(true)}>
          확인 모달 열기
        </Button>
        <Button variant="default" onClick={() => setIsContentOpen(true)}>
          내용 모달 열기
        </Button>
      </div>
      {lastResult && <p className="text-caption text-cap">마지막 선택: {lastResult}</p>}
      <ConfirmModal
        open={isConfirmOpen}
        title="확인할 내용"
        description="이 작업을 하면 어떤 일이 일어나는지 설명합니다."
        onConfirm={() => {
          setLastResult('확인');
          setIsConfirmOpen(false);
        }}
        onCancel={() => {
          setLastResult('취소');
          setIsConfirmOpen(false);
        }}
      />
      <Modal
        open={isContentOpen}
        onClose={() => setIsContentOpen(false)}
        title="내용 모달"
        description="입력 필드 같은 내용을 넣을 수 있습니다."
        actions={
          <Button variant="point" onClick={() => setIsContentOpen(false)}>
            쇼핑 계속하기
          </Button>
        }
      >
        <TextField label="메모" placeholder="입력값" />
      </Modal>
    </Section>
  );
}

function SkeletonSection() {
  return (
    <Section title="Skeleton" figmaNode="198:107">
      <Skeleton />
      <SkeletonGroup label="상품 목록을 불러오는 중" className="flex flex-col gap-2">
        <Skeleton className="h-40 w-full max-w-60" />
        <Skeleton className="h-4 w-full max-w-60" />
        <Skeleton className="h-3 w-32" />
      </SkeletonGroup>
    </Section>
  );
}

function SpinnerSection() {
  return (
    <Section title="Spinner" figmaNode="642:137">
      <Spinner />
      <Spinner size={14} />
    </Section>
  );
}

function NoticeSection() {
  return (
    <Section title="Notice" figmaNode="29:82">
      <div className="grid gap-4 md:grid-cols-2">
        {NOTICE_TONES.map((tone) => (
          <Notice key={tone} tone={tone}>
            안내 문구가 들어갑니다.
          </Notice>
        ))}
      </div>
      <Notice
        tone="error"
        requestId="req_7f3c21"
        traceId="run-q8w2e5r1t9"
        actions={
          <>
            <Button variant="default" size="sm">
              다시 시도
            </Button>
            <Button variant="default" size="sm">
              직접 작성
            </Button>
          </>
        }
      >
        LLM 응답 오류로 3번 시도 모두 실패했습니다.
      </Notice>
    </Section>
  );
}

function ToastSection() {
  const [isToastOpen, setIsToastOpen] = useState(false);

  return (
    <Section title="Toast" figmaNode="198:108">
      <div>
        <Button variant="default" onClick={() => setIsToastOpen(true)}>
          토스트 띄우기
        </Button>
      </div>
      <Toast open={isToastOpen} message="로그아웃했어요" onClose={() => setIsToastOpen(false)} />
    </Section>
  );
}

const SIZED_ICON_PREVIEWS = [
  { key: 'back-16', icon: <Icon name="back" size={16} />, caption: 'back 16' },
  { key: 'menu-16', icon: <Icon name="menu" size={16} />, caption: 'menu 16' },
  { key: 'close-16', icon: <Icon name="close" size={16} />, caption: 'close 16' },
  { key: 'close-20', icon: <Icon name="close" size={20} />, caption: 'close 20' },
  { key: 'check-14', icon: <Icon name="check" size={14} />, caption: 'check 14' },
  { key: 'check-16', icon: <Icon name="check" size={16} />, caption: 'check 16' },
  { key: 'dash-16', icon: <Icon name="dash" size={16} />, caption: 'dash 16' },
  { key: 'disclosure-10', icon: <Icon name="disclosure" size={10} />, caption: 'disclosure 10' },
  { key: 'chevDown-18', icon: <Icon name="chevDown" size={18} />, caption: 'chevDown 18' },
] as const;

function IconSection() {
  return (
    <Section title="Icon" figmaNode="92:55~92:83">
      <ul className="flex flex-wrap gap-4">
        {ICON_NAMES.map((name) => (
          <li key={name} className="flex w-16 flex-col items-center gap-1 text-fg">
            <Icon name={name} />
            <span className="text-caption text-cap">{name}</span>
          </li>
        ))}
      </ul>
      <div className="flex items-center gap-4">
        <span className="text-primary">
          <Icon name="cart" label="장바구니" />
        </span>
        <span className="text-caption text-cap">글자색(text-primary)으로 선 색을 바꾼 예</span>
      </div>
      {/* 24px가 아닌 크기: size로 고른다(Figma가 크기마다 선 굵기를 따로 그린 원본). */}
      <ul className="flex flex-wrap gap-4">
        {SIZED_ICON_PREVIEWS.map(({ key, icon, caption }) => (
          <li key={key} className="flex w-16 flex-col items-center gap-1 text-fg">
            {icon}
            <span className="text-caption text-cap">{caption}</span>
          </li>
        ))}
      </ul>
    </Section>
  );
}

function TabChipSection() {
  const [selected, setSelected] = useState('전체');

  return (
    <Section title="Tab Chip" figmaNode="29:53">
      <div className="flex flex-wrap gap-2">
        {['전체', '라면/면류', '음료'].map((label) => (
          <TabChip key={label} selected={selected === label} onClick={() => setSelected(label)}>
            {label}
          </TabChip>
        ))}
        <TabChip disabled>비활성</TabChip>
      </div>
    </Section>
  );
}

function QtyStepperSection() {
  const [quantity, setQuantity] = useState(1);

  return (
    <Section title="Qty Stepper" figmaNode="93:189">
      <div className="flex flex-wrap items-center gap-4">
        <QtyStepper value={quantity} onChange={setQuantity} />
        <QtyStepper value={1} onChange={() => {}} disabled label="비활성 수량" />
      </div>
    </Section>
  );
}

/** 개발 서버 전용 공통 UI 컴포넌트 미리보기. 운영 빌드에는 들어가지 않는다(main.tsx 참고). */
export function UiPreviewPage() {
  return (
    <div className="min-h-screen bg-surface text-fg">
      <main className="mx-auto flex max-w-5xl flex-col gap-8 px-4 py-8 sm:px-6">
        <header className="flex flex-col gap-1">
          <h1 className="text-h3 text-fg">공통 UI 컴포넌트 미리보기</h1>
          <p className="text-body-sm text-sub">
            개발 서버에서만 열리는 화면입니다. 사용법은 src/components/ui/README.md를 보세요.
          </p>
        </header>
        <ButtonSection />
        <FieldSection />
        <CheckboxSection />
        <ModalSection />
        <SkeletonSection />
        <SpinnerSection />
        <NoticeSection />
        <ToastSection />
        <IconSection />
        <TabChipSection />
        <QtyStepperSection />
      </main>
    </div>
  );
}
