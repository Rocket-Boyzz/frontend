import { formatPrice } from '../shop/formatPrice';
import { cx } from '../ui/classNames';

/** 가상 쇼핑이라 배송비와 실제 지출은 늘 0원이다(BR-001). */
const ZERO_AMOUNT = 0;

export interface ReceiptProps {
  /** 상품 금액이자 결제 금액(가상, 원). Figma Amount 속성 하나로 두 줄을 같이 바꾼다. */
  amount: number;
  className?: string;
}

/**
 * 금액 요약(Figma Receipt 94:156). 가상 결제 금액과 실제로 나가는 돈 0원을 함께 보여 준다(BR-001).
 * 결제(SCR-009)와 장바구니(SCR-008)가 같이 쓴다.
 */
export function Receipt({ amount, className }: ReceiptProps) {
  return (
    <dl className={cx('flex flex-col gap-2 rounded-md bg-sunk p-4', className)}>
      <div className="flex items-center justify-between gap-3 text-body-sm">
        <dt className="text-sub">상품 금액</dt>
        <dd className="text-fg">{formatPrice(amount)}</dd>
      </div>
      <div className="flex items-center justify-between gap-3 text-body-sm">
        <dt className="text-sub">배송비</dt>
        <dd className="text-fg">{formatPrice(ZERO_AMOUNT)}</dd>
      </div>
      {/* Figma의 1px 구분선(94:163)과 아래 8px 간격을 이 줄의 위 테두리·안쪽 여백으로 옮겼다(<dl> 안에 장식 요소를 두지 않으려고). */}
      <div className="flex items-center justify-between gap-3 border-t border-line pt-2 text-body-strong text-fg">
        <dt>결제 금액 (가상)</dt>
        <dd>{formatPrice(amount)}</dd>
      </div>
      <div className="flex items-center justify-between gap-3 text-body-strong">
        <dt className="text-fg">실제로 나가는 돈</dt>
        <dd className="text-ok">{formatPrice(ZERO_AMOUNT)}</dd>
      </div>
    </dl>
  );
}
