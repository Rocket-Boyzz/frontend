import { fireEvent, screen, within } from '@testing-library/react';
import type { ComponentProps } from 'react';
import { MemoryRouter } from 'react-router';
import { act } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { ProductDetail } from '../../components/shop/productTypes';
import { renderInRouter } from '../../test/renderInRouter';
import { ProductDetailPage, VIRTUAL_DELIVERY_TEXT } from './ProductDetailPage';

const PRODUCT: ProductDetail = {
  id: 'p-squid',
  name: '버터풍미 오징어채',
  price: 4900,
  unitLabel: '200g · 1봉',
  imageUrl: '',
  categoryId: 3,
  description: '버터 향을 입힌 오징어채예요.\n맥주 안주로 좋아요.',
};

function renderDetail(props: Partial<Parameters<typeof ProductDetailPage>[0]> = {}) {
  return renderInRouter(
    <ProductDetailPage
      product={PRODUCT}
      categoryName="스낵/과자"
      categoryPath={['식품', '스낵/과자', '스낵']}
      {...props}
    />,
  );
}

/** rerender로 props를 바꿀 때 쓴다. renderInRouter와 같은 라우터 안에 그려 화면 상태가 이어진다. */
function inRouter(props: ComponentProps<typeof ProductDetailPage>) {
  return (
    <MemoryRouter>
      <ProductDetailPage {...props} />
    </MemoryRouter>
  );
}

afterEach(() => {
  vi.useRealTimers();
});

/** 담은 뒤 알림 영역(role="status"). 화면에는 다른 status(불러오는 중 등)도 있을 수 있어 문구로 찾는다. */
function addedToast(): HTMLElement {
  const status = screen.getByText('장바구니에 담았어요').closest<HTMLElement>('[role="status"]');
  if (!status) throw new Error('알림 영역을 찾지 못했다');
  return status;
}

describe('ProductDetailPage(SCR-007)', () => {
  it('상품명·가격·분류 경로·배송 안내를 보여 주고 경로는 들어온 목록으로 돌아간다', () => {
    renderDetail({ listPath: '/shop?category=2' });

    expect(screen.getByRole('heading', { level: 1, name: PRODUCT.name })).toBeInTheDocument();
    expect(screen.getAllByText('4,900원').length).toBeGreaterThan(0);
    expect(screen.getAllByText('식품 > 스낵/과자 > 스낵').length).toBeGreaterThan(0);
    expect(screen.getAllByText(VIRTUAL_DELIVERY_TEXT).length).toBeGreaterThan(0);

    const breadcrumb = screen.getByRole('navigation', { name: '경로' });
    expect(within(breadcrumb).getByRole('link', { name: '장보기' })).toHaveAttribute(
      'href',
      '/shop?category=2',
    );
    expect(within(breadcrumb).getByText('스낵/과자')).toBeInTheDocument();
    // 데스크톱 오른쪽 링크와 모바일 상단 바의 뒤로(aria-label)가 같은 이름으로 두 개다. 앞 화살표는 Icon(장식)이다.
    const backLinks = screen.getAllByRole('link', { name: '이전 목록으로' });
    expect(backLinks).toHaveLength(2);
    for (const link of backLinks) expect(link).toHaveAttribute('href', '/shop?category=2');
  });

  it('ROC-241: 분류 이름이 없으면(조회 전·실패·찾지 못함) 분류 줄을 숨기고 나머지 정보는 그대로 보인다', () => {
    renderDetail({ categoryName: undefined, categoryPath: undefined });

    expect(screen.getByRole('heading', { level: 1, name: PRODUCT.name })).toBeInTheDocument();
    expect(screen.queryByText('분류')).not.toBeInTheDocument();
    expect(screen.getAllByText('배송').length).toBeGreaterThan(0);
    expect(screen.getAllByText(VIRTUAL_DELIVERY_TEXT).length).toBeGreaterThan(0);
    // 경로는 '장보기 › 상품명'만 남는다.
    const breadcrumb = screen.getByRole('navigation', { name: '경로' });
    expect(breadcrumb.querySelectorAll('[data-icon="next"]')).toHaveLength(1);
  });

  it('ROC-241: 숨기는 것은 분류 줄뿐이다. 용량·구성이 빈 문자열이어도 그 줄은 그대로 둔다', () => {
    renderDetail({ product: { ...PRODUCT, unitLabel: '' } });

    expect(screen.getAllByText('용량·구성').length).toBeGreaterThan(0);
    expect(screen.getAllByText('분류').length).toBeGreaterThan(0);
    expect(screen.getAllByText('배송').length).toBeGreaterThan(0);
  });

  it('수량을 바꾸면 합계가 바뀌고, 담기·바로 구매는 상품 id와 수량을 넘긴다', () => {
    const handleAddToCart = vi.fn();
    const handleBuyNow = vi.fn();
    renderDetail({ onAddToCart: handleAddToCart, onBuyNow: handleBuyNow });

    // 데스크톱 정보 영역과 모바일 하단 바가 같은 수량을 쓴다.
    fireEvent.click(screen.getAllByRole('button', { name: '수량 늘리기' })[0]);
    expect(screen.getByText('9,800원')).toBeInTheDocument();
    for (const group of screen.getAllByRole('group', { name: '수량' })) {
      expect(group).toHaveTextContent('2');
    }

    fireEvent.click(screen.getByRole('button', { name: '장바구니 담기' }));
    fireEvent.click(screen.getByRole('button', { name: '담기' }));
    expect(handleAddToCart.mock.calls).toEqual([
      [{ productId: 'p-squid', quantity: 2 }],
      [{ productId: 'p-squid', quantity: 2 }],
    ]);

    fireEvent.click(screen.getByRole('button', { name: '바로 가상 구매' }));
    fireEvent.click(screen.getByRole('button', { name: '바로 구매' }));
    expect(handleBuyNow).toHaveBeenCalledTimes(2);
    expect(handleBuyNow).toHaveBeenLastCalledWith({ productId: 'p-squid', quantity: 2 });
  });

  it('ROC-258: 담기를 누르면 "장바구니에 담았어요" 알림을 보이고 4초 뒤 닫는다. 담는 일은 콜백에 맡긴다', () => {
    vi.useFakeTimers();
    const handleAddToCart = vi.fn();
    renderDetail({ onAddToCart: handleAddToCart });
    expect(screen.queryByText('장바구니에 담았어요')).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: '담기' }));

    expect(handleAddToCart).toHaveBeenCalledTimes(1);
    expect(addedToast()).toHaveTextContent('장바구니에 담았어요');
    act(() => {
      vi.advanceTimersByTime(3999);
    });
    expect(addedToast()).toHaveTextContent('장바구니에 담았어요');
    act(() => {
      vi.advanceTimersByTime(1);
    });
    expect(screen.queryByText('장바구니에 담았어요')).not.toBeInTheDocument();
  });

  it('ROC-258: 알림이 떠 있는 동안 다시 담으면 표시 시간을 처음부터 다시 센다', () => {
    vi.useFakeTimers();
    renderDetail({ onAddToCart: vi.fn() });

    fireEvent.click(screen.getByRole('button', { name: '담기' }));
    act(() => {
      vi.advanceTimersByTime(3000);
    });
    fireEvent.click(screen.getByRole('button', { name: '담기' }));
    act(() => {
      vi.advanceTimersByTime(3000);
    });
    // 첫 담기만 기준이면 이미 닫혔을 시점이다.
    expect(addedToast()).toHaveTextContent('장바구니에 담았어요');
    act(() => {
      vi.advanceTimersByTime(1000);
    });
    expect(screen.queryByText('장바구니에 담았어요')).not.toBeInTheDocument();
  });

  it('ROC-258: 알림은 모바일에서 하단 행동 바(73px) 위에 뜨고, 데스크톱은 기본 위치(아래 48px)다', () => {
    renderDetail({ onAddToCart: vi.fn() });
    fireEvent.click(screen.getByRole('button', { name: '담기' }));

    const status = addedToast();
    // 행동 바: 위 테두리 1 + 위아래 12 + 버튼 48 = 73px(18.25). 그 위로 16px 띄운다(22.25 = 89px).
    expect(status).toHaveClass('bottom-22.25', 'xl:bottom-12');
    expect(status).not.toHaveClass('bottom-12');
  });

  it('ROC-33: 바로 구매를 누르면 그 상품·수량으로 가상 주문·결제 모달이 열리고, 결제하기는 콜백으로 넘긴다', () => {
    const handleSubmitBuyNow = vi.fn();
    renderDetail({ onSubmitBuyNow: handleSubmitBuyNow });

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    fireEvent.click(screen.getAllByRole('button', { name: '수량 늘리기' })[0]);
    fireEvent.click(screen.getByRole('button', { name: '바로 구매' }));

    const dialog = screen.getByRole('dialog', { name: '가상 주문·결제' });
    expect(within(dialog).getByText('주문 상품 1종 · 2개')).toBeInTheDocument();
    expect(within(dialog).getByText('버터풍미 오징어채 × 2')).toBeInTheDocument();

    fireEvent.click(within(dialog).getByRole('checkbox', { name: /가상 결제임을 확인했습니다/ }));
    fireEvent.click(within(dialog).getByRole('button', { name: '9,800원 가상 결제하기' }));
    expect(handleSubmitBuyNow).toHaveBeenCalledWith(
      { productId: 'p-squid', quantity: 2 },
      { paymentMethod: 'card', payLabel: '새벽카드' },
    );

    // 닫으면 상세 화면으로 돌아간다.
    fireEvent.click(within(dialog).getByRole('button', { name: '닫기' }));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('ROC-34: 결제 요청 중(isSubmittingBuyNow)이면 결제 모달이 처리 중 단계로 바뀐다', () => {
    const { rerender } = renderDetail();
    fireEvent.click(screen.getByRole('button', { name: '바로 구매' }));

    rerender(inRouter({ product: PRODUCT, isSubmittingBuyNow: true }));

    expect(screen.getByRole('dialog', { name: '가상 결제 진행 중' })).toBeInTheDocument();
  });

  it('ROC-34: 결제 실패(buyNowError)는 결제 모달 안에 서버 문구와 요청 ID를 보이고 다시 누를 수 있다', () => {
    const handleSubmitBuyNow = vi.fn();
    renderDetail({
      onSubmitBuyNow: handleSubmitBuyNow,
      buyNowError: { message: '진열 중이 아닌 상품입니다.', requestId: 'req_1' },
    });
    fireEvent.click(screen.getByRole('button', { name: '바로 구매' }));

    const dialog = screen.getByRole('dialog', { name: '가상 주문·결제' });
    expect(within(dialog).getByText('진열 중이 아닌 상품입니다.')).toBeInTheDocument();
    expect(within(dialog).getByText(/req_1/)).toBeInTheDocument();
    fireEvent.click(within(dialog).getByRole('checkbox', { name: /가상 결제임을 확인했습니다/ }));
    fireEvent.click(within(dialog).getByRole('button', { name: '4,900원 가상 결제하기' }));
    expect(handleSubmitBuyNow).toHaveBeenCalledTimes(1);
  });

  it('ROC-34: 완료 주문(completedOrder)이 오면 결제 모달 대신 완료 모달을 보이고, 쇼핑 계속하기는 상세로 돌아간다', () => {
    const handleCloseOrderComplete = vi.fn();
    const { rerender } = renderDetail();
    fireEvent.click(screen.getByRole('button', { name: '바로 구매' }));

    rerender(
      inRouter({
        product: PRODUCT,
        completedOrder: { orderNo: 'VO-1', payLabel: '새벽카드', totalAmount: 4900 },
        onCloseOrderComplete: handleCloseOrderComplete,
      }),
    );

    expect(screen.queryByRole('dialog', { name: '가상 주문·결제' })).not.toBeInTheDocument();
    const dialog = screen.getByRole('dialog', { name: '가상 주문이 완료됐어요' });
    expect(within(dialog).getByText('VO-1')).toBeInTheDocument();
    // 가격 평가는 마이페이지 주문 카드 하단에서만 받으므로 모달에 영역을 두지 않는다(ROC-315).
    expect(within(dialog).queryByText(/가격 평가/)).not.toBeInTheDocument();

    fireEvent.click(within(dialog).getByRole('button', { name: '쇼핑 계속하기' }));
    expect(handleCloseOrderComplete).toHaveBeenCalledTimes(1);

    // 부르는 쪽이 완료 주문을 비우면 모달이 모두 닫히고 결제 모달도 다시 열리지 않는다.
    rerender(inRouter({ product: PRODUCT }));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 1, name: PRODUCT.name })).toBeInTheDocument();
  });

  it('담기·구매를 할 수 없는 사용자(운영자)에게는 수량·담기·구매 영역을 숨긴다', () => {
    renderDetail({ canPurchase: false });

    expect(screen.queryByRole('group', { name: '수량' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: '장바구니 담기' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: '바로 구매' })).not.toBeInTheDocument();
    expect(screen.queryByText('합계 (가상)')).not.toBeInTheDocument();
    // 모바일 상단 바의 장바구니도 같은 기준으로 숨긴다.
    expect(screen.queryByRole('button', { name: '장바구니' })).not.toBeInTheDocument();
    // 담기 알림 영역도 두지 않는다(ROC-258).
    expect(screen.queryByText('장바구니에 담았어요')).not.toBeInTheDocument();
    expect(screen.queryByRole('status')).not.toBeInTheDocument();
  });

  it('담기·구매를 할 수 있으면 모바일 상단 바의 장바구니 버튼이 콜백을 부른다', () => {
    const handleOpenCart = vi.fn();
    renderDetail({ onOpenCart: handleOpenCart });

    fireEvent.click(screen.getByRole('button', { name: '장바구니' }));
    expect(handleOpenCart).toHaveBeenCalledTimes(1);
  });

  it('상품 설명·상품 정보 탭을 바꾼다(구매 반응 탭은 없다)', () => {
    renderDetail();

    const tabs = screen.getAllByRole('tab');
    expect(tabs.map((tab) => tab.textContent)).toEqual(['상품 설명', '상품 정보']);
    expect(screen.getByRole('tabpanel', { name: '상품 설명' })).toHaveTextContent(
      '버터 향을 입힌 오징어채예요.',
    );

    fireEvent.click(screen.getByRole('tab', { name: '상품 정보' }));
    expect(screen.getByRole('tab', { name: '상품 정보' })).toHaveAttribute('aria-selected', 'true');
    expect(screen.getByRole('tabpanel', { name: '상품 정보' })).toHaveTextContent('용량·구성');
  });

  // TC 시나리오 없음: ROC-329 — 상품 설명 패널은 3:4 대표 이미지 → 상품명(큰 제목) → 설명 순서로, 가운데 정렬이다.
  it('ROC-329: 상품 설명 패널은 3:4 이미지, 상품명, 설명 순서로 가운데 정렬해 보여 준다', () => {
    renderDetail({ product: { ...PRODUCT, imageUrl: 'https://img.example/squid.png' } });

    const panel = screen.getByRole('tabpanel', { name: '상품 설명' });
    expect(panel).toHaveClass('items-center', 'text-center');

    const image = within(panel).getByRole('presentation');
    expect(image).toHaveAttribute('src', 'https://img.example/squid.png');
    expect(image.parentElement).toHaveClass('aspect-3/4', 'xl:max-w-180');

    // 상품명은 h1이 이미 있어 패널 안에서는 h3다. 이미지 → 상품명 → 설명 순서.
    const title = within(panel).getByRole('heading', { level: 3, name: PRODUCT.name });
    const description = within(panel).getByText(/버터 향을 입힌 오징어채예요./);
    expect(description).toHaveClass('whitespace-pre-line');
    expect(image.compareDocumentPosition(title) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(
      title.compareDocumentPosition(description) & Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
  });

  it('ROC-329: 이미지 주소가 없으면 설명 패널의 이미지 자리는 바탕만 남고, 안내 문구는 없다', () => {
    renderDetail();

    const panel = screen.getByRole('tabpanel', { name: '상품 설명' });
    expect(within(panel).queryByRole('presentation')).not.toBeInTheDocument();
    expect(within(panel).queryByRole('img')).not.toBeInTheDocument();
    expect(screen.queryByText(/기업이 검토·확정한 내용/)).not.toBeInTheDocument();
    expect(
      within(panel).getByRole('heading', { level: 3, name: PRODUCT.name }),
    ).toBeInTheDocument();
  });

  // TC 시나리오 없음: ROC-273 — 탭이 보이지 않는 모바일에서는 tabpanel 역할을 빼고, 탭은 Home·End로도 옮긴다(WAI-ARIA tabs)
  it('ROC-273: 탭 목록이 보이는 데스크톱 너비에서만 설명·정보 칸이 tabpanel이고, 모바일에서는 역할 없는 본문이다', () => {
    const originalMatchMedia = window.matchMedia;
    window.matchMedia = vi.fn().mockImplementation((query: string) => ({
      matches: false,
      media: query,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
    }));
    try {
      renderDetail();
      expect(screen.queryByRole('tabpanel')).not.toBeInTheDocument();
      // 모바일에서도 설명 본문은 그대로 보인다.
      expect(screen.getByText(/버터 향을 입힌 오징어채예요\./)).toBeInTheDocument();
    } finally {
      window.matchMedia = originalMatchMedia;
    }
  });

  it('ROC-273: 탭에서 Home은 첫 탭, End는 마지막 탭으로 옮기고 포커스도 따라간다', () => {
    renderDetail();

    const description = screen.getByRole('tab', { name: '상품 설명' });
    const info = screen.getByRole('tab', { name: '상품 정보' });
    description.focus();
    fireEvent.keyDown(description, { key: 'End' });
    expect(info).toHaveAttribute('aria-selected', 'true');
    expect(info).toHaveFocus();

    fireEvent.keyDown(info, { key: 'Home' });
    expect(description).toHaveAttribute('aria-selected', 'true');
    expect(description).toHaveFocus();
  });

  it('볼 수 없는 상품이면 판매 종료 안내와 장보기 링크를 보여 준다', () => {
    renderInRouter(<ProductDetailPage isUnavailable />);

    expect(
      screen.getByRole('heading', { level: 1, name: '판매가 끝난 상품이에요' }),
    ).toBeInTheDocument();
    expect(screen.getByRole('link', { name: '장보기로 가기' })).toHaveAttribute('href', '/shop');
  });

  it('불러오는 중·조회 오류 상태를 보여 준다', () => {
    const handleRetry = vi.fn();
    const { unmount } = renderInRouter(<ProductDetailPage isLoading />);
    expect(screen.getByRole('status')).toHaveTextContent('상품 정보를 불러오는 중');
    unmount();

    renderInRouter(
      <ProductDetailPage error={{ message: '서버 오류예요.' }} onRetry={handleRetry} />,
    );
    expect(screen.getByRole('alert')).toHaveTextContent('서버 오류예요.');
    fireEvent.click(screen.getByRole('button', { name: '다시 시도' }));
    expect(handleRetry).toHaveBeenCalledTimes(1);
  });
});

describe('ProductDetailPage 모바일 상단 바 스크롤 고정 (ROC-340, Figma 102:1150)', () => {
  // TC 시나리오 없음: ROC-340 — 모바일 상품 상세에서 스크롤해도 뒤로가기·장바구니 상단 바가 위에 고정된다
  // jsdom은 스크롤·배치를 계산하지 않아 sticky 클래스와 부모 구조로 확인한다. 실제 고정 동작은 브라우저(390·1440)에서 확인한다.
  function ownMobileBar(container: HTMLElement): HTMLElement {
    const bar = container.querySelector<HTMLElement>('[data-own-mobile-chrome]');
    if (!bar) throw new Error('모바일 상단 바를 찾지 못했다');
    return bar;
  }

  it('ROC-340: 상단 바는 소비자 헤더 고정 줄과 같이 위에 붙고 본문 패널보다 위에 놓이며, 모바일에서만 보인다', () => {
    const { container } = renderDetail();
    const bar = ownMobileBar(container);

    expect(bar).toHaveClass('sticky', 'top-0', 'z-30', 'bg-surface', 'xl:hidden');
    expect(within(bar).getByRole('link', { name: '이전 목록으로' })).toBeInTheDocument();
  });

  it('ROC-340: Figma(102:1150)에 없는 테두리를 넣지 않는다', () => {
    const { container } = renderDetail();

    expect(ownMobileBar(container)).not.toHaveClass('border-b');
  });

  it('ROC-340: 상단 바는 본문과 같은 부모 안에 있어 레이아웃 전체 높이에서 붙는다(감싸는 요소 없음)', () => {
    const { container } = renderDetail();
    const bar = ownMobileBar(container);
    const heading = screen.getByRole('heading', { level: 1, name: PRODUCT.name });

    expect(bar.contains(heading)).toBe(false);
    expect(bar.parentElement?.contains(heading)).toBe(true);
  });
});
