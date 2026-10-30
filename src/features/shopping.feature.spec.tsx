import { describeFeature, loadFeature } from '@amiceli/vitest-cucumber';
import { cleanup, fireEvent, screen, within } from '@testing-library/react';
import { expect } from 'vitest';
import type { AuthState } from '../auth/types';
import { formatPrice } from '../components/shop/formatPrice';
import { errorBody, mockApi, type MockApiCall, type MockApiReply } from '../test/mockApi';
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

describeFeature(feature, ({ AfterEachScenario, Background, Scenario }) => {
  let products: TestProduct[] = [];
  let authState: AuthState = TEST_AUTH_STATES.anonymous;
  let server: ReturnType<typeof mockApi> | undefined;

  AfterEachScenario(() => {
    cleanup();
    server?.restore();
    server = undefined;
    products = [];
    authState = TEST_AUTH_STATES.anonymous;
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
});
