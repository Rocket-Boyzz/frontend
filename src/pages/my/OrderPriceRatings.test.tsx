import { act, fireEvent, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { VirtualOrder, VirtualOrderItem } from '../../api/virtualOrders';
import { MOCK_VIRTUAL_ORDERS } from './myOrderMocks';
import { OrderCard } from './OrderCard';
import {
  OrderPriceRatings,
  PRICE_RATING_CONFIRM_HOLD_MS,
  PRICE_RATING_SAVE_ERROR_MESSAGE,
  type SubmitPriceRating,
} from './OrderPriceRatings';

// TC 시나리오 없음: ROC-315 — 카드 하단 가격 평가의 대상 품목·위치·가로 나열·제출 중·확인 뒤 사라짐·실패 후 재시도·포커스. API까지 거치는 화면 흐름은 MyPagePriceRating.test.tsx가 확인한다.
// 원래 src/features/price-rating.feature(frontend 초안, TC ID 없음)의 시나리오였으나 bdd-test 규칙에 따라 일반 테스트로 옮겼다.
function item(name: string, overrides: Partial<VirtualOrderItem> = {}): VirtualOrderItem {
  return {
    productId: `id-${name}`,
    productName: name,
    presentedPrice: 3000,
    quantity: 1,
    imageUrl: null,
    productStatus: 'listed',
    productType: 'upcoming',
    priceRating: null,
    ...overrides,
  };
}

function orderOf(items: VirtualOrderItem[]): VirtualOrder {
  return { ...MOCK_VIRTUAL_ORDERS[0], id: 'order-1', items };
}

function ratings(order: VirtualOrder, onSubmit: SubmitPriceRating) {
  return (
    <article>
      <h3 tabIndex={-1}>주문번호 {order.orderNo}</h3>
      <OrderPriceRatings order={order} onSubmit={onSubmit} />
    </article>
  );
}

function renderRatings(order: VirtualOrder, onSubmit: SubmitPriceRating = () => Promise.resolve()) {
  return render(ratings(order, onSubmit));
}

function row(name: string) {
  return screen.getByRole('group', { name });
}

function choose(name: string, label: string) {
  fireEvent.click(within(row(name)).getByRole('button', { name: `${label}, ${name}` }));
}

/** 이행·거절을 테스트가 정하는 제출 함수. */
function deferredSubmit() {
  let resolve: () => void = () => {};
  let reject: (error: unknown) => void = () => {};
  const onSubmit = vi.fn<SubmitPriceRating>(
    () =>
      new Promise<void>((res, rej) => {
        resolve = res;
        reject = rej;
      }),
  );
  return { onSubmit, resolve: () => resolve(), reject: (error: unknown) => reject(error) };
}

describe('OrderPriceRatings 대상 품목', () => {
  it('아직 답하지 않은 테스트 상품만 묻고, 진열에서 내려간 상품도 묻는다', () => {
    renderRatings(
      orderOf([
        item('테스트 상품'),
        item('기존 상품', { productType: 'existing' }),
        item('이미 답한 상품', { priceRating: 'fair' }),
        item('내려간 테스트 상품', { productStatus: 'hidden' }),
      ]),
    );

    const section = screen.getByRole('group', { name: '이 가격, 어떠세요? (선택)' });
    expect(
      within(section)
        .getAllByRole('group')
        .map((rowElement) => rowElement.querySelector('p')?.textContent),
    ).toEqual(['테스트 상품', '내려간 테스트 상품']);
  });

  it('물을 품목이 없으면 아무것도 그리지 않는다', () => {
    renderRatings(
      orderOf([
        item('기존 상품', { productType: 'existing' }),
        item('답함', { priceRating: 'cheap' }),
      ]),
    );

    expect(screen.queryByRole('group')).not.toBeInTheDocument();
    expect(screen.queryByText(/이 가격/)).not.toBeInTheDocument();
  });
});

describe('OrderPriceRatings 제출', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  it('답을 누르면 주문 id·상품 id·답으로 한 번 제출하고, 보내는 중에는 다시 누를 수 없다', () => {
    const { onSubmit } = deferredSubmit();
    renderRatings(orderOf([item('콜라')]), onSubmit);

    choose('콜라', '적당해요');

    expect(onSubmit).toHaveBeenCalledExactlyOnceWith({
      orderId: 'order-1',
      productId: 'id-콜라',
      rating: 'fair',
    });
    expect(row('콜라')).toHaveAttribute('aria-busy', 'true');
    expect(within(row('콜라')).getByText('보내는 중…')).toBeInTheDocument();
    expect(within(row('콜라')).getByRole('button', { name: '적당해요, 콜라' })).toHaveClass(
      'bg-ink',
    );
    choose('콜라', '싸요');
    expect(onSubmit).toHaveBeenCalledTimes(1);
  });

  it('저장되면 확인을 보이고, 그 시간이 지나면 그 줄이 사라지고 다른 줄은 남는다', async () => {
    const { onSubmit, resolve } = deferredSubmit();
    renderRatings(orderOf([item('콜라'), item('김밥')]), onSubmit);
    choose('콜라', '싸요');

    await act(async () => resolve());

    expect(within(row('콜라')).getByText('응답했어요')).toBeInTheDocument();
    act(() => {
      vi.advanceTimersByTime(PRICE_RATING_CONFIRM_HOLD_MS - 1);
    });
    expect(row('콜라')).toBeInTheDocument();
    act(() => {
      vi.advanceTimersByTime(1);
    });
    expect(screen.queryByRole('group', { name: '콜라' })).not.toBeInTheDocument();
    expect(row('김밥')).toBeInTheDocument();
  });

  it('모든 줄에 답하면 구분선 영역(제목 포함)까지 사라진다', async () => {
    renderRatings(orderOf([item('콜라')]));
    choose('콜라', '비싸요');
    await act(async () => {});

    act(() => {
      vi.advanceTimersByTime(PRICE_RATING_CONFIRM_HOLD_MS);
    });

    expect(screen.queryByText('이 가격, 어떠세요? (선택)')).not.toBeInTheDocument();
  });

  it('주문 목록이 먼저 갱신돼 priceRating이 채워져도 확인을 보이는 동안 줄이 남는다', async () => {
    const { onSubmit, resolve } = deferredSubmit();
    const { rerender } = renderRatings(orderOf([item('콜라')]), onSubmit);
    choose('콜라', '적당해요');
    await act(async () => resolve());

    rerender(ratings(orderOf([item('콜라', { priceRating: 'fair' })]), onSubmit));

    expect(within(row('콜라')).getByText('응답했어요')).toBeInTheDocument();
    act(() => {
      vi.advanceTimersByTime(PRICE_RATING_CONFIRM_HOLD_MS);
    });
    expect(screen.queryByRole('group', { name: '콜라' })).not.toBeInTheDocument();
  });

  it('제출이 실패하면 줄을 그대로 두고 안내를 보이며, 다시 골라 제출할 수 있다', async () => {
    const first = deferredSubmit();
    const onSubmit = vi
      .fn<SubmitPriceRating>()
      .mockImplementationOnce(first.onSubmit)
      .mockResolvedValueOnce(undefined);
    renderRatings(orderOf([item('콜라')]), onSubmit);
    choose('콜라', '싸요');

    await act(async () => first.reject(new Error('서버 오류')));

    expect(screen.getByRole('alert')).toHaveTextContent(PRICE_RATING_SAVE_ERROR_MESSAGE);
    expect(PRICE_RATING_SAVE_ERROR_MESSAGE).toBe('저장하지 못했어요. 다시 골라 주세요.');
    within(row('콜라'))
      .getAllByRole('button')
      .forEach((button) => {
        expect(button).not.toHaveClass('bg-ink');
        expect(button).not.toHaveAttribute('aria-disabled', 'true');
      });
    choose('콜라', '적당해요');
    await act(async () => {});
    expect(onSubmit).toHaveBeenCalledTimes(2);
    expect(onSubmit).toHaveBeenLastCalledWith({
      orderId: 'order-1',
      productId: 'id-콜라',
      rating: 'fair',
    });
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    expect(within(row('콜라')).getByText('응답했어요')).toBeInTheDocument();
  });

  it('두 줄을 따로 제출해도 서로 영향을 주지 않는다', async () => {
    const onSubmit = vi.fn<SubmitPriceRating>(() => Promise.resolve());
    renderRatings(orderOf([item('콜라'), item('김밥')]), onSubmit);

    choose('콜라', '싸요');
    choose('김밥', '비싸요');
    await act(async () => {});

    expect(
      onSubmit.mock.calls.map(([submission]) => [submission.productId, submission.rating]),
    ).toEqual([
      ['id-콜라', 'cheap'],
      ['id-김밥', 'expensive'],
    ]);
  });

  it('줄이 사라질 때 포커스가 그 안에 있었으면 칩이 아닌 가로 스크롤 영역으로 옮겨, Enter를 거듭 눌러도 다음 상품에 제출되지 않는다', async () => {
    const onSubmit = vi.fn<SubmitPriceRating>(() => Promise.resolve());
    renderRatings(orderOf([item('콜라'), item('김밥')]), onSubmit);
    within(row('콜라')).getByRole('button', { name: '싸요, 콜라' }).focus();
    choose('콜라', '싸요');
    await act(async () => {});

    act(() => {
      vi.advanceTimersByTime(PRICE_RATING_CONFIRM_HOLD_MS);
    });

    const area = screen.getByRole('group', { name: '이 가격, 어떠세요? (선택)' });
    expect(row('김밥')).toBeInTheDocument();
    expect(area).toHaveFocus();
    expect(document.activeElement?.tagName).not.toBe('BUTTON');
    // 저장하면 바꿀 수 없어서(서버 409) 다음 상품의 첫 답("비싸요")에 포커스가 있으면 Enter 두 번에 바로 제출된다. 포커스가 버튼이 아니라 Enter가 아무것도 하지 않는다.
    expect(onSubmit).toHaveBeenCalledTimes(1);
    expect(onSubmit.mock.calls[0][0]).toMatchObject({ productId: 'id-콜라' });
  });

  it('남은 줄이 없으면 포커스를 주문번호 제목으로 옮겨 길을 잃지 않게 한다', async () => {
    renderRatings(orderOf([item('콜라')]));
    within(row('콜라')).getByRole('button', { name: '적당해요, 콜라' }).focus();
    choose('콜라', '적당해요');
    await act(async () => {});

    act(() => {
      vi.advanceTimersByTime(PRICE_RATING_CONFIRM_HOLD_MS);
    });

    expect(screen.getByRole('heading', { level: 3 })).toHaveFocus();
  });

  it('포커스가 줄 밖에 있으면 줄이 사라져도 포커스를 가져오지 않는다', async () => {
    render(
      <article>
        <button type="button">밖의 버튼</button>
        <OrderPriceRatings order={orderOf([item('콜라')])} onSubmit={() => Promise.resolve()} />
      </article>,
    );
    choose('콜라', '적당해요');
    screen.getByRole('button', { name: '밖의 버튼' }).focus();
    await act(async () => {});

    act(() => {
      vi.advanceTimersByTime(PRICE_RATING_CONFIRM_HOLD_MS);
    });

    expect(screen.getByRole('button', { name: '밖의 버튼' })).toHaveFocus();
  });

  it('제출 도중에 카드가 사라져도(언마운트) 오류 없이 끝난다', async () => {
    const { onSubmit, resolve } = deferredSubmit();
    const { unmount } = renderRatings(orderOf([item('콜라')]), onSubmit);
    choose('콜라', '적당해요');
    unmount();

    await act(async () => resolve());
    act(() => {
      vi.advanceTimersByTime(PRICE_RATING_CONFIRM_HOLD_MS * 2);
    });

    expect(onSubmit).toHaveBeenCalledTimes(1);
  });
});

describe('OrderCard 하단 가격 평가 위치', () => {
  const NOW = Date.parse(MOCK_VIRTUAL_ORDERS[0].createdAt) + 60_000;

  function renderCard(order: VirtualOrder, stage: 'arrived' | 'shipping') {
    return render(
      <MemoryRouter>
        <OrderCard order={order} stage={stage} fixedNow={NOW} />
      </MemoryRouter>,
    );
  }

  it('배송 완료 카드는 결제 금액 줄 아래에 가격 평가를 붙인다', () => {
    renderCard(orderOf([item('콜라')]), 'arrived');

    const card = screen.getByRole('article');
    const total = within(card).getByText('결제 금액 (가상) · 실제 지출 0원')
      .parentElement as HTMLElement;
    const section = within(card).getByRole('group', { name: '이 가격, 어떠세요? (선택)' });
    expect(Boolean(total.compareDocumentPosition(section) & Node.DOCUMENT_POSITION_FOLLOWING)).toBe(
      true,
    );
    // 구분선(border-t)이 있는 바깥 묶음(제목 + 스크롤 영역)이 카드의 맨 아래다.
    const wrapper = section.parentElement as HTMLElement;
    expect(card.lastElementChild).toBe(wrapper);
    expect(wrapper).toHaveClass('border-t', 'border-line3', 'min-w-0');
    // 마이페이지 어디에도 이 안내 문구가 없다.
    expect(screen.queryByText(/이름 없이 집계/)).not.toBeInTheDocument();
    expect(screen.queryByText(/응답하지 않아도 주문은 완료/)).not.toBeInTheDocument();
  });

  it('여러 상품의 묶음은 가로로 나열하고, 그 영역에만 가로 스크롤을 두며 키보드로 포커스할 수 있다', () => {
    renderCard(orderOf([item('콜라'), item('김밥'), item('감자칩')]), 'arrived');

    const card = screen.getByRole('article');
    const area = within(card).getByRole('group', { name: '이 가격, 어떠세요? (선택)' });
    expect(area).toHaveClass('flex', 'gap-3', 'overflow-x-auto', 'scroll-px-3');
    expect(area).not.toHaveClass('flex-col');
    // Tab 정지점(tabindex)은 실제로 넘칠 때만이라 아래 '가로 스크롤 영역' 묶음에서 확인한다(jsdom은 레이아웃이 없다).
    expect(area).toHaveAttribute('role', 'group');
    expect(
      within(area)
        .getAllByRole('group')
        .map((bundle) => bundle.querySelector('p')?.textContent),
    ).toEqual(['콜라', '김밥', '감자칩']);
    // 카드와 그 바깥에는 가로 스크롤을 두지 않는다.
    expect(card.className).not.toMatch(/overflow-x/);
  });

  it('Tab 순서는 영역 → 첫 묶음의 답 3개 → 다음 묶음의 답 순서다', async () => {
    renderCard(orderOf([item('콜라'), item('김밥')]), 'arrived');
    const area = screen.getByRole('group', { name: '이 가격, 어떠세요? (선택)' });

    area.focus();
    await userEvent.tab();
    expect(document.activeElement).toBe(
      within(row('콜라')).getByRole('button', { name: '비싸요, 콜라' }),
    );
    await userEvent.tab();
    await userEvent.tab();
    await userEvent.tab();
    expect(document.activeElement).toBe(
      within(row('김밥')).getByRole('button', { name: '비싸요, 김밥' }),
    );
  });

  it('Tab으로 한 묶음의 마지막 답에서 다음 묶음의 첫 답으로 옮겨 가며, 둘 다 가로 스크롤 영역 안에 있다', async () => {
    renderCard(orderOf([item('콜라'), item('김밥')]), 'arrived');
    const area = screen.getByRole('group', { name: '이 가격, 어떠세요? (선택)' });

    within(row('콜라')).getByRole('button', { name: '싸요, 콜라' }).focus();
    await userEvent.tab();

    expect(within(row('김밥')).getByRole('button', { name: '비싸요, 김밥' })).toHaveFocus();
    expect(area.contains(document.activeElement)).toBe(true);
  });

  it('이미 답한 상품만 있는 카드와 기존 상품만 있는 카드에는 가격 평가를 붙이지 않는다', () => {
    const answered = renderCard(orderOf([item('콜라', { priceRating: 'fair' })]), 'arrived');
    expect(screen.queryByRole('group')).not.toBeInTheDocument();
    answered.unmount();

    renderCard(orderOf([item('감자칩', { productType: 'existing' })]), 'arrived');
    expect(screen.queryByRole('group')).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /비싸요/ })).not.toBeInTheDocument();
  });

  it('배송 중인 카드에는 붙이지 않는다', () => {
    renderCard(orderOf([item('콜라')]), 'shipping');

    expect(screen.queryByText(/이 가격, 어떠세요/)).not.toBeInTheDocument();
  });

  it('물을 품목이 없는 배송 완료 카드에는 아무것도 붙이지 않는다', () => {
    renderCard(orderOf([item('콜라', { priceRating: 'fair' })]), 'arrived');

    const card = screen.getByRole('article');
    expect(within(card).queryByRole('group')).not.toBeInTheDocument();
    expect(card.lastElementChild).toBe(
      within(card).getByText('결제 금액 (가상) · 실제 지출 0원').parentElement,
    );
  });
});

describe('OrderPriceRatings 가로 스크롤 영역(ROC-315)', () => {
  const originalScrollWidth = Object.getOwnPropertyDescriptor(Element.prototype, 'scrollWidth');
  const originalClientWidth = Object.getOwnPropertyDescriptor(Element.prototype, 'clientWidth');

  /** jsdom은 레이아웃이 없어 둘 다 0이다. 영역이 넘치는지(scrollWidth > clientWidth)를 정하려고 덮어쓴다. */
  function mockWidths(scrollWidth: number, clientWidth: number) {
    Object.defineProperty(Element.prototype, 'scrollWidth', {
      configurable: true,
      get: () => scrollWidth,
    });
    Object.defineProperty(Element.prototype, 'clientWidth', {
      configurable: true,
      get: () => clientWidth,
    });
  }

  afterEach(() => {
    if (originalScrollWidth)
      Object.defineProperty(Element.prototype, 'scrollWidth', originalScrollWidth);
    if (originalClientWidth)
      Object.defineProperty(Element.prototype, 'clientWidth', originalClientWidth);
  });

  function area() {
    return screen.getByRole('group', { name: '이 가격, 어떠세요? (선택)' });
  }

  function rect(left: number, right: number): DOMRect {
    return { left, right, top: 0, bottom: 0, width: right - left, height: 0 } as DOMRect;
  }

  it('넘치지 않으면 Tab 정지점이 아니다(tabindex -1). 그래도 포커스는 받을 수 있다', () => {
    mockWidths(240, 310);
    renderRatings(orderOf([item('콜라')]));

    expect(area()).toHaveAttribute('tabindex', '-1');
    area().focus();
    expect(area()).toHaveFocus();
  });

  it('실제로 넘칠 때만 Tab 정지점이다(tabindex 0)', () => {
    mockWidths(492, 310);
    renderRatings(orderOf([item('콜라'), item('김밥')]));

    expect(area()).toHaveAttribute('tabindex', '0');
  });

  it('묶음이 줄어 더는 넘치지 않으면 Tab 정지점에서 빠진다', async () => {
    mockWidths(492, 310);
    renderRatings(orderOf([item('콜라'), item('김밥')]));
    expect(area()).toHaveAttribute('tabindex', '0');

    mockWidths(240, 310);
    vi.useFakeTimers();
    choose('콜라', '싸요');
    await act(async () => {});
    act(() => {
      vi.advanceTimersByTime(PRICE_RATING_CONFIRM_HOLD_MS);
    });
    vi.useRealTimers();

    expect(area()).toHaveAttribute('tabindex', '-1');
  });

  it('오른쪽에 가려진 칩에 포커스가 가면 칩과 포커스 링이 보이게 그 영역만 가로로 스크롤한다', () => {
    mockWidths(492, 310);
    renderRatings(orderOf([item('콜라'), item('김밥')]));
    const chip = within(row('김밥')).getByRole('button', { name: '비싸요, 김밥' });
    vi.spyOn(area(), 'getBoundingClientRect').mockReturnValue(rect(0, 310));
    vi.spyOn(chip, 'getBoundingClientRect').mockReturnValue(rect(268, 315));

    chip.focus();

    // 칩 오른쪽 315 + 가장자리 여백 12 - 영역 오른쪽 310 = 17px.
    expect(area().scrollLeft).toBe(17);
  });

  it('왼쪽에 가려진 칩에 포커스가 가면 왼쪽으로 스크롤한다', () => {
    mockWidths(492, 310);
    renderRatings(orderOf([item('콜라'), item('김밥')]));
    area().scrollLeft = 100;
    const chip = within(row('콜라')).getByRole('button', { name: '비싸요, 콜라' });
    vi.spyOn(area(), 'getBoundingClientRect').mockReturnValue(rect(0, 310));
    vi.spyOn(chip, 'getBoundingClientRect').mockReturnValue(rect(-4, 43));

    chip.focus();

    // 영역 왼쪽 0 + 여백 12 - 칩 왼쪽 -4 = 16px 되돌린다.
    expect(area().scrollLeft).toBe(84);
  });

  it('이미 영역 안에 다 보이는 칩이나 영역 자신에 포커스가 가면 스크롤하지 않는다', () => {
    mockWidths(492, 310);
    renderRatings(orderOf([item('콜라'), item('김밥')]));
    const chip = within(row('콜라')).getByRole('button', { name: '적당해요, 콜라' });
    vi.spyOn(area(), 'getBoundingClientRect').mockReturnValue(rect(0, 310));
    vi.spyOn(chip, 'getBoundingClientRect').mockReturnValue(rect(80, 160));

    chip.focus();
    expect(area().scrollLeft).toBe(0);
    area().focus();
    expect(area().scrollLeft).toBe(0);
  });
});
