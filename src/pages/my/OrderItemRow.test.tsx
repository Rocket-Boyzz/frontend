import { fireEvent, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router';
import { describe, expect, it, vi } from 'vitest';
import type { VirtualOrderItem } from '../../api/virtualOrders';
import { productDetailPath } from '../../components/shop/productPaths';
import { OrderItemRow } from './OrderItemRow';

/*
 * 주문 카드 배송 완료 모습의 상품 한 줄(ROC-296, 공통 ADR-071 결정 5~7·9, Figma Order Item Row 751:165).
 * 줄 전체가 하나의 링크(진열 중) 또는 버튼(내려간 상품)이다. 화살표는 꾸밈이라 화살표만 누르는 구조가 아니다.
 */
const LISTED: VirtualOrderItem = {
  productId: '0b7c6f4e-1d2a-4c3b-9e8f-7a6b5c4d3e01',
  productName: '콜라향 제로 탄산수',
  presentedPrice: 1500,
  quantity: 2,
  imageUrl: 'https://cdn.example.com/products/cola.jpg',
  productStatus: 'listed',
  productType: 'existing',
  priceRating: null,
};
const HIDDEN: VirtualOrderItem = { ...LISTED, productStatus: 'hidden' };

function renderRow(item: VirtualOrderItem, onUnavailable = vi.fn()) {
  const view = render(
    <MemoryRouter initialEntries={['/my']}>
      <Routes>
        <Route
          path="/my"
          element={
            <ul>
              <OrderItemRow item={item} onUnavailable={onUnavailable} />
            </ul>
          }
        />
        <Route path="/shop/products/:productId" element={<p>상품 상세 화면</p>} />
      </Routes>
    </MemoryRouter>,
  );
  return { ...view, onUnavailable };
}

describe('OrderItemRow(ROC-296)', () => {
  it('이름·개당 가격 × 수량·소계를 한 줄에 보이고 이미지는 장식으로 둔다', () => {
    const { container } = renderRow(LISTED);

    const row = screen.getByRole('listitem');
    expect(row).toHaveTextContent('콜라향 제로 탄산수');
    expect(row).toHaveTextContent('1,500원 × 2개');
    // 소계 = 개당 가격 × 수량. 시안 3,000원.
    expect(within(row).getByText('3,000원')).toBeInTheDocument();
    const image = container.querySelector('img');
    expect(image).toHaveAttribute('src', LISTED.imageUrl);
    expect(image).toHaveAttribute('alt', '');
  });

  it('진열 중인 상품은 줄 전체가 하나의 링크이고 상품 상세(ROUTES.shopProduct)로 간다', () => {
    renderRow(LISTED);

    const link = screen.getByRole('link');
    expect(link).toHaveAttribute('href', productDetailPath(LISTED.productId));
    // 이름·가격·소계가 모두 링크 안에 있다(화살표만 누르는 구조가 아니다).
    expect(link).toHaveTextContent('콜라향 제로 탄산수');
    expect(link).toHaveTextContent('1,500원 × 2개');
    expect(link).toHaveTextContent('3,000원');
    expect(screen.getAllByRole('link')).toHaveLength(1);
  });

  it('화살표는 꾸밈이라 화면 읽기 프로그램에 읽히지 않고 따로 누를 수 없다', () => {
    renderRow(LISTED);

    const link = screen.getByRole('link');
    const arrow = link.querySelector('[aria-hidden="true"]');
    expect(arrow).toBeInTheDocument();
    expect(within(link).queryByRole('img')).not.toBeInTheDocument();
    expect(screen.queryByRole('button')).not.toBeInTheDocument();
  });

  it('줄 어디를 눌러도(이름·가격·화살표 자리) 상세로 이동한다', async () => {
    const user = userEvent.setup();
    renderRow(LISTED);

    await user.click(screen.getByText('1,500원 × 2개'));

    expect(screen.getByText('상품 상세 화면')).toBeInTheDocument();
  });

  it('키보드로 줄에 초점을 두고 Enter를 누르면 상세로 이동한다', async () => {
    const user = userEvent.setup();
    renderRow(LISTED);

    await user.tab();
    expect(screen.getByRole('link')).toHaveFocus();
    await user.keyboard('{Enter}');

    expect(screen.getByText('상품 상세 화면')).toBeInTheDocument();
  });

  it('내려간 상품은 이동하지 않고 줄 전체가 버튼이다. 누르면 안내를 부른다', async () => {
    const user = userEvent.setup();
    const { onUnavailable } = renderRow(HIDDEN);

    expect(screen.queryByRole('link')).not.toBeInTheDocument();
    const button = screen.getByRole('button');
    expect(button).toHaveTextContent('콜라향 제로 탄산수');
    expect(button).toHaveTextContent('3,000원');

    await user.click(screen.getByText('1,500원 × 2개'));
    expect(onUnavailable).toHaveBeenCalledTimes(1);
    expect(screen.queryByText('상품 상세 화면')).not.toBeInTheDocument();
  });

  it('내려간 상품도 키보드(Tab·Enter, Space)로 안내를 부른다', async () => {
    const user = userEvent.setup();
    const { onUnavailable } = renderRow(HIDDEN);

    await user.tab();
    expect(screen.getByRole('button')).toHaveFocus();
    await user.keyboard('{Enter}');
    await user.keyboard(' ');

    expect(onUnavailable).toHaveBeenCalledTimes(2);
  });

  it('내려간 상품도 이미지와 이름은 그대로 보인다', () => {
    const { container } = renderRow(HIDDEN);

    expect(container.querySelector('img')).toHaveAttribute('src', HIDDEN.imageUrl);
    expect(screen.getByText('콜라향 제로 탄산수')).toBeVisible();
  });

  it.each([
    ['imageUrl이 null', { ...LISTED, imageUrl: null }],
    ['imageUrl이 빈 문자열', { ...LISTED, imageUrl: '' }],
  ])('%s이면 대체 이미지(바탕만)를 그리고 이름은 보이며 이동할 수 있다', (_, item) => {
    const { container } = renderRow(item);

    expect(container.querySelector('img')).not.toBeInTheDocument();
    expect(screen.getByText('콜라향 제로 탄산수')).toBeInTheDocument();
    expect(screen.getByRole('link')).toHaveAttribute('href', productDetailPath(item.productId));
  });

  it('이미지를 불러오지 못하면 대체 이미지로 바뀌고 이름·이동은 그대로다', () => {
    const { container } = renderRow(LISTED);

    fireEvent.error(container.querySelector('img') as HTMLImageElement);

    expect(container.querySelector('img')).not.toBeInTheDocument();
    expect(screen.getByText('콜라향 제로 탄산수')).toBeInTheDocument();
    expect(screen.getByRole('link')).toHaveAttribute('href', productDetailPath(LISTED.productId));
  });

  it('긴 상품 이름은 줄바꿈해서 줄이 넘치지 않는다(min-w-0, break-words)', () => {
    renderRow({ ...LISTED, productName: '가'.repeat(80) });

    const name = screen.getByText('가'.repeat(80));
    expect(name.parentElement).toHaveClass('min-w-0');
    expect(name).toHaveClass('break-words');
  });
});

describe('OrderItemRow 마크업(ROC-296 리뷰 반영)', () => {
  it.each([
    ['진열 중(링크)', LISTED, 'a'],
    ['내려간 상품(버튼)', HIDDEN, 'button'],
  ])('%s 줄 안에는 phrasing content만 있다(div·p 없음)', (_, item, tag) => {
    renderRow(item);

    const control = screen.getByRole(tag === 'a' ? 'link' : 'button');
    expect(control.querySelector('div, p, ul, li')).toBeNull();
  });

  it('소계 칸은 시안(Figma 751:165) 폭 72px(w-18) 오른쪽 정렬이고, 큰 금액은 넘치지 않고 늘어난다(min-w-18)', () => {
    renderRow({ ...LISTED, presentedPrice: 1_234_567, quantity: 99 });

    const price = screen.getByText('122,222,133원');
    expect(price).toHaveClass('min-w-18', 'text-right', 'whitespace-nowrap', 'shrink-0');
  });
});
