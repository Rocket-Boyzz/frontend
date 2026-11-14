import { describeFeature, loadFeature, type StepTest } from '@amiceli/vitest-cucumber';
import { cleanup, fireEvent, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { expect, vi } from 'vitest';
import { IDEMPOTENCY_KEY_HEADER } from '../api/idempotency';
import type { BehaviorEvent } from '../api/events';
import { VIRTUAL_ORDERS_PAGE_SIZE } from '../api/virtualOrders';
import { clearSession, signIn } from '../auth/session';
import type { AuthState } from '../auth/types';
import { resetCartStoreForTest } from '../cart/cartStore';
import { formatPrice } from '../components/shop/formatPrice';
import { createEventQueueStore } from '../events/eventQueueStore';
import { resetEventTrackerForTest } from '../events/trackEvent';
import { MIDDLE_CATEGORY_IDS } from '../pages/shop/categoryMocks';
import { errorBody, mockApi, type MockApiCall, type MockApiReply } from '../test/mockApi';
import { makeAccessToken } from '../test/accessTokens';
import { renderWithRoute, TEST_AUTH_STATES } from '../test/renderWithRoute';

const feature = await loadFeature('./shopping.feature');

// 키보드·바로 구매 시나리오는 화면을 처음부터 그리고 Tab을 여러 번 눌러 느린 환경에서 기본 5초를 넘기기도 한다.
vi.setConfig({ testTimeout: 30_000 });

type StepDefiner = StepTest['Given'];

/** `.feature`의 상품 이름 → 가짜 서버가 돌려줄 상품. 가격은 Background가 정한다. */
interface TestProduct {
  id: string;
  name: string;
  price: number;
  productType: 'existing' | 'upcoming';
  categoryId: number;
}

const PRODUCT_IDS: Record<string, string> = {
  A: '0b7c6f4e-1d2a-4c3b-9e8f-7a6b5c4d3e2f',
  B: '1c8d7e5f-2e3b-4d4c-8f9a-8b7c6d5e4f30',
  C: '2d9e8f60-3f4c-4e5d-9aab-9c8d7e6f5041',
  T: '3eaf9071-4a5d-4f6e-8bbc-0d9e8f706152',
};

/** `.feature`의 카테고리 이름 → 장보기 분류 칩. M은 밀키트(중분류)로 둔다. */
const CATEGORIES: Record<string, { id: number; chipName: string }> = {
  M: { id: MIDDLE_CATEGORY_IDS.mealKit, chipName: '밀키트' },
};

/** Background 밖에서 만드는 상품(B·C·T)의 가격. 시나리오가 가격을 정하지 않아 임의로 둔다. */
const OTHER_PRODUCT_PRICE = 2000;
const DEFAULT_CATEGORY_ID = 101;
const CONSUMER_ID = 'consumer-1';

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

function toSummary({ id, name, price, productType, categoryId }: TestProduct) {
  return {
    id,
    name,
    price,
    productType,
    categoryId,
    unitLabel: `${name} 500g 1봉`,
    imageUrl: `https://images.test/${id}.png`,
  };
}

function descriptionOf(product: TestProduct) {
  return `${product.name}의 소개문이에요.`;
}

interface ServeShopOptions {
  /** POST /virtual-orders에 차례로 줄 응답. 다 쓰면 201을 만든다. */
  orderReplies?: MockApiReply[];
}

/**
 * 상품 목록·상세 조회·이벤트·가상 주문만 흉내 내는 가짜 서버.
 * 목록은 categoryId 조건이 있으면 그 카테고리 상품만 돌려준다.
 * 가상 주문은 실제 백엔드처럼 요청 수량과 진열 가격으로 합계를 계산해 201로 돌려준다.
 */
function serveShop(products: readonly TestProduct[], { orderReplies = [] }: ServeShopOptions = {}) {
  const replies = [...orderReplies];
  return mockApi((call: MockApiCall): MockApiReply => {
    if (call.url === '/events') return { status: 202, data: { saved: [], duplicates: [] } };
    const [path, query = ''] = call.url.split('?');
    if (path === '/products') {
      const categoryId = new URLSearchParams(query).get('categoryId');
      const listed =
        categoryId === null
          ? products
          : products.filter((product) => product.categoryId === Number(categoryId));
      return { status: 200, data: { items: listed.map(toSummary), nextCursor: null } };
    }
    if (call.url === '/virtual-orders') {
      const next = replies.shift();
      if (next !== undefined) return next;
      const body = call.body as {
        purchasePath: string;
        items: { productId: string; quantity: number }[];
        payLabel: string;
      };
      const items = body.items.map(({ productId, quantity }) => {
        const product = products.find((candidate) => candidate.id === productId);
        if (!product) throw new Error(`없는 상품 주문: ${productId}`);
        return {
          productId,
          productName: product.name,
          presentedPrice: product.price,
          quantity,
          imageUrl: null,
          productStatus: 'listed',
          productType: 'existing',
          priceRating: null,
        };
      });
      return {
        status: 201,
        data: {
          id: '6a1f0c2d-3b4e-4f5a-8b6c-7d8e9f0a1b2c',
          orderNo: 'VO-20261030-0001',
          purchasePath: body.purchasePath,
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
    return { status: 200, data: { ...toSummary(product), description: descriptionOf(product) } };
  });
}

/** 주문 내역 화면(SCR-011)이 부르는 GET /virtual-orders만 흉내 내는 가짜 서버. 첫 쪽만 돌려준다. */
type OrderHistoryReply = { orders: unknown[]; nextCursor?: string } | 'fail';

function serveOrderHistory(reply: OrderHistoryReply) {
  return mockApi((call: MockApiCall): MockApiReply => {
    if (call.url === '/events') return { status: 202, data: { saved: [], duplicates: [] } };
    // 지킨 돈 합계(ROC-339)는 이 시나리오들의 관심사가 아니라 항상 성공으로 답한다(주문 내역 실패 안내와 섞이지 않게).
    if (call.url === '/virtual-orders/summary') {
      return { status: 200, data: { totalAmount: 0, orderCount: 0 } };
    }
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
        imageUrl: null,
        productStatus: 'listed',
        productType: 'existing',
        priceRating: null,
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
    accessToken: makeAccessToken({ role: 'consumer', sub: CONSUMER_ID }),
    profileComplete: true,
    consumer: { id: CONSUMER_ID, nickname: '소비자', ageGroup: '20s', gender: 'female' },
  });
}

const CHECKOUT_DIALOG_NAME = '가상 주문·결제';
const ORDER_COMPLETE_DIALOG_NAME = '가상 주문이 완료됐어요';

function findCheckoutDialog() {
  return screen.findByRole('dialog', { name: CHECKOUT_DIALOG_NAME });
}

/** 결제 모달에서 동의하고 total원 '가상 결제하기'를 누른다. 처리 중에는 결제 버튼이 없으므로 한 번에 한 번만 부른다. */
function agreeAndPay(total: number) {
  const dialog = screen.getByRole('dialog', { name: CHECKOUT_DIALOG_NAME });
  const agreement = within(dialog).getByRole('checkbox', { name: /가상 결제임을 확인했습니다/ });
  if (!(agreement as HTMLInputElement).checked) fireEvent.click(agreement);
  fireEvent.click(
    within(dialog).getByRole('button', { name: `${formatPrice(total)} 가상 결제하기` }),
  );
}

function cartButtonsInHeader() {
  return screen.getAllByRole('button', { name: /^장바구니(, [0-9]+개 담김)?$/ });
}

/** 담기는 모달을 열지 않는다(ROC-258). 장바구니 모달은 헤더(모바일도 공통 모바일 헤더)의 장바구니 버튼으로 연다. 이미 열려 있으면 그대로 쓴다. */
function openCart(): HTMLElement {
  const opened = screen.queryByRole('dialog', { name: '장바구니' });
  if (opened) return opened;
  fireEvent.click(cartButtonsInHeader()[0]);
  return screen.getByRole('dialog', { name: '장바구니' });
}

function sentEvents(calls: readonly MockApiCall[]): BehaviorEvent[] {
  return calls
    .filter((call) => call.url === '/events')
    .flatMap((call) => (call.body as { events: BehaviorEvent[] }).events);
}

describeFeature(feature, ({ AfterEachScenario, Background, Scenario, ScenarioOutline }) => {
  let products: TestProduct[] = [];
  let authState: AuthState = TEST_AUTH_STATES.anonymous;
  let server: ReturnType<typeof mockApi> | undefined;
  /** 상품 상세 화면을 이미 그렸는지. 장바구니·결제 시나리오는 한 화면을 이어서 쓴다. */
  let isDetailRendered = false;
  /** 지금 화면에 그린 상품 상세의 상품. 새로 불러오기·다시 결제처럼 "그 상품"을 가리키는 단계가 앞 단계에서 정한 값을 쓴다. */
  let shownProduct: TestProduct | undefined;
  /** 지금까지 장바구니에 담은 금액. 장바구니 가상 결제 버튼 이름에 쓴다. */
  let cartTotal = 0;
  /** 수량을 바꾸기 직전까지 만들어진 장바구니 담기 이벤트 수. */
  let cartAddCountBeforeChange = 0;
  let orderHistoryReply: OrderHistoryReply = { orders: [] };

  AfterEachScenario(() => {
    cleanup();
    server?.restore();
    server = undefined;
    products = [];
    authState = TEST_AUTH_STATES.anonymous;
    isDetailRendered = false;
    shownProduct = undefined;
    cartTotal = 0;
    cartAddCountBeforeChange = 0;
    orderHistoryReply = { orders: [] };
    resetViewport();
    clearSession();
    resetEventTrackerForTest();
    resetCartStoreForTest();
    window.localStorage.clear();
  });

  Background(({ Given }) => {
    Given('진열 중인 상품 {word}의 가격은 {any}원이다', (_, name: string, price: string) => {
      products.push({
        id: lookup(PRODUCT_IDS, name),
        name: `상품 ${name}`,
        price: parseWon(price),
        productType: 'upcoming',
        categoryId: DEFAULT_CATEGORY_ID,
      });
    });
  });

  function productNamed(name: string): TestProduct {
    const product = products.find((candidate) => candidate.name === `상품 ${name}`);
    if (!product) throw new Error(`Given에서 만들지 않은 상품: ${name}`);
    return product;
  }

  /** Background 밖의 상품(B·C·T)을 진열 중으로 만든다. */
  function addShelfProduct(name: string, overrides: Partial<TestProduct> = {}) {
    products.push({
      id: lookup(PRODUCT_IDS, name),
      name: `상품 ${name}`,
      price: OTHER_PRODUCT_PRICE,
      productType: 'existing',
      categoryId: DEFAULT_CATEGORY_ID,
      ...overrides,
    });
  }

  /** 가짜 서버는 시나리오가 따로 정하지 않았으면 기본으로 연다. */
  function ensureServer() {
    server ??= serveShop(products);
    return server;
  }

  function orderCalls() {
    return (server?.calls ?? []).filter(
      (call) => call.url === '/virtual-orders' && call.method === 'POST',
    );
  }

  /** 화면에 보내진 것과 아직 임시 큐에 있는 것을 합쳐, 지금까지 만들어진 장바구니 담기 이벤트 ID. */
  function cartAddEventIds(): Set<string> {
    const made = [...sentEvents(server?.calls ?? []), ...createEventQueueStore().read(CONSUMER_ID)];
    return new Set(made.filter((event) => event.eventType === 'cart_add').map((event) => event.id));
  }

  /** 상품 상세 화면을 그리고 상품 이름이 보일 때까지 기다린다. 이미 그렸으면 그대로 둔다. */
  async function showProductDetail(product: TestProduct) {
    if (isDetailRendered) return;
    ensureServer();
    renderWithRoute(`/shop/products/${product.id}`, authState);
    isDetailRendered = true;
    shownProduct = product;
    await screen.findByRole('heading', { level: 1, name: product.name });
  }

  async function addToCart(name: string, quantity: number) {
    const product = productNamed(name);
    await showProductDetail(product);
    for (let count = 1; count < quantity; count += 1) {
      fireEvent.click(screen.getAllByRole('button', { name: '수량 늘리기' })[0]);
    }
    fireEvent.click(screen.getAllByRole('button', { name: '장바구니 담기' })[0]);
    cartTotal += product.price * quantity;
  }

  /** 장바구니 모달의 수량 묶음. */
  function cartQuantityGroup(cart: HTMLElement, name: string) {
    return within(cart).queryByRole('group', { name: `상품 ${name} 수량` });
  }

  function readQuantity(group: HTMLElement): number {
    return Number(group.querySelector('output')?.textContent);
  }

  /** 장바구니에서 수량을 target으로 바꾼다. 0이면 수량 1에서 '장바구니에서 빼기'를 눌러 뺀다. */
  function changeCartQuantity(name: string, target: number) {
    cartAddCountBeforeChange = cartAddEventIds().size;
    const cart = openCart();
    const group = cartQuantityGroup(cart, name);
    if (!group) throw new Error(`장바구니에 없는 상품: ${name}`);
    const productName = `상품 ${name}`;
    // 99까지 올릴 때 클릭마다 역할 조회를 하면 느려서, 한 번 찾은 버튼을 계속 누른다(수량이 바뀌어도 같은 요소다).
    const increase = within(cart).getByRole('button', { name: `${productName} 수량 늘리기` });
    while (readQuantity(group) < target) fireEvent.click(increase);
    const stepTo = Math.max(target, 1);
    if (readQuantity(group) > stepTo) {
      const decrease = within(cart).getByRole('button', { name: `${productName} 수량 줄이기` });
      while (readQuantity(group) > stepTo) fireEvent.click(decrease);
    }
    // 수량 1에서 줄이기는 '장바구니에서 빼기'가 되어 상품이 빠진다.
    if (target === 0) {
      fireEvent.click(
        within(cart).getByRole('button', { name: `${productName} 장바구니에서 빼기` }),
      );
    }
  }

  function expectCartHas(name: string, quantity: number) {
    const group = cartQuantityGroup(openCart(), name);
    expect(group).not.toBeNull();
    expect(readQuantity(group as HTMLElement)).toBe(quantity);
  }

  /** 페이지를 새로 불러온 것처럼 화면과 메모리 사본은 지우고, 로그인은 복원하며 저장소는 남긴다. */
  async function reloadPage() {
    const product = shownProduct;
    if (!product) throw new Error('새로 불러올 상품 상세 화면이 없다');
    cleanup();
    resetCartStoreForTest();
    clearSession();
    signInSessionAsConsumer();
    isDetailRendered = false;
    await showProductDetail(product);
  }

  /** `소비자 {word}이 로그인해 있고`. 소비자 이름(C1)은 시나리오 안에서 구분용이라 로그인 상태만 정한다. */
  function defineConsumerLoginStep(step: StepDefiner) {
    step('소비자 {word}이 로그인해 있고', () => {
      authState = TEST_AUTH_STATES.consumerComplete;
      signInSessionAsConsumer();
    });
  }

  /** `{word}이 상품 {word}를 {int}개 바로 구매하면`. 바로 구매는 상세 화면에서 수량을 고르고 결제 모달에서 결제한다. */
  function defineBuyNowWhen(step: StepDefiner) {
    step(
      '{word}이 상품 {word}를 {int}개 바로 구매하면',
      async (_, __: string, name: string, quantity: number) => {
        const product = productNamed(name);
        await showProductDetail(product);
        for (let count = 1; count < quantity; count += 1) {
          fireEvent.click(screen.getAllByRole('button', { name: '수량 늘리기' })[0]);
        }
        fireEvent.click(screen.getByRole('button', { name: '바로 구매' }));
        agreeAndPay(product.price * quantity);
      },
    );
  }

  /** `주문 완료 화면에 실제 지출 {int}원이 보인다`. 가상 결제임을 알리는 안내까지 확인한다. */
  function defineSpentOnCompleteScreenThen(step: StepDefiner) {
    step('주문 완료 화면에 실제 지출 {int}원이 보인다', async (_, amount: number) => {
      const complete = await screen.findByRole('dialog', { name: ORDER_COMPLETE_DIALOG_NAME });
      // 값 칸만 정확히 본다. 부분 일치면 0원이 6,000원에도 맞는다.
      const spent = within(complete).getByText('실제로 나간 돈').nextElementSibling;
      expect(spent?.textContent?.trim()).toBe(formatPrice(amount));
      expect(within(complete).getByText('실제로 결제되거나 배송되지 않아요.')).toBeInTheDocument();
    });
  }

  /** `{word}이 상품 {word}를 {int}개 장바구니에 담았고`·`담으면`. */
  function defineAddToCartStep(step: StepDefiner, text: string) {
    step(text, async (_, __: string, name: string, quantity: number) => {
      await addToCart(name, quantity);
    });
  }

  /** `장바구니 담기 이벤트를 더 보내지 않는다`. 수량을 바꾸기 전까지 만든 이벤트 수에서 늘지 않았는지 본다. */
  function defineNoMoreCartAddEventsThen(step: StepDefiner) {
    step('장바구니 담기 이벤트를 더 보내지 않는다', () => {
      expect(cartAddEventIds().size).toBe(cartAddCountBeforeChange);
    });
  }

  /** `{word}이 주문 내역 화면을 보면`. 주문은 GET /virtual-orders로 불러오므로 기다리지 않고 Then이 기다린다. */
  function defineViewOrderHistoryWhen(step: StepDefiner) {
    step('{word}이 주문 내역 화면을 보면', () => {
      server = serveOrderHistory(orderHistoryReply);
      renderWithRoute('/my', TEST_AUTH_STATES.consumerComplete);
    });
  }

  Scenario(
    '가상 구매를 완료하면 주문 완료 화면에 실제 지출 0원이 보인다',
    ({ Given, When, Then }) => {
      defineConsumerLoginStep(Given);
      defineBuyNowWhen(When);
      defineSpentOnCompleteScreenThen(Then);
    },
  );

  Scenario('360px 화면에서 장보기부터 가상 결제까지 끝낼 수 있다', ({ Given, And, When, Then }) => {
    defineConsumerLoginStep(Given);

    // jsdom은 CSS를 계산하지 않아 배치·가로 스크롤은 확인하지 않는다(탐색 테스트 기록, 시나리오 메모).
    // 여기서는 앱이 JS로 보는 폭 조건(matchMedia)을 모바일로 만든 상태에서 흐름이 끝까지 가는지만 본다.
    And('화면 너비가 {int}px이고', (_, width: number) => {
      setViewportWidth(width);
    });

    defineBuyNowWhen(When);
    defineSpentOnCompleteScreenThen(Then);
  });

  // 장바구니·결제는 상세 화면 위에 뜨는 모달이라(SCR-008·009) 모달 안에서만 찾고, 나머지는 화면 전체에서 찾는다.
  ScenarioOutline(
    '장보기 흐름 화면의 입력과 버튼에는 모두 접근 가능한 이름이 있다',
    ({ Given, When, Then }, variables) => {
      let root: HTMLElement = document.body;

      defineConsumerLoginStep(Given);

      When('{word}이 <화면>을 보면', async () => {
        ensureServer();
        const screenName = variables['화면'];
        const [product] = products;
        if (screenName === '장보기 화면') {
          renderWithRoute('/shop', authState);
          await screen.findByText(product.name);
          return;
        }
        await showProductDetail(product);
        if (screenName === '상품 A 상세 화면') return;
        if (screenName === '장바구니 화면') {
          // 담기는 모달을 열지 않는다(ROC-258). 담은 뒤 헤더의 장바구니 버튼으로 연다.
          fireEvent.click(screen.getByRole('button', { name: '장바구니 담기' }));
          root = openCart();
          return;
        }
        if (screenName === '가상 주문·결제 화면') {
          fireEvent.click(screen.getByRole('button', { name: '바로 구매' }));
          root = screen.getByRole('dialog', { name: CHECKOUT_DIALOG_NAME });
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
    defineConsumerLoginStep(Given);

    // 마우스 클릭 대신 user-event로 Tab 이동과 Enter·Space를 실제 키 입력처럼 보낸다(포커스·키 이벤트·클릭 변환 포함).
    // delay: null은 동작마다 기다리는 시간을 없앤다. Tab을 수십 번 누르므로 이 대기가 쌓이면 5초를 넘긴다.
    When(
      '{word}이 키보드만으로 상품 {word}를 {int}개 바로 구매하면',
      async (_, __: string, name: string, quantity: number) => {
        const product = productNamed(name);
        if (quantity !== 1) throw new Error('키보드 흐름은 수량을 바꾸지 않는 1개만 다룬다');
        const user = userEvent.setup({ delay: null });
        await showProductDetail(product);

        await tabTo(user, screen.getByRole('button', { name: '바로 구매' }));
        await user.keyboard('{Enter}');
        const dialog = screen.getByRole('dialog', { name: CHECKOUT_DIALOG_NAME });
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

    defineSpentOnCompleteScreenThen(Then);
  });

  Scenario(
    '장보기 상품 목록에 기존 상품과 테스트 상품이 함께 나온다',
    ({ Given, And, When, Then }) => {
      // 기존 상품(existing)과 테스트 상품(upcoming)은 응답의 productType만 다르고 화면은 구분하지 않는다.
      Given(
        '진열 중인 기존 상품 {word}와 진열 중인 테스트 상품 {word}가 같은 카테고리에 있고',
        (_, existingName: string, upcomingName: string) => {
          addShelfProduct(existingName, { productType: 'existing' });
          addShelfProduct(upcomingName, { productType: 'upcoming' });
        },
      );

      defineConsumerLoginStep(And);

      When('{word}이 장보기 상품 목록을 보면', async () => {
        ensureServer();
        renderWithRoute('/shop', authState);
        await screen.findByRole('link', { name: /상품 B/ });
      });

      Then('목록에 상품 {word}와 상품 {word}가 모두 있다', (_, first: string, second: string) => {
        for (const name of [first, second]) {
          expect(screen.getByRole('link', { name: new RegExp(`상품 ${name}`) })).toHaveAttribute(
            'href',
            `/shop/products/${productNamed(name).id}`,
          );
        }
      });
    },
  );

  Scenario(
    '장보기에서 카테고리를 고르면 그 카테고리 검색 결과가 보인다',
    ({ Given, And, When, Then }) => {
      /** 장보기 목록에 보이는 상품 카드의 상품 ID(주소 끝). */
      function listedProductIds(): string[] {
        return screen
          .queryAllByRole('link')
          .map((link) => link.getAttribute('href') ?? '')
          .filter((href) => href.startsWith('/shop/products/'))
          .map((href) => href.slice('/shop/products/'.length));
      }

      Given(
        '카테고리 {word}의 검색 결과가 상품 {word}와 {word}이고',
        (_, category: string, first: string, second: string) => {
          const { id } = lookup(CATEGORIES, category);
          addShelfProduct(first, { categoryId: id });
          addShelfProduct(second, { categoryId: id });
        },
      );

      defineConsumerLoginStep(And);

      When(
        '{word}이 장보기에서 카테고리 {word}을 고르면',
        async (_, __: string, category: string) => {
          ensureServer();
          renderWithRoute('/shop', authState);
          // 고르기 전에는 카테고리 조건 없이 모든 상품이 보인다(고른 뒤 줄어드는지 보려는 출발점).
          await waitFor(() => expect(listedProductIds()).toHaveLength(products.length));
          const chips = within(screen.getByRole('group', { name: '분류' }));
          fireEvent.click(
            chips.getByRole('button', { name: lookup(CATEGORIES, category).chipName }),
          );
        },
      );

      Then('상품 {word}와 {word}만 보인다', async (_, first: string, second: string) => {
        await waitFor(() =>
          expect(listedProductIds()).toEqual([productNamed(first).id, productNamed(second).id]),
        );
      });
    },
  );

  Scenario('검색 결과가 없으면 결과 없음 안내가 보인다', ({ Given, And, When, Then }) => {
    let emptyKeyword = '';

    Given('키워드 {string}의 검색 결과가 없고', (_, keyword: string) => {
      emptyKeyword = keyword;
    });

    defineConsumerLoginStep(And);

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

  Scenario(
    '상품 상세 화면에 상품명·가격·용량/구성·소개문·대표 이미지가 보인다',
    ({ Given, When, Then }) => {
      defineConsumerLoginStep(Given);

      When('{word}이 상품 {word} 상세 화면을 보면', async (_, __: string, name: string) => {
        await showProductDetail(productNamed(name));
      });

      Then(
        '상품 {word}의 상품명, 가격 {any}원, 용량/구성, 소개문, 대표 이미지가 보인다',
        (_, name: string, price: string) => {
          const product = productNamed(name);
          expect(screen.getByRole('heading', { level: 1, name: product.name })).toBeInTheDocument();
          // 데스크톱 정보 영역과 모바일 하단 바가 같은 값을 따로 그린다.
          expect(screen.getAllByText(formatPrice(parseWon(price))).length).toBeGreaterThan(0);
          expect(screen.getAllByText('용량·구성').length).toBeGreaterThan(0);
          expect(screen.getAllByText(toSummary(product).unitLabel).length).toBeGreaterThan(0);
          expect(screen.getAllByText(descriptionOf(product)).length).toBeGreaterThan(0);
          const images = screen.getAllByRole('img', { name: product.name });
          expect(images[0]).toHaveAttribute('src', toSummary(product).imageUrl);
        },
      );
    },
  );

  Scenario('상품을 장바구니에 담으면 장바구니에 담은 수량이 보인다', ({ Given, When, Then }) => {
    defineConsumerLoginStep(Given);
    defineAddToCartStep(When, '{word}이 상품 {word}를 {int}개 장바구니에 담으면');

    Then('장바구니에 상품 {word} 수량 {int}가 보인다', (_, name: string, quantity: number) => {
      expectCartHas(name, quantity);
    });
  });

  Scenario(
    '장바구니에 담은 상품은 페이지를 새로 불러와도 남아 있다',
    ({ Given, And, When, Then }) => {
      defineConsumerLoginStep(Given);
      defineAddToCartStep(And, '{word}이 상품 {word}를 {int}개 장바구니에 담았고');

      // 장바구니는 브라우저(localStorage)에만 있고, 새로 불러오면 메모리 사본이 사라진다.
      When('{word}이 페이지를 새로 불러오면', async () => {
        await reloadPage();
      });

      Then('장바구니에 상품 {word} 수량 {int}가 보인다', (_, name: string, quantity: number) => {
        expectCartHas(name, quantity);
      });
    },
  );

  Scenario(
    '상품을 장바구니에 담으면 장바구니 담기 이벤트를 한 번 보낸다',
    ({ Given, When, Then }) => {
      defineConsumerLoginStep(Given);
      defineAddToCartStep(When, '{word}이 상품 {word}를 {int}개 장바구니에 담으면');

      Then('상품 {word}의 장바구니 담기 이벤트를 한 번 보낸다', async (_, name: string) => {
        const product = productNamed(name);
        const cartAdds = () =>
          sentEvents(server?.calls ?? []).filter((event) => event.eventType === 'cart_add');
        // 이벤트는 1초 동안 모아서 한 요청으로 보낸다(BATCH_DELAY_MS).
        await waitFor(() => expect(cartAdds()).toHaveLength(1), { timeout: 3000 });
        expect(cartAdds()[0]).toMatchObject({
          productId: product.id,
          presentedPrice: product.price,
        });
        // 수량 2를 한 번에 담아도 이벤트는 1건이다.
        expect(cartAddEventIds().size).toBe(1);
      });
    },
  );

  ScenarioOutline(
    '장바구니에서 수량을 바꾸면 바꾼 수량이 남는다',
    ({ Given, And, When, Then }, variables) => {
      defineConsumerLoginStep(Given);
      defineAddToCartStep(And, '{word}이 상품 {word}를 {int}개 장바구니에 담았고');

      When(
        '{word}이 장바구니에서 상품 {word} 수량을 <바꾼 수량>으로 바꾸면',
        (_, __: string, name: string) => {
          changeCartQuantity(name, Number(variables['바꾼 수량']));
        },
      );

      Then('장바구니에 상품 {word} 수량 <바꾼 수량>이 보인다', (_, name: string) => {
        expectCartHas(name, Number(variables['바꾼 수량']));
      });

      defineNoMoreCartAddEventsThen(And);
    },
  );

  Scenario('장바구니에서 수량을 0으로 줄이면 그 상품이 빠진다', ({ Given, And, When, Then }) => {
    defineConsumerLoginStep(Given);
    defineAddToCartStep(And, '{word}이 상품 {word}를 {int}개 장바구니에 담았고');

    When(
      '{word}이 장바구니에서 상품 {word} 수량을 {int}으로 바꾸면',
      (_, __: string, name: string, quantity: number) => {
        changeCartQuantity(name, quantity);
      },
    );

    Then('장바구니에 상품 {word}가 없다', (_, name: string) => {
      const cart = openCart();
      expect(cartQuantityGroup(cart, name)).toBeNull();
      expect(within(cart).getByText('장바구니가 비어 있습니다.')).toBeInTheDocument();
    });

    defineNoMoreCartAddEventsThen(And);
  });

  Scenario(
    '장바구니에서 가상 결제하면 주문 완료 화면에 실제 지출 0원이 보인다',
    ({ Given, And, When, Then }) => {
      defineConsumerLoginStep(Given);
      defineAddToCartStep(And, '{word}이 상품 {word}를 {int}개 장바구니에 담았고');

      When('{word}이 장바구니에서 가상 결제하면', () => {
        const cart = openCart();
        fireEvent.click(within(cart).getByRole('button', { name: /가상 결제하기$/ }));
        agreeAndPay(cartTotal);
      });

      defineSpentOnCompleteScreenThen(Then);
    },
  );

  Scenario(
    '가상 결제가 실패해 다시 결제하면 같은 Idempotency-Key로 다시 보낸다',
    ({ Given, And, When, Then }) => {
      defineConsumerLoginStep(Given);

      And(
        '{word}의 상품 {word} 바로 구매 요청이 네트워크 오류로 실패했고',
        async (_, __: string, name: string) => {
          const product = productNamed(name);
          // 첫 주문 요청만 응답 없이 끊긴다. 결과를 모르는 실패라 결제 화면에 남는다.
          server = serveShop(products, { orderReplies: ['network-error'] });
          await showProductDetail(product);
          fireEvent.click(screen.getByRole('button', { name: '바로 구매' }));
          agreeAndPay(product.price);
          // 처리 중 상자가 걷힌 뒤 다시 나타난 결제 화면의 오류 안내를 기다린다.
          await within(await findCheckoutDialog()).findByRole('alert');
          expect(orderCalls()).toHaveLength(1);
        },
      );

      When('{word}이 결제 화면에서 다시 가상 결제하면', () => {
        if (!shownProduct) throw new Error('다시 결제할 상품 상세 화면이 없다');
        agreeAndPay(shownProduct.price);
      });

      Then('다시 보낸 주문 요청의 Idempotency-Key는 처음 요청과 같다', async () => {
        await waitFor(() => expect(orderCalls()).toHaveLength(2));
        const [first, second] = orderCalls();
        const firstKey = first.headers.get(IDEMPOTENCY_KEY_HEADER);
        expect(firstKey).toEqual(expect.any(String));
        expect(second.headers.get(IDEMPOTENCY_KEY_HEADER)).toBe(firstKey);
        // 같은 키로는 같은 주문 내용을 보낸다.
        expect(second.body).toEqual(first.body);
      });
    },
  );

  Scenario('주문 내역에 주문번호·주문 시각·품목·합계가 보인다', ({ Given, When, Then, And }) => {
    let orders: ReturnType<typeof makeOrder>[] = [];

    Given(
      '소비자 {word}이 {any}에 상품 {word}를 {int}개 산 가상 주문 {word}이 있고',
      (_, __: string, createdAt: string, name: string, quantity: number) => {
        orders = [makeOrder(1, productNamed(name), quantity, createdAt)];
        orderHistoryReply = { orders };
      },
    );

    defineViewOrderHistoryWhen(When);

    Then('{word} 카드에 주문번호가 보인다', async () => {
      const [card] = await screen.findAllByRole('article');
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
        // 도착한 주문은 배송 완료 모습이라 품목이 상품 줄이다: 이름, "개당 가격 × 수량개"(ROC-296, 공통 ADR-071).
        expect(card).toHaveTextContent(`상품 ${name}`);
        expect(card).toHaveTextContent(`× ${quantity}개`);
        expect(card).toHaveTextContent(formatPrice(parseWon(total)));
      },
    );
  });

  Scenario('주문이 없으면 주문 내역이 없다는 안내가 보인다', ({ Given, When, Then }) => {
    Given('소비자 {word}의 가상 주문이 없고', () => {
      orderHistoryReply = { orders: [] };
    });

    defineViewOrderHistoryWhen(When);

    Then('주문 내역이 없다는 안내가 보인다', async () => {
      expect(await screen.findByText('아직 주문이 없어요.')).toBeInTheDocument();
    });
  });

  Scenario('주문 내역을 불러오지 못하면 다시 시도할 수 있다', ({ Given, When, Then }) => {
    Given('주문 내역 조회가 실패하고', () => {
      orderHistoryReply = 'fail';
    });

    defineViewOrderHistoryWhen(When);

    Then('다시 시도 버튼이 보인다', async () => {
      expect(await screen.findByRole('button', { name: '다시 시도' })).toBeInTheDocument();
    });
  });

  Scenario('주문이 더 있으면 주문 더 보기 버튼이 보인다', ({ Given, When, Then }) => {
    Given('소비자 {word}의 가상 주문이 한 번에 보이는 수보다 많고', () => {
      const [product] = products;
      orderHistoryReply = {
        orders: Array.from({ length: VIRTUAL_ORDERS_PAGE_SIZE }, (_, index) =>
          makeOrder(index + 1, product, 1, '2026-11-05T03:00:00Z'),
        ),
        nextCursor: 'next-page',
      };
    });

    defineViewOrderHistoryWhen(When);

    Then('주문 더 보기 버튼이 보인다', async () => {
      await screen.findAllByRole('article');
      expect(screen.getByRole('button', { name: '주문 더 보기' })).toBeInTheDocument();
    });
  });
});
