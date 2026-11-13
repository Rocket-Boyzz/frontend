import { Fragment, useEffect, useId, useRef, useState } from 'react';
import radioCheckedIcon from '../../assets/checkout/radio-checked.svg';
import radioUncheckedIcon from '../../assets/checkout/radio-unchecked.svg';
import { formatPrice } from '../shop/formatPrice';
import { Button, Checkbox, ExitPresence, Icon, ModalFrame, Notice, StepList } from '../ui';
import { cx, ICON_BUTTON_CLASS, PANEL_EDGE_CLASS } from '../ui/classNames';
import type {
  CheckoutError,
  CheckoutItem,
  CheckoutSubmission,
  PaymentMethod,
} from './checkoutTypes';
import { BANKS, EASY_PAY_APPS, type BankId, type EasyPayAppId } from './paymentDetailOptions';
import { BankTransferPicker, EasyPayPicker } from './PaymentDetailPickers';
import { Receipt } from './Receipt';

const SCREEN_ID = 'SCR-009';

/** 동의 없이 결제했을 때(Figma 199:2392 Notice). */
export const AGREEMENT_ERROR_MESSAGE = '주문 내용과 가상 결제 안내를 확인하고 동의해 주세요.';
/** 결제 실패에 서버 message가 없을 때. Figma에 결제 실패 프레임이 없어 정한 문구다. */
export const DEFAULT_CHECKOUT_ERROR_MESSAGE =
  '가상 결제를 마치지 못했어요. 잠시 후 다시 시도해 주세요.';

interface PaymentMethodOption {
  id: PaymentMethod;
  label: string;
  /** 데스크톱에만 보이는 설명(100:570 등). 모바일 시트(103:1195)에는 없다. */
  description: string;
  /** 결제 처리 중 두 번째 단계 문구. Figma(100:602)에는 가상 카드 문구만 있다. */
  approvingStepLabel: string;
}

/** 결제 수단 3종(D23). 순서와 문구는 Figma 100:564. */
const PAYMENT_METHODS: readonly PaymentMethodOption[] = [
  {
    id: 'card',
    label: '가상 카드',
    description: '카드사 승인 과정을 흉내 내요',
    approvingStepLabel: '카드사에 승인을 요청하고 있어요',
  },
  {
    id: 'easyPay',
    label: '간편결제',
    description: '결제 앱 승인을 흉내 내요',
    approvingStepLabel: '결제 앱에 승인을 요청하고 있어요',
  },
  {
    id: 'bankTransfer',
    label: '무통장 입금',
    description: '입금 확인을 흉내 내요',
    approvingStepLabel: '입금을 확인하고 있어요',
  },
];

type VirtualCardId = 'dawn' | 'sunset' | 'bite';

interface VirtualCard {
  id: VirtualCardId;
  /** 결제 수단 이름(payLabel)으로 넘기는 카드 이름. */
  name: string;
  maskedNumber: string;
  gradientClassName: string;
}

/** 가상 카드 3장(128:1598). 재미로 고르는 디자인이고 할부는 없다(D23). */
const VIRTUAL_CARDS: readonly VirtualCard[] = [
  {
    id: 'dawn',
    name: '새벽카드',
    maskedNumber: '•••• 1004',
    gradientClassName: 'from-vcard-dawn-from to-vcard-dawn-to',
  },
  {
    id: 'sunset',
    name: '노을카드',
    maskedNumber: '•••• 2580',
    gradientClassName: 'from-vcard-sunset-from to-vcard-sunset-to',
  },
  {
    id: 'bite',
    name: '한입카드',
    maskedNumber: '•••• 0815',
    gradientClassName: 'from-vcard-bite-from to-vcard-bite-to',
  },
];

/** 키보드 포커스. 라디오는 화면에서 숨기고(sr-only) 바로 뒤 타일에 FOCUS_RING과 같은 외곽선을 그린다. */
const PEER_FOCUS_RING =
  'peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-primary';

/** 고른 결제 수단 이름(payLabel). 가상 카드 = 카드 이름, 간편결제 = 앱 이름, 무통장 입금 = '{은행} 무통장 입금'. 백엔드 상한은 50자다. */
function getPayLabel(
  method: PaymentMethod,
  cardId: VirtualCardId,
  appId: EasyPayAppId,
  bankId: BankId,
): string {
  const methodLabel = PAYMENT_METHODS.find((option) => option.id === method)?.label ?? method;
  switch (method) {
    case 'card':
      return VIRTUAL_CARDS.find((card) => card.id === cardId)?.name ?? methodLabel;
    case 'easyPay':
      return EASY_PAY_APPS.find((app) => app.id === appId)?.name ?? methodLabel;
    case 'bankTransfer': {
      const bankName = BANKS.find((bank) => bank.id === bankId)?.name ?? BANKS[0].name;
      return `${bankName} ${methodLabel}`;
    }
  }
}

export interface CheckoutModalProps {
  /** true일 때만 그린다. 닫으면 결제 수단·동의 같은 안쪽 상태가 초기화된다. */
  open: boolean;
  /** 주문할 상품. 바로 구매는 1개, 장바구니 결제는 여러 개. */
  items: readonly CheckoutItem[];
  /** 닫기 버튼·Esc·딤 클릭. 열기 전 화면으로 돌아간다. 결제 처리 중에는 부르지 않는다. */
  onClose: () => void;
  /** 동의 후 '가상 결제하기'. 주문 요청(POST /virtual-orders)은 부르는 쪽(ROC-34)이 한다. */
  onSubmit?: (submission: CheckoutSubmission) => void;
  /** 결제 요청 중(100:602). 단계 표시로 바뀌고 다시 누르거나 닫을 수 없다. */
  isSubmitting?: boolean;
  /** 결제 실패. 결제 버튼 위에 오류를 보여 주고 다시 누를 수 있다(Figma에 없는 상태). */
  submitError?: CheckoutError;
  /** 처음 골라 둘 결제 수단. 기본은 가상 카드다. 화면 상태 미리보기(간편결제·무통장 입금 선택 프레임)에 쓴다. */
  initialPaymentMethod?: PaymentMethod;
  /** 동의 상자의 처음 값. 화면 상태 미리보기(Figma 100:500은 체크된 모습)에 쓴다. */
  initialIsAgreed?: boolean;
  /** 결제를 한 번 누른 상태로 시작한다. 미리보기에서 동의 미체크 오류(199:2392)를 보여 줄 때 쓴다. */
  initialHasSubmitAttempt?: boolean;
}

/**
 * SCR-009 가상 주문·결제 모달(Figma 데스크톱 100:500, 모바일 390 전체 화면 시트 103:1175).
 * 주문 상품 → 결제 수단(가상) → 금액 요약(실제 지출 0원) → 동의 → 가상 결제 순서다.
 * 데스크톱(1280px 이상)은 가운데 상자, 그보다 좁으면 화면 전체를 덮는 시트이고 동의·결제 버튼이 아래에 고정된다.
 */
export function CheckoutModal(props: CheckoutModalProps) {
  return (
    <ExitPresence show={props.open}>{props.open && <CheckoutDialog {...props} />}</ExitPresence>
  );
}

function CheckoutDialog({
  items,
  onClose,
  onSubmit,
  isSubmitting = false,
  submitError,
  initialPaymentMethod = 'card',
  initialIsAgreed = false,
  initialHasSubmitAttempt = false,
}: CheckoutModalProps) {
  const titleId = useId();
  const agreementId = useId();
  const submitButtonId = useId();
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>(initialPaymentMethod);
  const [cardId, setCardId] = useState<VirtualCardId>('dawn');
  const [easyPayAppId, setEasyPayAppId] = useState<EasyPayAppId>('naver');
  const [bankId, setBankId] = useState<BankId>('dawn');
  const [isAgreed, setIsAgreed] = useState(initialIsAgreed);
  const [hasSubmitAttempt, setHasSubmitAttempt] = useState(initialHasSubmitAttempt);

  const totalAmount = items.reduce((sum, item) => sum + item.price * item.quantity, 0);
  const totalQuantity = items.reduce((sum, item) => sum + item.quantity, 0);
  const isAgreementErrorVisible = hasSubmitAttempt && !isAgreed;

  useEffect(() => {
    if (isSubmitting || !submitError) return;
    // 처리 중 상자(포커스가 있던 곳)가 사라지고 결제 화면으로 돌아오면 포커스가 body로 빠진다(NFR-012).
    // 오류는 role="alert"로 알리고, 바로 다시 시도할 수 있게 결제 버튼으로 포커스를 옮긴다.
    document.getElementById(submitButtonId)?.focus();
  }, [isSubmitting, submitError, submitButtonId]);

  function handleSubmit() {
    // 처리 중에는 버튼이 없다. 같은 렌더 안의 연속 입력은 이 prop이 아직 false라 막지 못하므로, 주문을 보내는 쪽이 따로 막는다(ROC-34).
    if (isSubmitting) return;
    setHasSubmitAttempt(true);
    if (!isAgreed) {
      // 오류는 role="alert"로 알리고, 키보드 사용자가 바로 고칠 수 있게 동의 상자로 포커스를 옮긴다.
      document.getElementById(agreementId)?.focus();
      return;
    }
    onSubmit?.({
      paymentMethod,
      payLabel: getPayLabel(paymentMethod, cardId, easyPayAppId, bankId),
    });
  }

  return (
    <ModalFrame
      onClose={onClose}
      labelledBy={titleId}
      isDismissible={!isSubmitting}
      // 결제 화면은 모바일에서 화면 전체를 덮는 시트라 바깥 여백이 없다. 처리 중 상자는 어느 너비에서나 가운데 상자다.
      paddingClassName={isSubmitting ? 'p-4' : 'p-0 xl:p-4'}
    >
      {isSubmitting ? (
        <ProcessingPanel titleId={titleId} paymentMethod={paymentMethod} />
      ) : (
        <div
          data-screen-id={SCREEN_ID}
          className={cx(
            'flex h-full w-full flex-col bg-surface xl:h-auto xl:max-h-full xl:w-130 xl:overflow-y-auto xl:overscroll-contain xl:rounded-md xl:shadow-modal',
            PANEL_EDGE_CLASS,
          )}
        >
          {/* 머리: 모바일 시트(103:1176)는 아래 테두리·H3, 데스크톱(100:549)은 H2. */}
          <div className="flex shrink-0 items-center justify-between gap-2 border-b border-line3 px-4 pt-4 pb-3 xl:border-b-0 xl:px-6 xl:pt-6 xl:pb-0">
            <h2 id={titleId} className="text-h3 text-fg xl:text-h2">
              가상 주문·결제
            </h2>
            {/* 닫기 아이콘은 Icon/Close(92:83) 24px·text/primary(장바구니 100:371·103:1112, 결제 100:551·103:1178, 주문 완료 103:1228, 카테고리 187:2162). 누르는 영역은 ICON_BUTTON_CLASS가 아이콘 크기 + 8px(32×32)로 넓힌다. */}
            <button
              type="button"
              aria-label="닫기"
              onClick={onClose}
              className={cx(ICON_BUTTON_CLASS, 'text-fg')}
            >
              <Icon name="close" />
            </button>
          </div>

          {/* 본문: 모바일은 머리·아래 고정 영역 사이에서 스크롤한다. 데스크톱은 상자 전체가 스크롤한다. */}
          <div className="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto overscroll-contain p-4 xl:flex-none xl:overflow-visible xl:px-6 xl:pt-4 xl:pb-0">
            <OrderItems items={items} totalQuantity={totalQuantity} />
            <PaymentMethods
              paymentMethod={paymentMethod}
              onPaymentMethodChange={setPaymentMethod}
              cardId={cardId}
              onCardChange={setCardId}
              easyPayAppId={easyPayAppId}
              onEasyPayAppChange={setEasyPayAppId}
              bankId={bankId}
              onBankChange={setBankId}
            />
            <Receipt amount={totalAmount} />
          </div>

          {/* 동의·실행. 모바일은 아래 고정(103:1181), 데스크톱은 본문 아래 16px 간격으로 이어진다. */}
          <div className="flex shrink-0 flex-col gap-2 border-t border-line3 px-4 pt-3 pb-5 xl:gap-4 xl:border-t-0 xl:px-6 xl:pt-4 xl:pb-6">
            <Checkbox
              id={agreementId}
              label={
                <>
                  {/* 모바일 시트(103:1181)는 짧은 문구, 데스크톱(100:548)은 긴 문구다. */}
                  <span className="xl:hidden">가상 결제임을 확인했습니다.</span>
                  <span className="hidden xl:inline">
                    실제 돈이 나가지 않는 가상 결제임을 확인했습니다.
                  </span>
                </>
              }
              checked={isAgreed}
              onChange={(event) => setIsAgreed(event.target.checked)}
              errorMessage={isAgreementErrorVisible ? AGREEMENT_ERROR_MESSAGE : undefined}
            />
            {submitError && (
              <Notice tone="error" requestId={submitError.requestId}>
                {submitError.message || DEFAULT_CHECKOUT_ERROR_MESSAGE}
              </Notice>
            )}
            <Button id={submitButtonId} variant="point" className="w-full" onClick={handleSubmit}>
              {formatPrice(totalAmount)} 가상 결제하기
            </Button>
          </div>
        </div>
      )}
    </ModalFrame>
  );
}

function OrderItems({
  items,
  totalQuantity,
}: {
  items: readonly CheckoutItem[];
  totalQuantity: number;
}) {
  return (
    <section className="flex flex-col gap-1.5">
      <h3 className="text-body-strong text-fg">
        주문 상품 {items.length}종 · {totalQuantity}개
      </h3>
      <ul className="flex flex-col gap-1.5">
        {items.map((item) => (
          <li key={item.productId} className="flex items-start justify-between gap-3 text-body-sm">
            <span className="min-w-0 break-keep text-fg2">
              {item.productName} × {item.quantity}
            </span>
            <span className="shrink-0 text-fg">{formatPrice(item.price * item.quantity)}</span>
          </li>
        ))}
      </ul>
    </section>
  );
}

interface PaymentMethodsProps {
  paymentMethod: PaymentMethod;
  onPaymentMethodChange: (method: PaymentMethod) => void;
  cardId: VirtualCardId;
  onCardChange: (cardId: VirtualCardId) => void;
  easyPayAppId: EasyPayAppId;
  onEasyPayAppChange: (appId: EasyPayAppId) => void;
  bankId: BankId;
  onBankChange: (bankId: BankId) => void;
}

/** 결제 수단(가상) 3종과, 고른 수단 바로 아래에만 펼쳐지는 상세 고르기(카드·결제 앱·은행). */
function PaymentMethods({
  paymentMethod,
  onPaymentMethodChange,
  cardId,
  onCardChange,
  easyPayAppId,
  onEasyPayAppChange,
  bankId,
  onBankChange,
}: PaymentMethodsProps) {
  const name = useId();
  return (
    <fieldset className="min-w-0">
      <legend className="mb-2 text-body-strong text-fg">결제 수단 (가상)</legend>
      <div className="flex flex-col gap-2">
        {PAYMENT_METHODS.map((option) => {
          const isSelected = paymentMethod === option.id;
          return (
            <Fragment key={option.id}>
              <label className="relative flex cursor-pointer">
                <input
                  type="radio"
                  name={name}
                  value={option.id}
                  checked={isSelected}
                  onChange={() => onPaymentMethodChange(option.id)}
                  className="peer sr-only"
                />
                {/*
                  고른 수단: bg/tint 바탕·action/primary 2px(100:566) / 그 밖: 흰 바탕·border/default 1px(100:571).
                  hover는 흰 바탕만 bg/sunken(규칙 2), 고른 수단은 Figma 값 그대로 둔다.
                */}
                <span
                  className={cx(
                    'flex w-full items-center gap-3 rounded-md px-3.5 py-3',
                    isSelected
                      ? 'border-2 border-primary bg-tint'
                      : 'border border-line bg-surface hover:bg-sunk',
                    PEER_FOCUS_RING,
                  )}
                >
                  <img
                    src={isSelected ? radioCheckedIcon : radioUncheckedIcon}
                    alt=""
                    width={18}
                    height={18}
                    className="shrink-0"
                  />
                  <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                    <span className="text-body-sm-strong text-fg">{option.label}</span>
                    <span className="hidden text-caption text-cap xl:block">
                      {option.description}
                    </span>
                  </span>
                </span>
              </label>
              {option.id === 'card' && isSelected && (
                <VirtualCardPicker cardId={cardId} onCardChange={onCardChange} />
              )}
              {option.id === 'easyPay' && isSelected && (
                <EasyPayPicker appId={easyPayAppId} onAppChange={onEasyPayAppChange} />
              )}
              {option.id === 'bankTransfer' && isSelected && (
                <BankTransferPicker bankId={bankId} onBankChange={onBankChange} />
              )}
            </Fragment>
          );
        })}
      </div>
    </fieldset>
  );
}

function VirtualCardPicker({
  cardId,
  onCardChange,
}: {
  cardId: VirtualCardId;
  onCardChange: (cardId: VirtualCardId) => void;
}) {
  const name = useId();
  const noteId = useId();
  return (
    <fieldset aria-describedby={noteId} className="flex min-w-0 flex-col gap-2">
      <legend className="sr-only">가상 카드 고르기</legend>
      {/* 고른 카드는 3px 테두리가 크기에 더해져 Figma(199:2462 156×78, 나머지 150×72)처럼 조금 더 크다. */}
      <div className="flex items-start gap-2">
        {VIRTUAL_CARDS.map((card) => {
          const isSelected = cardId === card.id;
          return (
            // 카드(label)가 바로 줄의 flex 항목이어야 고른 카드의 테두리가 크기에 더해진다.
            // 색이 채워진 조작 요소라 hover는 상태 레이어(규칙 3). 그라데이션도 배경 이미지라 state-dim을
            // 같은 요소에 걸면 덮어쓰므로 ::after 층에 건다. 고른 카드는 Figma 값 그대로 둔다.
            // 그라데이션은 Figma처럼 sRGB로 섞는다(Tailwind 기본은 oklab).
            <label
              key={card.id}
              className={cx(
                'relative flex min-w-0 flex-1 cursor-pointer flex-col gap-3.5 overflow-hidden rounded-md bg-linear-to-r/srgb px-3 py-2.5 text-on-ink',
                'after:pointer-events-none after:absolute after:inset-0',
                'has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-primary',
                card.gradientClassName,
                isSelected ? 'border-3 border-primary' : 'hover:after:state-dim',
              )}
            >
              <input
                type="radio"
                name={name}
                value={card.id}
                checked={isSelected}
                onChange={() => onCardChange(card.id)}
                className="sr-only"
              />
              <span className="text-body-sm-strong whitespace-nowrap">{card.name}</span>
              <span className="text-caption whitespace-nowrap">{card.maskedNumber}</span>
            </label>
          );
        })}
      </div>
      <p id={noteId} className="text-caption break-keep text-cap">
        가상 카드는 재미로 고르는 디자인이에요. 할부 없이 한 번에 가상 결제돼요.
      </p>
    </fieldset>
  );
}

/**
 * 결제 처리 중(Figma 100:602). 닫기 버튼 없이 단계만 보여 준다(Figma Step 29:67 모양).
 * 단계는 진행 표시용이라 2단계(승인 요청 중)에 머문다. 요청이 끝나면 부르는 쪽이 완료 모달이나 오류로 바꾼다.
 */
function ProcessingPanel({
  titleId,
  paymentMethod,
}: {
  titleId: string;
  paymentMethod: PaymentMethod;
}) {
  const panelRef = useRef<HTMLDivElement>(null);
  const approvingStepLabel =
    PAYMENT_METHODS.find((option) => option.id === paymentMethod)?.approvingStepLabel ??
    PAYMENT_METHODS[0].approvingStepLabel;
  const steps = ['결제 정보를 확인했어요', approvingStepLabel, '승인 완료'];

  useEffect(() => {
    // 누른 결제 버튼이 사라지므로 포커스를 이 상자로 옮겨 모달 밖으로 빠지지 않게 한다.
    panelRef.current?.focus();
  }, []);

  return (
    <div
      ref={panelRef}
      tabIndex={-1}
      data-screen-id={SCREEN_ID}
      // 프로그램으로 포커스를 받는 상자라 평소에는 포커스 외곽선이 없고, 고대비 모드에서만 투명 외곽선이 경계로 남는다(PANEL_EDGE_CLASS).
      className={cx(
        'flex w-full max-w-120 flex-col gap-4 rounded-md bg-surface p-6 shadow-modal',
        PANEL_EDGE_CLASS,
      )}
    >
      <h2 id={titleId} className="text-h2 text-fg">
        가상 결제 진행 중
      </h2>
      <StepList label="결제 진행 단계" steps={steps} currentIndex={1} />
      <p className="text-body-sm text-sub">
        가상 결제라 실제 돈은 나가지 않아요. 창을 닫지 말고 잠시 기다려 주세요.
      </p>
    </div>
  );
}
