import { fireEvent, render, screen, within } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { CheckoutModal, type CheckoutModalProps } from './CheckoutModal';
import type { CheckoutItem } from './checkoutTypes';

/** Figma SCR-009(100:500) 예시 주문: 3종 4개, 8,600원. */
const ITEMS: readonly CheckoutItem[] = [
  { productId: 'p-cola', productName: '콜라향 제로 탄산수', price: 1500, quantity: 2 },
  { productId: 'p-chips', productName: '버터꿀 감자칩', price: 1700, quantity: 1 },
  { productId: 'p-gimbap', productName: '떡갈비 냉동 김밥', price: 3900, quantity: 1 },
];

function renderCheckout(props: Partial<CheckoutModalProps> = {}) {
  return render(<CheckoutModal open items={ITEMS} onClose={() => {}} {...props} />);
}

const AGREEMENT_NAME = /가상 결제임을 확인했습니다/;

describe('CheckoutModal(SCR-009) — ROC-33', () => {
  it('여러 상품의 이름·수량·금액과 합계, 실제 지출 0원을 보여 준다', () => {
    renderCheckout();

    const dialog = screen.getByRole('dialog', { name: '가상 주문·결제' });
    expect(within(dialog).getByText('주문 상품 3종 · 4개')).toBeInTheDocument();
    expect(within(dialog).getByText('콜라향 제로 탄산수 × 2')).toBeInTheDocument();
    expect(within(dialog).getByText('3,000원')).toBeInTheDocument();
    expect(within(dialog).getByText('버터꿀 감자칩 × 1')).toBeInTheDocument();
    expect(within(dialog).getByText('떡갈비 냉동 김밥 × 1')).toBeInTheDocument();
    expect(within(dialog).getByText('상품 금액').nextElementSibling).toHaveTextContent('8,600원');
    expect(within(dialog).getByText('배송비').nextElementSibling).toHaveTextContent('0원');
    expect(within(dialog).getByText('결제 금액 (가상)').nextElementSibling).toHaveTextContent(
      '8,600원',
    );
    expect(within(dialog).getByText('실제로 나가는 돈').nextElementSibling).toHaveTextContent(
      '0원',
    );
    expect(within(dialog).getByRole('button', { name: '8,600원 가상 결제하기' })).toBeEnabled();
  });

  it('상품 하나(바로 구매)도 같은 모양으로 보여 준다', () => {
    renderCheckout({
      items: [{ productId: 'p-squid', productName: '버터풍미 오징어채', price: 4900, quantity: 2 }],
    });

    expect(screen.getByText('주문 상품 1종 · 2개')).toBeInTheDocument();
    expect(screen.getByText('버터풍미 오징어채 × 2')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: '9,800원 가상 결제하기' })).toBeInTheDocument();
  });

  it('동의하지 않고 결제하면 오류를 보여 주고 결제를 넘기지 않는다', () => {
    const handleSubmit = vi.fn();
    renderCheckout({ onSubmit: handleSubmit });

    fireEvent.click(screen.getByRole('button', { name: '8,600원 가상 결제하기' }));

    expect(handleSubmit).not.toHaveBeenCalled();
    expect(screen.getByRole('alert')).toHaveTextContent(
      '주문 내용과 가상 결제 안내를 확인하고 동의해 주세요.',
    );
    const agreement = screen.getByRole('checkbox', { name: AGREEMENT_NAME });
    expect(agreement).toHaveAttribute('aria-invalid', 'true');
    expect(agreement).toHaveFocus();

    // 동의하면 오류가 사라진다.
    fireEvent.click(agreement);
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  it('동의하고 결제하면 고른 결제 수단 이름을 넘긴다(기본: 가상 카드 · 새벽카드)', () => {
    const handleSubmit = vi.fn();
    renderCheckout({ onSubmit: handleSubmit });

    expect(screen.getByRole('radio', { name: /가상 카드/ })).toBeChecked();
    expect(screen.getByRole('radio', { name: /새벽카드/ })).toBeChecked();

    fireEvent.click(screen.getByRole('checkbox', { name: AGREEMENT_NAME }));
    fireEvent.click(screen.getByRole('button', { name: '8,600원 가상 결제하기' }));

    expect(handleSubmit).toHaveBeenCalledWith({ paymentMethod: 'card', payLabel: '새벽카드' });
  });

  it('가상 카드를 바꾸면 그 카드 이름을 넘기고, 다른 결제 수단을 고르면 카드 고르기를 접는다', () => {
    const handleSubmit = vi.fn();
    renderCheckout({ onSubmit: handleSubmit, initialIsAgreed: true });

    fireEvent.click(screen.getByRole('radio', { name: /노을카드/ }));
    fireEvent.click(screen.getByRole('button', { name: '8,600원 가상 결제하기' }));
    expect(handleSubmit).toHaveBeenLastCalledWith({ paymentMethod: 'card', payLabel: '노을카드' });

    // 카드 고르기는 가상 카드의 추가 항목이라 다른 수단을 고르면 숨긴다.
    fireEvent.click(screen.getByRole('radio', { name: /간편결제/ }));
    expect(screen.queryByRole('radio', { name: /노을카드/ })).not.toBeInTheDocument();
  });

  it('결제 처리 중에는 단계만 보여 주고 결제 버튼·닫기를 막는다', () => {
    const handleClose = vi.fn();
    renderCheckout({ isSubmitting: true, onClose: handleClose, initialIsAgreed: true });

    const dialog = screen.getByRole('dialog', { name: '가상 결제 진행 중' });
    expect(within(dialog).getByText('결제 정보를 확인했어요')).toBeInTheDocument();
    expect(
      within(dialog).getByText('카드사에 승인을 요청하고 있어요').closest('li'),
    ).toHaveAttribute('aria-current', 'step');
    expect(within(dialog).getByText('승인 완료')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /가상 결제하기/ })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: '닫기' })).not.toBeInTheDocument();

    fireEvent.keyDown(dialog, { key: 'Escape' });
    expect(handleClose).not.toHaveBeenCalled();
  });

  it('결제 실패를 받으면 서버 문구와 요청 ID를 보여 주고 다시 결제할 수 있다', () => {
    const handleSubmit = vi.fn();
    renderCheckout({
      onSubmit: handleSubmit,
      initialIsAgreed: true,
      submitError: { message: '판매가 끝난 상품이 있어요.', requestId: 'req_7f3c21' },
    });

    const alert = screen.getByRole('alert');
    expect(alert).toHaveTextContent('판매가 끝난 상품이 있어요.');
    expect(alert).toHaveTextContent('req_7f3c21');

    fireEvent.click(screen.getByRole('button', { name: '8,600원 가상 결제하기' }));
    expect(handleSubmit).toHaveBeenCalledTimes(1);
  });

  it('결제 실패 문구가 없으면 기본 문구를 보여 준다', () => {
    renderCheckout({ submitError: {} });

    expect(screen.getByRole('alert')).toHaveTextContent(
      '가상 결제를 마치지 못했어요. 잠시 후 다시 시도해 주세요.',
    );
  });

  it('닫기 버튼과 Esc는 onClose를 부른다', () => {
    const handleClose = vi.fn();
    renderCheckout({ onClose: handleClose });

    fireEvent.click(screen.getByRole('button', { name: '닫기' }));
    fireEvent.keyDown(screen.getByRole('dialog'), { key: 'Escape' });
    expect(handleClose).toHaveBeenCalledTimes(2);
  });

  it('처리 중에서 결제 실패로 돌아오면 다시 누를 결제 버튼으로 포커스를 옮긴다(NFR-012)', () => {
    const { rerender } = render(
      <CheckoutModal open items={ITEMS} onClose={() => {}} initialIsAgreed isSubmitting />,
    );
    // 처리 중 상자가 포커스를 갖고 있다가 결제 화면으로 바뀌면 그 요소가 사라진다.
    expect(screen.getByRole('dialog', { name: '가상 결제 진행 중' })).toBeInTheDocument();

    rerender(
      <CheckoutModal
        open
        items={ITEMS}
        onClose={() => {}}
        initialIsAgreed
        submitError={{ message: '판매가 끝난 상품이 있어요.' }}
      />,
    );

    expect(screen.getByRole('alert')).toHaveTextContent('판매가 끝난 상품이 있어요.');
    expect(screen.getByRole('button', { name: '8,600원 가상 결제하기' })).toHaveFocus();
  });

  it('open이 false면 그리지 않는다', () => {
    renderCheckout({ open: false });

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });
});

describe('CheckoutModal 간편결제·무통장 입금 상세 — ROC-328', () => {
  const PAY_BUTTON = { name: '8,600원 가상 결제하기' };

  it('간편결제를 고르면 결제 앱 3칸이 펼쳐지고 네이버페이가 기본으로 골라져 안내문과 연결된다', () => {
    renderCheckout();

    expect(screen.queryByRole('group', { name: '결제 앱 고르기' })).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('radio', { name: /간편결제/ }));

    const group = screen.getByRole('group', { name: '결제 앱 고르기' });
    expect(within(group).getAllByRole('radio')).toHaveLength(3);
    expect(within(group).getByRole('radio', { name: /네이버페이/ })).toBeChecked();
    expect(within(group).getByRole('radio', { name: /카카오페이/ })).not.toBeChecked();
    expect(within(group).getByRole('radio', { name: /토스페이/ })).not.toBeChecked();
    expect(group).toHaveAccessibleDescription('가상 간편결제예요. 결제 앱 없이 바로 결제돼요.');
    // 가상 카드의 카드 고르기는 접힌다.
    expect(screen.queryByRole('radio', { name: /새벽카드/ })).not.toBeInTheDocument();
  });

  it('고른 결제 앱 칸에만 장식용 체크 배지가 있고, 앱을 바꾸면 배지가 따라간다', () => {
    renderCheckout({ initialPaymentMethod: 'easyPay' });

    // 배지는 장식(aria-hidden)이라 선택 상태는 라디오가 전달한다. 은행 칸·가상 카드에는 없다.
    const badgeCount = (radio: HTMLElement) =>
      radio.closest('label')?.querySelectorAll(':scope > [aria-hidden="true"]').length;
    const naver = screen.getByRole('radio', { name: /네이버페이/ });
    const kakao = screen.getByRole('radio', { name: /카카오페이/ });
    const toss = screen.getByRole('radio', { name: /토스페이/ });
    expect([naver, kakao, toss].map(badgeCount)).toEqual([1, 0, 0]);

    fireEvent.click(toss);
    expect([naver, kakao, toss].map(badgeCount)).toEqual([0, 0, 1]);

    fireEvent.click(screen.getByRole('radio', { name: /무통장 입금/ }));
    const bankBadges = within(screen.getByRole('group', { name: '은행 고르기' }))
      .getAllByRole('radio')
      .map(badgeCount);
    expect(bankBadges).toEqual([0, 0, 0]);
  });

  it('카드·앱·은행 어느 조합이든 payLabel은 백엔드 상한(50자) 이하다', () => {
    const MAX_PAY_LABEL_LENGTH = 50;
    const handleSubmit = vi.fn();
    renderCheckout({ onSubmit: handleSubmit, initialIsAgreed: true });
    const labels: string[] = [];
    const submitWith = (radioName: RegExp) => {
      fireEvent.click(screen.getByRole('radio', { name: radioName }));
      fireEvent.click(screen.getByRole('button', PAY_BUTTON));
      labels.push(handleSubmit.mock.lastCall?.[0].payLabel);
    };

    for (const card of [/새벽카드/, /노을카드/, /한입카드/]) submitWith(card);
    fireEvent.click(screen.getByRole('radio', { name: /간편결제/ }));
    for (const app of [/네이버페이/, /카카오페이/, /토스페이/]) submitWith(app);
    fireEvent.click(screen.getByRole('radio', { name: /무통장 입금/ }));
    for (const bank of [/새벽은행/, /노을은행/, /한입은행/]) submitWith(bank);

    expect(labels).toHaveLength(9);
    expect(labels.every((label) => [...label].length <= MAX_PAY_LABEL_LENGTH)).toBe(true);
  });

  it('간편결제에서 앱을 바꾸면 주문 요청의 payLabel이 그 앱 이름이 된다', () => {
    const handleSubmit = vi.fn();
    renderCheckout({ onSubmit: handleSubmit, initialIsAgreed: true });

    fireEvent.click(screen.getByRole('radio', { name: /간편결제/ }));
    fireEvent.click(screen.getByRole('button', PAY_BUTTON));
    expect(handleSubmit).toHaveBeenLastCalledWith({
      paymentMethod: 'easyPay',
      payLabel: '네이버페이',
    });

    fireEvent.click(screen.getByRole('radio', { name: /카카오페이/ }));
    fireEvent.click(screen.getByRole('button', PAY_BUTTON));
    expect(handleSubmit).toHaveBeenLastCalledWith({
      paymentMethod: 'easyPay',
      payLabel: '카카오페이',
    });

    fireEvent.click(screen.getByRole('radio', { name: /토스페이/ }));
    fireEvent.click(screen.getByRole('button', PAY_BUTTON));
    expect(handleSubmit).toHaveBeenLastCalledWith({
      paymentMethod: 'easyPay',
      payLabel: '토스페이',
    });
  });

  it('무통장 입금을 고르면 은행 3칸과 가상 계좌 정보·경고가 펼쳐지고 새벽은행이 기본이다', () => {
    renderCheckout();

    fireEvent.click(screen.getByRole('radio', { name: /무통장 입금/ }));

    const group = screen.getByRole('group', { name: '은행 고르기' });
    expect(within(group).getAllByRole('radio')).toHaveLength(3);
    expect(within(group).getByRole('radio', { name: /새벽은행/ })).toBeChecked();
    expect(within(group).getByRole('radio', { name: /노을은행/ })).not.toBeChecked();
    expect(within(group).getByRole('radio', { name: /한입은행/ })).not.toBeChecked();
    expect(within(group).getAllByText('가상 계좌')).toHaveLength(3);

    expect(within(group).getByText('입금 계좌').nextElementSibling).toHaveTextContent(
      '새벽은행 1004-2580-0815',
    );
    expect(within(group).getByText('예금주').nextElementSibling).toHaveTextContent(
      '내일의장(가상)',
    );
    expect(within(group).getByText('입금 확인').nextElementSibling).toHaveTextContent(
      '결제하기를 누르면 바로 입금된 것으로 처리돼요',
    );
    expect(group).toHaveAccessibleDescription(
      '실제 계좌가 아니에요. 돈을 보내지 말고 결제하기만 눌러 주세요.',
    );
  });

  it('무통장 입금에서 은행을 바꾸면 입금 계좌의 은행 이름과 payLabel이 따라 바뀐다', () => {
    const handleSubmit = vi.fn();
    renderCheckout({ onSubmit: handleSubmit, initialIsAgreed: true });

    fireEvent.click(screen.getByRole('radio', { name: /무통장 입금/ }));
    fireEvent.click(screen.getByRole('button', PAY_BUTTON));
    expect(handleSubmit).toHaveBeenLastCalledWith({
      paymentMethod: 'bankTransfer',
      payLabel: '새벽은행 무통장 입금',
    });

    fireEvent.click(screen.getByRole('radio', { name: /노을은행/ }));
    expect(screen.getByText('입금 계좌').nextElementSibling).toHaveTextContent(
      '노을은행 1004-2580-0815',
    );
    fireEvent.click(screen.getByRole('button', PAY_BUTTON));
    expect(handleSubmit).toHaveBeenLastCalledWith({
      paymentMethod: 'bankTransfer',
      payLabel: '노을은행 무통장 입금',
    });

    fireEvent.click(screen.getByRole('radio', { name: /한입은행/ }));
    fireEvent.click(screen.getByRole('button', PAY_BUTTON));
    expect(handleSubmit).toHaveBeenLastCalledWith({
      paymentMethod: 'bankTransfer',
      payLabel: '한입은행 무통장 입금',
    });
  });

  it('다른 결제 수단으로 바꾸면 펼쳐졌던 상세가 접히고, 가상 카드로 돌아오면 카드 이름을 넘긴다', () => {
    const handleSubmit = vi.fn();
    renderCheckout({ onSubmit: handleSubmit, initialIsAgreed: true });

    fireEvent.click(screen.getByRole('radio', { name: /간편결제/ }));
    fireEvent.click(screen.getByRole('radio', { name: /무통장 입금/ }));
    expect(screen.queryByRole('group', { name: '결제 앱 고르기' })).not.toBeInTheDocument();
    expect(screen.getByRole('group', { name: '은행 고르기' })).toBeInTheDocument();

    fireEvent.click(screen.getByRole('radio', { name: /가상 카드/ }));
    expect(screen.queryByRole('group', { name: '은행 고르기' })).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', PAY_BUTTON));
    expect(handleSubmit).toHaveBeenLastCalledWith({ paymentMethod: 'card', payLabel: '새벽카드' });
  });

  it('고른 앱·은행은 다른 수단을 갔다 와도 유지된다(고른 카드와 같다)', () => {
    renderCheckout({ initialPaymentMethod: 'easyPay' });

    fireEvent.click(screen.getByRole('radio', { name: /토스페이/ }));
    fireEvent.click(screen.getByRole('radio', { name: /무통장 입금/ }));
    fireEvent.click(screen.getByRole('radio', { name: /한입은행/ }));
    fireEvent.click(screen.getByRole('radio', { name: /간편결제/ }));
    expect(screen.getByRole('radio', { name: /토스페이/ })).toBeChecked();
    fireEvent.click(screen.getByRole('radio', { name: /무통장 입금/ }));
    expect(screen.getByRole('radio', { name: /한입은행/ })).toBeChecked();
  });

  it('처음 결제 수단을 간편결제·무통장 입금으로 정해 열 수 있다(화면 상태 미리보기)', () => {
    const { unmount } = renderCheckout({ initialPaymentMethod: 'easyPay' });
    expect(screen.getByRole('radio', { name: /간편결제/ })).toBeChecked();
    expect(screen.getByRole('group', { name: '결제 앱 고르기' })).toBeInTheDocument();
    unmount();

    renderCheckout({ initialPaymentMethod: 'bankTransfer' });
    expect(screen.getByRole('radio', { name: /무통장 입금/ })).toBeChecked();
    expect(screen.getByRole('group', { name: '은행 고르기' })).toBeInTheDocument();
  });
});
