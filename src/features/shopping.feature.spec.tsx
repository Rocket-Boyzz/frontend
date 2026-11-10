import { describeFeature, loadFeature } from '@amiceli/vitest-cucumber';
import { cleanup, fireEvent, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { expect, vi } from 'vitest';
import { VIRTUAL_ORDERS_PAGE_SIZE } from '../api/virtualOrders';
import { clearSession, signIn } from '../auth/session';
import type { AuthState } from '../auth/types';
import { resetCartStoreForTest } from '../cart/cartStore';
import { formatPrice } from '../components/shop/formatPrice';
import { errorBody, mockApi, type MockApiCall, type MockApiReply } from '../test/mockApi';
import { makeAccessToken } from '../test/accessTokens';
import { renderWithRoute, TEST_AUTH_STATES } from '../test/renderWithRoute';

const feature = await loadFeature('./shopping.feature');

/** `.feature`의 상품 이름 → 가짜 서버가 돌려줄 상품. 가격은 Background가 정한다. */
interface TestProduct {
  id: string;
  name: string;
  price: number;
}

const PRODUCT_IDS: Record<string, string> = {
  A: '0b7c6f4e-1d2a-4c3b-9e8f-7a6b5c4d3e2f',
};

function lookup<T>(table: Record<string, T>, key: string): T {
  const value = table[key];
  if (value === undefined) throw new Error(`연결 코드에 없는 값: ${key}`);
  return value;
}

/** '3,000' → 3000 */
function parseWon(text: string): number {
  const amount = Number(text.replaceAll(',', ''));
  if (!Number.isInteger(amount)) throw new Error(`금액이 아님: ${text}`);
  return amount;
}

/**
 * 상세 조회·이벤트·가상 주문만 흉내 내는 가짜 서버.
 * 가상 주문은 실제 백엔드처럼 요청 수량과 진열 가격으로 합계를 계산해 201로 돌려준다.
 */
function serveShop(products: readonly TestProduct[]) {
  return mockApi((call: MockApiCall): MockApiReply => {
    if (call.url === '/events') return { status: 202, data: { saved: [], duplicates: [] } };
    if (call.url === '/products') {
      return {
        status: 200,
        data: {
          items: products.map(({ id, name, price }) => ({
            id,
            name,
            price,
            productType: 'upcoming',
            categoryId: 101,
            unitLabel: '1개',
            imageUrl: '',
          })),
          nextCursor: null,
        },
      };
    }
    if (call.url === '/virtual-orders') {
      const body = call.body as {
        items: { productId: string; quantity: number }[];
        payLabel: string;
      };
      const items = body.items.map(({ productId, quantity }) => {
        const product = products.find((candidate) => candidate.id === productId);
        if (!product) throw new Error(`없는 상품 주문: ${productId}`);
        return { productId, productName: product.name, presentedPrice: product.price, quantity };
      });
      return {
        status: 201,
        data: {
          id: '6a1f0c2d-3b4e-4f5a-8b6c-7d8e9f0a1b2c',
          orderNo: 'VO-20261030-0001',
          purchasePath: 'direct',
          totalAmount: items.reduce((sum, item) => sum + item.presentedPrice * item.quantity, 0),
          payLabel: body.payLabel,
          items,
          createdAt: '2026-10-30T01:02:03.456Z',
        },
      };
    }
    const product = products.find((candidate) => call.url === `/products/${candidate.id}`);
    if (!product) {
      return { status: 404, data: errorBody('PRODUCT_NOT_FOUND', '없거나 내려간 상품이에요.') };
    }
    return {
      status: 200,
      data: {
        ...product,
        productType: 'upcoming',
        categoryId: 101,
        unitLabel: '1개',
        imageUrl: '',
        description: '테스트 상품',
      },
    };
  });
}

/** 주문 내역 화면(SCR-011)이 부르는 GET /virtual-orders만 흉내 내는 가짜 서버. 첫 쪽만 돌려준다. */
function serveOrderHistory(reply: { orders: unknown[]; nextCursor?: string } | 'fail') {
  return mockApi((call: MockApiCall): MockApiReply => {
    if (call.url === '/events') return { status: 202, data: { saved: [], duplicates: [] } };
    if (reply === 'fail') return { status: 500, data: errorBody('INTERNAL_ERROR', '서버 오류') };
    return { status: 200, data: { items: reply.orders, nextCursor: reply.nextCursor ?? null } };
  });
}

/** 상품 name을 quantity개, createdAt에 산 주문. 합계는 단가 × 수량이다. */
function makeOrder(index: number, product: TestProduct, quantity: number, createdAt: string) {
  return {
    id: `6a1f0c2d-3b4e-4f5a-8b6c-7d8e9f0a${String(index).padStart(4, '0')}`,
    orderNo: `20261105-${String(index).padStart(6, '0')}`,
    purchasePath: 'direct',
    totalAmount: product.price * quantity,
    payLabel: '새벽카드',
    items: [
      {
        productId: product.id,
        productName: product.name,
        presentedPrice: product.price,
        quantity,
      },
    ],
    createdAt,
  };
}

/** 앱이 모바일 폭을 JS로 판단하는 곳은 matchMedia('(min-width: 80rem)')뿐이다(useCloseAtDesktopWidth). 나머지는 CSS라 jsdom은 계산하지 않는다. */
const REM_PX = 16;

function setViewportWidth(width: number) {
  Object.defineProperty(window, 'innerWidth', { configurable: true, value: width });
  window.matchMedia = vi.fn((query: string) => {
    const minWidth = /\(min-width:\s*([\d.]+)(rem|px)\)/.exec(query);
    const limit = minWidth ? Number(minWidth[1]) * (minWidth[2] === 'rem' ? REM_PX : 1) : 0;
    return {
      matches: width >= limit,
      media: query,
      addEventListener: () => {},
      removeEventListener: () => {},
    } as unknown as MediaQueryList;
  });
}

/** setViewportWidth가 바꾼 것을 되돌린다. jsdom 기본은 innerWidth 1024에 matchMedia가 없다. */
const ORIGINAL_INNER_WIDTH = window.innerWidth;
const ORIGINAL_MATCH_MEDIA = window.matchMedia;
function resetViewport() {
  Object.defineProperty(window, 'innerWidth', {
    configurable: true,
    value: ORIGINAL_INNER_WIDTH,
  });
  window.matchMedia = ORIGINAL_MATCH_MEDIA;
}

/** 이름이 필요한 입력·버튼 역할. 링크는 입력도 버튼도 아니라 뺀다. */
const CONTROL_ROLES = [
  'button',
  'textbox',
  'searchbox',
  'checkbox',
  'radio',
  'combobox',
  'spinbutton',
  'switch',
  'slider',
] as const;

/** Tab을 눌러 포커스를 target까지 옮긴다. 키보드로 닿지 않으면 실패한다(앞에서부터 차례로 누른다). */
async function tabTo(user: ReturnType<typeof userEvent.setup>, target: HTMLElement) {
  const MAX_TABS = 100;
  for (let count = 0; count < MAX_TABS && document.activeElement !== target; count += 1) {
    await user.tab();
  }
  if (document.activeElement !== target) {
    throw new Error(`Tab으로 닿지 않는 요소: ${target.outerHTML.slice(0, 80)}`);
  }
}

function signInSessionAsConsumer() {
  signIn({
    role: 'consumer',
    accessToken: makeAccessToken({ role: 'consumer', sub: 'consumer-1' }),
    profileComplete: true,
    consumer: { id: 'consumer-1', nickname: '소비자', ageGroup: '20s', gender: 'female' },
  });
}

describeFeature(feature, ({ AfterEachScenario, Background, Scenario, ScenarioOutline }) => {
  let products: TestProduct[] = [];
  let authState: AuthState = TEST_AUTH_STATES.anonymous;
  let server: ReturnType<typeof mockApi> | undefined;

  AfterEachScenario(() => {
    cleanup();
    server?.restore();
    server = undefined;
    products = [];
    authState = TEST_AUTH_STATES.anonymous;
    resetViewport();
    clearSession();
    resetCartStoreForTest();
    window.localStorage.clear();
  });

  Background(({ Given }) => {
    Given('진열 중인 상품 {word}의 가격은 {any}원이다', (_, name: string, price: string) => {
      products.push({
        id: lookup(PRODUCT_IDS, name),
        name: `상품 ${name}`,
        price: parseWon(price),
      });
    });
  });

  Scenario(
    '가상 구매를 완료하면 주문 완료 화면에 실제 지출 0원이 보인다',
    ({ Given, When, Then }) => {
      // 소비자 이름(C1)은 시나리오 안에서 구분용이라 로그인 상태만 정한다.
      Given('소비자 {word}이 로그인해 있고', () => {
        authState = TEST_AUTH_STATES.consumerComplete;
      });

      When(
        '{word}이 상품 {word}를 {int}개 바로 구매하면',
        async (_, __: string, name: string, quantity: number) => {
          server = serveShop(products);
          const product = products.find((candidate) => candidate.name === `상품 ${name}`);
          if (!product) throw new Error(`Background에 없는 상품: ${name}`);
          renderWithRoute(`/shop/products/${product.id}`, authState);

          await screen.findByRole('heading', { level: 1, name: product.name });
          for (let count = 1; count < quantity; count += 1) {
            fireEvent.click(screen.getAllByRole('button', { name: '수량 늘리기' })[0]);
          }
          fireEvent.click(screen.getByRole('button', { name: '바로 구매' }));
          const dialog = screen.getByRole('dialog', { name: '가상 주문·결제' });
          fireEvent.click(
            within(dialog).getByRole('checkbox', { name: /가상 결제임을 확인했습니다/ }),
          );
          fireEvent.click(
            within(dialog).getByRole('button', {
              name: `${formatPrice(product.price * quantity)} 가상 결제하기`,
            }),
          );
        },
      );

      Then('주문 완료 화면에 실제 지출 {int}원이 보인다', async (_, amount: number) => {
        const complete = await screen.findByRole('dialog', { name: '가상 주문이 완료됐어요' });
        const actualSpendRow = within(complete).getByText('실제로 나간 돈').closest('div');
        expect(actualSpendRow).toHaveTextContent(formatPrice(amount));
        expect(
          within(complete).getByText('실제로 결제되거나 배송되지 않아요.'),
        ).toBeInTheDocument();
      });
    },
  );
  Scenario('360px 화면에서 장보기부터 가상 결제까지 끝낼 수 있다', ({ Given, And, When, Then }) => {
    Given('소비자 {word}이 로그인해 있고', () => {
      authState = TEST_AUTH_STATES.consumerComplete;
    });

    // jsdom은 CSS를 계산하지 않아 배치·가로 스크롤은 확인하지 않는다(탐색 테스트 기록, 시나리오 메모).
    // 여기서는 앱이 JS로 보는 폭 조건(matchMedia)을 모바일로 만든 상태에서 흐름이 끝까지 가는지만 본다.
    And('화면 너비가 {int}px이고', (_, width: number) => {
      setViewportWidth(width);
    });

    When(
      '{word}이 상품 {word}를 {int}개 바로 구매하면',
      async (_, __: string, name: string, quantity: number) => {
        server = serveShop(products);
        const product = products.find((candidate) => candidate.name === `상품 ${name}`);
        if (!product) throw new Error(`Background에 없는 상품: ${name}`);
        renderWithRoute(`/shop/products/${product.id}`, authState);

        await screen.findByRole('heading', { level: 1, name: product.name });
        for (let count = 1; count < quantity; count += 1) {
          fireEvent.click(screen.getAllByRole('button', { name: '수량 늘리기' })[0]);
        }
        fireEvent.click(screen.getByRole('button', { name: '바로 구매' }));
        const dialog = screen.getByRole('dialog', { name: '가상 주문·결제' });
        fireEvent.click(
          within(dialog).getByRole('checkbox', { name: /가상 결제임을 확인했습니다/ }),
        );
        fireEvent.click(
          within(dialog).getByRole('button', {
            name: `${formatPrice(product.price * quantity)} 가상 결제하기`,
          }),
        );
      },
    );

    Then('주문 완료 화면에 실제 지출 {int}원이 보인다', async (_, amount: number) => {
      const complete = await screen.findByRole('dialog', { name: '가상 주문이 완료됐어요' });
      expect(within(complete).getByText('실제로 나간 돈').closest('div')).toHaveTextContent(
        formatPrice(amount),
      );
    });
  });

  // 장바구니·결제는 상세 화면 위에 뜨는 모달이라(SCR-008·009) 모달 안에서만 찾고, 나머지는 화면 전체에서 찾는다.
  ScenarioOutline(
    '장보기 흐름 화면의 입력과 버튼에는 모두 접근 가능한 이름이 있다',
    ({ Given, When, Then }, variables) => {
      let root: HTMLElement = document.body;

      Given('소비자 {word}이 로그인해 있고', () => {
        authState = TEST_AUTH_STATES.consumerComplete;
        signInSessionAsConsumer();
      });

      When('{word}이 <화면>을 보면', async () => {
        server = serveShop(products);
        const screenName = variables['화면'];
        const [product] = products;
        if (screenName === '장보기 화면') {
          renderWithRoute('/shop', authState);
          await screen.findByText(product.name);
          return;
        }
        renderWithRoute(`/shop/products/${product.id}`, authState);
        await screen.findByRole('heading', { level: 1, name: product.name });
        if (screenName === '상품 A 상세 화면') return;
        if (screenName === '장바구니 화면') {
          // 담기는 모달을 열지 않는다(ROC-258). 담은 뒤 헤더의 장바구니 버튼으로 연다.
          fireEvent.click(screen.getByRole('button', { name: '장바구니 담기' }));
          fireEvent.click(screen.getAllByRole('button', { name: /^장바구니, [0-9]+개 담김$/ })[0]);
          root = await screen.findByRole('dialog', { name: '장바구니' });
          return;
        }
        if (screenName === '가상 주문·결제 화면') {
          fireEvent.click(screen.getByRole('button', { name: '바로 구매' }));
          root = screen.getByRole('dialog', { name: '가상 주문·결제' });
          return;
        }
        throw new Error(`연결 코드에 없는 화면: ${screenName}`);
      });

      Then('그 화면의 모든 입력과 버튼에 접근 가능한 이름이 있다', () => {
        const controls = CONTROL_ROLES.flatMap((role) => within(root).queryAllByRole(role));
        expect(controls.length).toBeGreaterThan(0);
        for (const control of controls) expect(control).toHaveAccessibleName();
      });
    },
  );

  Scenario('키보드만으로 장보기부터 가상 결제까지 끝낼 수 있다', ({ Given, When, Then }) => {
    Given('소비자 {word}이 로그인해 있고', () => {
      authState = TEST_AUTH_STATES.consumerComplete;
    });

    // 마우스 클릭 대신 user-event로 Tab 이동과 Enter·Space를 실제 키 입력처럼 보낸다(포커스·키 이벤트·클릭 변환 포함).
    When(
      '{word}이 키보드만으로 상품 {word}를 {int}개 바로 구매하면',
      async (_, __: string, name: string, quantity: number) => {
        server = serveShop(products);
        const product = products.find((candidate) => candidate.name === `상품 ${name}`);
        if (!product) throw new Error(`Background에 없는 상품: ${name}`);
        if (quantity !== 1) throw new Error('키보드 흐름은 수량을 바꾸지 않는 1개만 다룬다');
        const user = userEvent.setup();
        renderWithRoute(`/shop/products/${product.id}`, authState);
        await screen.findByRole('heading', { level: 1, name: product.name });

        await tabTo(user, screen.getByRole('button', { name: '바로 구매' }));
        await user.keyboard('{Enter}');
        const dialog = screen.getByRole('dialog', { name: '가상 주문·결제' });
        await tabTo(
          user,
          within(dialog).getByRole('checkbox', { name: /가상 결제임을 확인했습니다/ }),
        );
        await user.keyboard(' ');
        const pay = within(dialog).getByRole('button', {
          name: `${formatPrice(product.price * quantity)} 가상 결제하기`,
        });
        await tabTo(user, pay);
        await user.keyboard('{Enter}');
      },
    );

    Then('주문 완료 화면에 실제 지출 {int}원이 보인다', async (_, amount: number) => {
      const complete = await screen.findByRole('dialog', { name: '가상 주문이 완료됐어요' });
      expect(within(complete).getByText('실제로 나간 돈').closest('div')).toHaveTextContent(
        formatPrice(amount),
      );
    });
  });

  Scenario('검색 결과가 없으면 결과 없음 안내가 보인다', ({ Given, And, When, Then }) => {
    let emptyKeyword = '';

    Given('키워드 {string}의 검색 결과가 없고', (_, keyword: string) => {
      emptyKeyword = keyword;
    });

    And('소비자 {word}이 로그인해 있고', () => {
      authState = TEST_AUTH_STATES.consumerComplete;
    });

    When('{word}이 키워드 {string}으로 상품을 검색하면', async (_, __: string, keyword: string) => {
      // 가짜 서버는 목록 조회에 항상 빈 목록을 돌려준다. 키워드가 emptyKeyword일 때만 빈 결과라는 점은 아래에서 확인한다.
      expect(keyword).toBe(emptyKeyword);
      server = mockApi((call: MockApiCall): MockApiReply => {
        if (call.url === '/events') return { status: 202, data: { saved: [], duplicates: [] } };
        return { status: 200, data: { items: [], nextCursor: null } };
      });
      renderWithRoute('/shop', authState);
      fireEvent.change(await screen.findByRole('textbox', { name: '상품 검색' }), {
        target: { value: keyword },
      });
      fireEvent.submit(screen.getByRole('search'));
    });

    Then('조건에 맞는 상품이 없다는 안내가 보인다', async () => {
      expect(
        await screen.findByRole('heading', { name: '조건에 맞는 상품이 없습니다.' }),
      ).toBeInTheDocument();
    });
  });

  /** 마이페이지(주문 내역)를 소비자 C1로 연다. 주문은 GET /virtual-orders로 불러온다. */
  function viewOrderHistory(reply: Parameters<typeof serveOrderHistory>[0]) {
    server = serveOrderHistory(reply);
    renderWithRoute('/my', TEST_AUTH_STATES.consumerComplete);
  }

  Scenario('주문 내역에 주문번호·주문 시각·품목·합계가 보인다', ({ Given, When, Then, And }) => {
    let orders: ReturnType<typeof makeOrder>[] = [];

    Given(
      '소비자 {word}이 {any}에 상품 {word}를 {int}개 산 가상 주문 {word}이 있고',
      (_, __: string, createdAt: string, name: string, quantity: number) => {
        const product = products.find((candidate) => candidate.name === `상품 ${name}`);
        if (!product) throw new Error(`Background에 없는 상품: ${name}`);
        orders = [makeOrder(1, product, quantity, createdAt)];
      },
    );

    When('{word}이 주문 내역 화면을 보면', async () => {
      viewOrderHistory({ orders });
      await screen.findAllByRole('article');
    });

    Then('{word} 카드에 주문번호가 보인다', () => {
      const [card] = screen.getAllByRole('article');
      expect(card).toHaveTextContent(`주문번호 ${orders[0].orderNo}`);
    });

    And('{word} 카드의 주문 시각은 한국 시간 {any}으로 보인다', (_, __: string, time: string) => {
      const [card] = screen.getAllByRole('article');
      // 03:00Z는 한국 시간 12:00이다(UTC+9).
      expect(card.querySelector('time')).toHaveTextContent(time);
    });

    And(
      '{word} 카드에 품목 상품 {word} 수량 {int}와 합계 {any}원이 보인다',
      (_, __: string, name: string, quantity: number, total: string) => {
        const [card] = screen.getAllByRole('article');
        expect(card).toHaveTextContent(`상품 ${name} × ${quantity}`);
        expect(card).toHaveTextContent(formatPrice(parseWon(total)));
      },
    );
  });

  Scenario('주문이 없으면 주문 내역이 없다는 안내가 보인다', ({ Given, When, Then }) => {
    Given('소비자 {word}의 가상 주문이 없고', () => {});

    When('{word}이 주문 내역 화면을 보면', () => {
      viewOrderHistory({ orders: [] });
    });

    Then('주문 내역이 없다는 안내가 보인다', async () => {
      expect(await screen.findByText('아직 주문이 없어요.')).toBeInTheDocument();
    });
  });

  Scenario('주문 내역을 불러오지 못하면 다시 시도할 수 있다', ({ Given, When, Then }) => {
    let reply: 'fail' | undefined;

    Given('주문 내역 조회가 실패하고', () => {
      reply = 'fail';
    });

    When('{word}이 주문 내역 화면을 보면', () => {
      viewOrderHistory(reply ?? { orders: [] });
    });

    Then('다시 시도 버튼이 보인다', async () => {
      expect(await screen.findByRole('button', { name: '다시 시도' })).toBeInTheDocument();
    });
  });

  Scenario('주문이 더 있으면 주문 더 보기 버튼이 보인다', ({ Given, When, Then }) => {
    let orders: ReturnType<typeof makeOrder>[] = [];

    Given('소비자 {word}의 가상 주문이 한 번에 보이는 수보다 많고', () => {
      const [product] = products;
      orders = Array.from({ length: VIRTUAL_ORDERS_PAGE_SIZE }, (_, index) =>
        makeOrder(index + 1, product, 1, '2026-11-05T03:00:00Z'),
      );
    });

    When('{word}이 주문 내역 화면을 보면', async () => {
      viewOrderHistory({ orders, nextCursor: 'next-page' });
      await screen.findAllByRole('article');
    });

    Then('주문 더 보기 버튼이 보인다', () => {
      expect(screen.getByRole('button', { name: '주문 더 보기' })).toBeInTheDocument();
    });
  });
});
