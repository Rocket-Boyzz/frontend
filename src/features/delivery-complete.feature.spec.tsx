import { describeFeature, loadFeature } from '@amiceli/vitest-cucumber';
import { act, cleanup, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router';
import { expect, vi } from 'vitest';
import type { VirtualOrder, VirtualOrderItem } from '../api/virtualOrders';
import { productDetailPath } from '../components/shop/productPaths';
import { ROUTES } from '../routes/paths';
import { DELIVERY_STAGE_AFTER_MS } from '../pages/my/deliveryStatus';
import { MyPage } from '../pages/my/MyPage';
import { MOCK_VIRTUAL_ORDERS } from '../pages/my/myOrderMocks';
import { ARRIVED_SCENE_HOLD_MS } from '../pages/my/useIsDeliveryProgressHidden';
import { renderInRouter } from '../test/renderInRouter';

const feature = await loadFeature('./delivery-complete.feature');

/** 주문 시각. 한국 시간 14:22(2026-10-28T05:22:00Z)이다. */
const ORDER_CREATED_MS = Date.parse(MOCK_VIRTUAL_ORDERS[0].createdAt);
const SECOND_MS = 1000;

function makeOrder(): VirtualOrder {
  return { ...MOCK_VIRTUAL_ORDERS[0] };
}

/** 주문 시각에서 elapsedMs가 지난 때로 기기 시계를 맞춘다. */
function setClockAfterOrder(elapsedMs: number) {
  vi.useFakeTimers();
  vi.setSystemTime(ORDER_CREATED_MS + elapsedMs);
}

function orderCard(): HTMLElement {
  return screen.getByRole('article');
}

/*
 * 상품 줄 시나리오용 준비. 이름이 "상품 A"·"상품 B"인 상품을 산 도착한 주문 O1을 만든다.
 * 같은 문장(주문 내역 화면을 보면 등)의 준비·확인은 아래 한 곳의 함수를 여러 시나리오가 부른다.
 */
const PRODUCT_A_ID = '0b7c6f4e-1d2a-4c3b-9e8f-7a6b5c4d3e2f';
const PRODUCT_B_ID = '1c8d7e5f-2e3b-4d4c-8f9a-8b7c6d5e4f30';
const PRODUCT_PRICE = 1500;
const PRODUCT_QUANTITY = 2;
const IMAGE_URL = 'https://cdn.example.com/products/a.jpg';

const PRODUCT_IDS: Record<string, string> = { A: PRODUCT_A_ID, B: PRODUCT_B_ID };

function makeItem(name: string, overrides: Partial<VirtualOrderItem> = {}): VirtualOrderItem {
  return {
    productId: PRODUCT_IDS[name],
    productName: `상품 ${name}`,
    presentedPrice: PRODUCT_PRICE,
    quantity: PRODUCT_QUANTITY,
    imageUrl: IMAGE_URL,
    productStatus: 'listed',
    productType: 'existing',
    priceRating: null,
    ...overrides,
  };
}

function makeOrderWith(items: VirtualOrderItem[]): VirtualOrder {
  return {
    ...MOCK_VIRTUAL_ORDERS[0],
    totalAmount: items.reduce((sum, item) => sum + item.presentedPrice * item.quantity, 0),
    items,
  };
}

/** 도착 단계가 한참 지난 시각(도착 단계 시작 1분 뒤). */
const NOW_AFTER_ARRIVAL = ORDER_CREATED_MS + DELIVERY_STAGE_AFTER_MS.arrived + 60 * SECOND_MS;

/** 마이페이지(주문 내역)와 상품 상세 자리 화면을 가진 라우터에 그린다. now를 비우면 지금 시각으로 단계를 계산한다. */
function renderOrderHistory(order: VirtualOrder, now: number | null = NOW_AFTER_ARRIVAL) {
  return render(
    <MemoryRouter initialEntries={[ROUTES.myPage.path]}>
      <Routes>
        <Route
          path={ROUTES.myPage.path}
          element={<MyPage orders={[order]} now={now ?? undefined} />}
        />
        <Route
          path={ROUTES.shopProduct.path}
          element={<p data-testid="product-detail">상품 상세 화면</p>}
        />
      </Routes>
    </MemoryRouter>,
  );
}

function productRow(name: string): HTMLElement {
  const rows = within(orderCard()).getAllByRole('listitem');
  const row = rows.find((candidate) => candidate.textContent?.includes(`상품 ${name}`));
  if (!row) throw new Error(`상품 ${name} 줄이 없다`);
  return row;
}

function expectOnProductDetail() {
  expect(screen.getByTestId('product-detail')).toBeInTheDocument();
}

describeFeature(feature, ({ AfterEachScenario, Scenario }) => {
  AfterEachScenario(() => {
    cleanup();
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  Scenario(
    '화면을 연 채 도착하면 도착 장면이 약 2초 보인 뒤 배송 진행 영역이 사라진다',
    ({ Given, And, When, Then }) => {
      let order: VirtualOrder;

      Given('소비자 C1이 주문 후 배송 중 단계인 가상 주문 O1이 있고', () => {
        order = makeOrder();
        // 도착 단계 시작 1초 전: 배송 중 단계다.
        setClockAfterOrder(DELIVERY_STAGE_AFTER_MS.arrived - SECOND_MS);
      });

      And('C1이 주문 내역 화면을 연 채로 있고', () => {
        renderInRouter(<MyPage orders={[order]} />);
        expect(within(orderCard()).getByTestId('delivery-progress')).toBeInTheDocument();
      });

      When('O1이 도착 단계에 들어서면', () => {
        act(() => {
          vi.advanceTimersByTime(SECOND_MS);
        });
      });

      Then('O1 카드에 도착 장면이 보이고', () => {
        expect(within(orderCard()).getByTestId('delivery-scene')).toHaveAttribute(
          'data-stage',
          'arrived',
        );
      });

      And('2초가 지나면 O1 카드의 배송 진행 영역이 사라진다', () => {
        act(() => {
          vi.advanceTimersByTime(ARRIVED_SCENE_HOLD_MS - 1);
        });
        expect(within(orderCard()).getByTestId('delivery-scene')).toBeInTheDocument();
        act(() => {
          vi.advanceTimersByTime(1);
        });
        expect(within(orderCard()).queryByTestId('delivery-progress')).not.toBeInTheDocument();
      });
    },
  );

  Scenario(
    '이미 도착한 주문은 들어오자마자 배송 진행 영역 없이 보인다',
    ({ Given, When, Then, And }) => {
      let order: VirtualOrder;

      Given('소비자 C1이 도착 단계가 지난 가상 주문 O1이 있고', () => {
        order = makeOrder();
        setClockAfterOrder(DELIVERY_STAGE_AFTER_MS.arrived + 60 * SECOND_MS);
      });

      When('C1이 주문 내역 화면을 열면', () => {
        renderInRouter(<MyPage orders={[order]} />);
      });

      Then('O1 카드에 도착 장면이 보이지 않고', () => {
        expect(within(orderCard()).queryByTestId('delivery-scene')).not.toBeInTheDocument();
        expect(within(orderCard()).queryByTestId('delivery-progress')).not.toBeInTheDocument();
      });

      And('O1 카드에 주문번호와 결제 금액이 보인다', () => {
        expect(orderCard()).toHaveTextContent(`주문번호 ${order.orderNo}`);
        expect(within(orderCard()).getByText('8,600원')).toBeInTheDocument();
      });
    },
  );
  Scenario(
    '배송 완료 카드에 배송 완료 문구와 도착 날짜와 상품 목록이 보이고 결제 금액 줄이 목록 아래에 있다',
    ({ Given, When, Then, And }) => {
      let order: VirtualOrder;

      Given('소비자 C1이 상품 A를 2개 산 도착한 가상 주문 O1이 있고', () => {
        order = makeOrderWith([makeItem('A')]);
      });

      When('C1이 주문 내역 화면을 보면', () => {
        renderOrderHistory(order);
      });

      Then('O1 카드에 배송 완료 문구와 도착 날짜가 보인다', () => {
        expect(within(orderCard()).getByText('배송 완료')).toBeInTheDocument();
        // 도착 날짜는 주문 날짜(한국 시간 2026-10-28)다
        expect(within(orderCard()).getByText(/10\.28 도착/)).toBeInTheDocument();
      });

      And('O1 카드의 상품 줄에 이미지·이름·주문 당시 가격·수량이 보인다', () => {
        const row = productRow('A');
        expect(row.querySelector('img')).toHaveAttribute('src', IMAGE_URL);
        expect(row).toHaveTextContent('상품 A');
        expect(row).toHaveTextContent('1,500원 × 2개');
        expect(row).toHaveTextContent('3,000원');
      });

      And('O1 카드의 결제 금액 줄은 상품 목록 아래에 있다', () => {
        const list = within(orderCard()).getByRole('list', { name: '주문 상품' });
        const total = within(orderCard()).getByText('결제 금액 (가상) · 실제 지출 0원');
        expect(list.compareDocumentPosition(total) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
      });
    },
  );

  Scenario('진열 중인 상품 줄을 누르면 그 상품 상세로 이동한다', ({ Given, When, Then }) => {
    Given('소비자 C1이 진열 중인 상품 A를 산 도착한 가상 주문 O1이 있고', () => {
      renderOrderHistory(makeOrderWith([makeItem('A')]));
    });

    When('C1이 O1 카드의 상품 A 줄을 키보드로 누르면', async () => {
      const user = userEvent.setup();
      // 줄 전체가 하나의 링크다. Tab으로 초점이 가고 Enter로 이동한다(화살표만 눌러야 하는 구조가 아니다).
      const link = within(productRow('A')).getByRole('link');
      expect(link).toHaveAttribute('href', productDetailPath(PRODUCT_A_ID));
      while (document.activeElement !== link) await user.tab();
      await user.keyboard('{Enter}');
    });

    Then('상품 A의 상세 화면으로 이동한다', () => {
      expectOnProductDetail();
    });
  });

  Scenario('내려간 상품 줄은 이동하지 않고 안내가 보인다', ({ Given, When, Then, And }) => {
    Given('소비자 C1이 진열에서 내려간 상품 B를 산 도착한 가상 주문 O1이 있고', () => {
      renderOrderHistory(makeOrderWith([makeItem('B', { productStatus: 'hidden' })]));
    });

    When('C1이 O1 카드의 상품 B 줄을 누르면', async () => {
      const user = userEvent.setup();
      await user.click(within(productRow('B')).getByRole('button'));
    });

    Then('상품 상세로 이동하지 않고', () => {
      expect(screen.queryByTestId('product-detail')).not.toBeInTheDocument();
      expect(orderCard()).toBeInTheDocument();
    });

    And('지금은 판매하지 않는 상품이라는 안내가 보이고', () => {
      expect(screen.getByRole('status')).toHaveTextContent('지금은 판매하지 않는 상품이에요');
    });

    And('상품 B의 이미지와 이름은 그대로 보인다', () => {
      const row = productRow('B');
      expect(row.querySelector('img')).toHaveAttribute('src', IMAGE_URL);
      expect(row).toHaveTextContent('상품 B');
    });
  });

  Scenario(
    '상품 이미지가 없거나 불러오지 못해도 상품 이름은 보이고 이동할 수 있다',
    ({ Given, When, Then, And }) => {
      let order: VirtualOrder;

      Given(
        '소비자 C1이 대표 이미지가 없는 진열 중인 상품 A를 산 도착한 가상 주문 O1이 있고',
        () => {
          order = makeOrderWith([makeItem('A', { imageUrl: null })]);
        },
      );

      When('C1이 주문 내역 화면을 보면', () => {
        renderOrderHistory(order);
      });

      Then('O1 카드의 상품 A 줄에 대체 이미지와 상품 이름이 보이고', () => {
        const row = productRow('A');
        // 대체 이미지는 바탕만 그리는 틀(ProductImage)이다. 사진(img)은 없다.
        expect(row.querySelector('img')).not.toBeInTheDocument();
        expect(row.querySelector('.bg-sunk')).toBeInTheDocument();
        expect(row).toHaveTextContent('상품 A');
      });

      And('상품 A 줄을 누르면 상품 A의 상세 화면으로 이동한다', async () => {
        const user = userEvent.setup();
        await user.click(within(productRow('A')).getByRole('link'));
        expectOnProductDetail();
      });
    },
  );

  Scenario(
    '동작 줄이기 설정이면 전환 애니메이션 없이 배송 완료 모습으로 바뀐다',
    ({ Given, And, When, Then }) => {
      Given('기기 설정이 동작 줄이기이고', () => {
        vi.stubGlobal(
          'matchMedia',
          vi.fn().mockImplementation((query: string) => ({
            matches: query.includes('prefers-reduced-motion'),
            media: query,
            addEventListener: vi.fn(),
            removeEventListener: vi.fn(),
          })),
        );
      });

      And('소비자 C1이 주문 후 배송 중 단계인 가상 주문 O1이 있고', () => {
        setClockAfterOrder(DELIVERY_STAGE_AFTER_MS.arrived - SECOND_MS);
        renderOrderHistory(makeOrderWith([makeItem('A')]), null);
        expect(within(orderCard()).getByTestId('delivery-progress')).toBeInTheDocument();
      });

      When('O1이 도착해 도착 장면이 보인 뒤 2초가 지나면', () => {
        act(() => {
          vi.advanceTimersByTime(SECOND_MS);
        });
        expect(within(orderCard()).getByTestId('delivery-scene')).toBeInTheDocument();
        act(() => {
          vi.advanceTimersByTime(ARRIVED_SCENE_HOLD_MS);
        });
      });

      Then('O1 카드가 전환 애니메이션 없이 배송 완료 모습으로 바뀐다', () => {
        expect(within(orderCard()).queryByTestId('delivery-progress')).not.toBeInTheDocument();
        expect(within(orderCard()).getByText('배송 완료')).toBeInTheDocument();
        expect(within(orderCard()).getByTestId('delivered-block').className).not.toMatch(/animate/);
      });
    },
  );
});
