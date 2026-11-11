import { render, screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { MOCK_VIRTUAL_ORDERS } from './myOrderMocks';
import { OrderCard } from './OrderCard';
import { DELIVERY_STAGE_AFTER_MS } from './deliveryStatus';

const ORDER = MOCK_VIRTUAL_ORDERS[0];
const CREATED_MS = Date.parse(ORDER.createdAt);

function renderCard(stage: 'ordered' | 'shipping' | 'arrived') {
  return render(
    <OrderCard
      order={ORDER}
      stage={stage}
      fixedNow={CREATED_MS + (stage === 'shipping' ? DELIVERY_STAGE_AFTER_MS.shipping : 0)}
    />,
  );
}

/** 문서 순서에서 a가 b보다 앞인지. */
function isBefore(a: Element, b: Element) {
  return Boolean(a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING);
}

describe('OrderCard 데스크톱 카드 안 2단 배치(ROC-293 사용자 결정, Figma 프레임 없음)', () => {
  it('배송 진행이 있는 카드는 xl(1280px) 이상에서 왼쪽 장면 480px, 오른쪽 나머지 폭의 격자다', () => {
    renderCard('ordered');

    const card = screen.getByRole('article');
    // 480px = 30rem. 오른쪽 단은 minmax(0,1fr)이라 긴 품목 줄이 넘치지 않는다.
    expect(card).toHaveClass('xl:grid', 'xl:grid-cols-[30rem_minmax(0,1fr)]');
    // 머리 줄은 두 단을 가로지른다(카드 폭 전체).
    expect(card.querySelector('h3')?.parentElement).toHaveClass('xl:col-span-full');
  });

  it('장면은 왼쪽 단, 제목·설명·진행 막대·품목 줄·결제 금액 줄은 오른쪽 단에 위에서부터 쌓는다', () => {
    renderCard('ordered');

    const card = screen.getByRole('article');
    const sceneSlot = screen.getByTestId('delivery-scene').parentElement;
    expect(sceneSlot).toHaveClass('xl:col-start-1', 'xl:self-start');
    const right = [
      screen.getByTestId('delivery-copy'),
      screen.getByRole('list', { name: '배송 진행' }),
      within(card)
        .getByText(/× 2 · 3,000원/)
        .closest('ul'),
      within(card).getByText('결제 금액 (가상) · 실제 지출 0원').parentElement,
    ];
    right.forEach((element) => expect(element).toHaveClass('xl:col-start-2'));
    // 오른쪽 단 행 번호가 위에서 아래로 늘어난다.
    const rows = right.map((element) =>
      [...(element?.classList ?? [])].find((name) => /^xl:row-start-\d$/.test(name)),
    );
    expect(rows).toEqual(['xl:row-start-2', 'xl:row-start-3', 'xl:row-start-4', 'xl:row-start-5']);
  });

  it('문서 순서는 모바일 읽기 순서(장면 → 제목·설명 → 막대 → 품목 → 금액)와 같다', () => {
    renderCard('shipping');

    const card = screen.getByRole('article');
    const order = [
      screen.getByTestId('delivery-scene'),
      screen.getByTestId('delivery-copy'),
      screen.getByRole('list', { name: '배송 진행' }),
      within(card).getByText(/× 2 · 3,000원/),
      within(card).getByText('결제 금액 (가상) · 실제 지출 0원'),
    ];
    order.slice(1).forEach((element, index) => expect(isBefore(order[index], element)).toBe(true));
  });

  it('접근성 구조는 그대로다(장면 aria-hidden, 진행 막대 aria-current="step")', () => {
    renderCard('shipping');

    expect(screen.getByTestId('delivery-scene')).toHaveAttribute('aria-hidden', 'true');
    expect(
      within(screen.getByRole('list', { name: '배송 진행' })).getAllByRole('listitem')[3],
    ).toHaveAttribute('aria-current', 'step');
  });

  it('배송 진행을 숨기는 카드(처음부터 도착)는 격자를 쓰지 않고 한 단으로 주문 내역만 보인다', () => {
    renderCard('arrived');

    const card = screen.getByRole('article');
    expect(card.className).not.toMatch(/xl:grid/);
    expect(screen.queryByTestId('delivery-progress')).not.toBeInTheDocument();
    expect(
      within(card)
        .getByText(/× 2 · 3,000원/)
        .closest('ul')?.className,
    ).not.toMatch(/xl:col-/);
  });

  it('xl 미만은 위아래로 쌓고 진행 블록 최대 폭 560(max-w-140) 가운데 정렬을 유지한다', () => {
    renderCard('ordered');

    const block = screen.getByTestId('delivery-progress');
    expect(block).toHaveClass('mx-auto', 'w-full', 'max-w-140');
    // xl부터는 블록 상자 없이 자식(장면·문구·막대)이 카드 격자에 바로 놓인다.
    expect(block).toHaveClass('xl:contents');
    expect(screen.getByRole('article')).toHaveClass('flex', 'flex-col');
  });

  it('긴 품목 줄은 오른쪽 단 안에서 줄바꿈한다(넘치지 않게 min-w-0, break-words)', () => {
    render(
      <OrderCard
        order={{
          ...ORDER,
          items: [{ ...ORDER.items[0], productName: 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.repeat(6) }],
        }}
        stage="ordered"
        fixedNow={CREATED_MS}
      />,
    );

    const list = screen.getByRole('article').querySelector('ul');
    expect(list).toHaveClass('min-w-0', 'break-words');
  });
});
