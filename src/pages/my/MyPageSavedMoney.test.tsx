import { act, fireEvent, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { VIRTUAL_ORDERS_QUERY_KEY } from '../../api/virtualOrders';
import { clearSession, sessionAuthSource, signIn } from '../../auth/session';
import { errorBody, mockApi, type MockApiReply } from '../../test/mockApi';
import { createTestQueryClient, renderWithRouteSource } from '../../test/renderWithRoute';
import { renderInRouter } from '../../test/renderInRouter';
import { MyPage } from './MyPage';

/*
 * 마이페이지(SCR-011)의 지킨 돈 카드(ROC-339, 공통 ADR-077 제안, Figma 933:8254·933:8364·933:8467).
 * TC 시나리오 없음: ROC-339 — 마이페이지에 서버가 준 가상 결제 누적 합계(지킨 돈)가 보이고, 가상 주문이 완료되면 값이 다시 조회되며, 합계 오류가 주문 내역을 막지 않는다.
 */

const CONSUMER = { id: 'u-1', nickname: '장보는곰', ageGroup: '20대', gender: '여' };

const ORDER = {
  id: '6a1f0c2d-3b4e-4f5a-8b6c-7d8e9f000001',
  orderNo: '20261105-000001',
  purchasePath: 'direct',
  // 합계 카드는 서버 합계만 쓴다. 목록의 금액(3,000원)을 더해 만들지 않는다는 것을 합계와 다른 값으로 확인한다.
  totalAmount: 3000,
  payLabel: '새벽카드',
  items: [
    {
      productId: '0b7c6f4e-1d2a-4c3b-9e8f-7a6b5c4d3e2f',
      productName: '콜라',
      presentedPrice: 3000,
      quantity: 1,
      imageUrl: null,
      productStatus: 'listed',
      productType: 'existing',
      priceRating: null,
    },
  ],
  createdAt: '2026-11-05T03:00:00Z',
};

let server: ReturnType<typeof mockApi> | undefined;

/** 주문 목록과 합계를 따로 응답한다. summary가 함수면 호출 때마다 새로 정한다. */
function serve({
  orders = [ORDER],
  summary,
}: {
  orders?: unknown[];
  summary: MockApiReply | (() => MockApiReply);
}) {
  server?.restore();
  server = mockApi((call) => {
    if (call.url === '/virtual-orders/summary') {
      return typeof summary === 'function' ? summary() : summary;
    }
    if (call.url.startsWith('/virtual-orders')) {
      return { status: 200, data: { items: orders, nextCursor: null } };
    }
    return { status: 202, data: { saved: [], duplicates: [] } };
  });
}

function summaryCalls() {
  return server?.calls.filter((call) => call.url === '/virtual-orders/summary') ?? [];
}

beforeEach(() => {
  clearSession();
  signIn({ role: 'consumer', accessToken: 'access-u', profileComplete: true, consumer: CONSUMER });
});

afterEach(() => {
  server?.restore();
  server = undefined;
  clearSession();
});

function savedMoneyCard() {
  return screen.getByRole('region', { name: '지킨 돈' });
}

describe('MyPageContainer 지킨 돈(ROC-339, GET /virtual-orders/summary)', () => {
  it('ROC-339: 서버 합계를 보여 준다(주문 목록 금액을 더하지 않는다)', async () => {
    serve({ summary: { status: 200, data: { totalAmount: 16900, orderCount: 2 } } });

    renderWithRouteSource('/my', sessionAuthSource);

    expect(
      await within(await screen.findByRole('region', { name: '지킨 돈' })).findByText('16,900원'),
    ).toBeInTheDocument();
    expect(savedMoneyCard()).toHaveTextContent('가상 주문 2건 · 실제로 나간 돈은 0원이에요.');
    // 목록에는 3,000원짜리 주문 한 건뿐이지만 카드는 서버 합계(16,900원·2건)를 그대로 쓴다.
    expect(await screen.findAllByRole('article')).toHaveLength(1);
    expect(summaryCalls()).toHaveLength(1);
  });

  it('ROC-339: 불러오는 동안 금액 자리표시를 보이고, 끝나면 금액으로 바뀐다', async () => {
    serve({ summary: { status: 200, delayMs: 20, data: { totalAmount: 500, orderCount: 1 } } });

    renderWithRouteSource('/my', sessionAuthSource);

    expect(savedMoneyCard()).toHaveAttribute('aria-busy', 'true');
    expect(savedMoneyCard()).not.toHaveTextContent('원');
    expect(await within(savedMoneyCard()).findByText('500원')).toBeInTheDocument();
    expect(savedMoneyCard()).not.toHaveAttribute('aria-busy');
  });

  it('ROC-339: 주문이 없으면 0원(기본 글자색)과 "가상 주문 0건"을 보여 준다', async () => {
    serve({ orders: [], summary: { status: 200, data: { totalAmount: 0, orderCount: 0 } } });

    renderWithRouteSource('/my', sessionAuthSource);

    const amount = await within(await screen.findByRole('region', { name: '지킨 돈' })).findByText(
      '0원',
    );
    expect(amount).toHaveClass('text-fg');
    expect(savedMoneyCard()).toHaveTextContent('가상 주문 0건 · 실제로 나간 돈은 0원이에요.');
  });

  it('ROC-339: 합계 조회가 실패해도 오류는 카드 안에만 보이고 주문 내역은 그대로 보인다', async () => {
    serve({
      summary: { status: 500, data: errorBody('INTERNAL_ERROR', '서버 오류가 났어요.') },
    });

    renderWithRouteSource('/my', sessionAuthSource);

    expect(await screen.findAllByRole('article')).toHaveLength(1);
    const alert = await within(savedMoneyCard()).findByRole('alert');
    expect(alert).toHaveTextContent('지킨 돈을 불러오지 못했어요');
    // 오류 안내가 카드 밖(주문 내역 영역)에는 없다.
    expect(screen.getAllByRole('alert')).toHaveLength(1);
    expect(screen.queryByText(/주문 내역을 불러오지 못했어요/)).not.toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 2, name: '가상 주문 내역' })).toBeInTheDocument();
  });

  it('ROC-339: 응답 모양이 다르면 오류로 다루고, 다시 시도하면 합계를 다시 조회한다', async () => {
    let isBroken = true;
    serve({
      summary: () =>
        isBroken
          ? { status: 200, data: { totalAmount: 'x' } }
          : { status: 200, data: { totalAmount: 700, orderCount: 1 } },
    });

    renderWithRouteSource('/my', sessionAuthSource);

    await within(await screen.findByRole('region', { name: '지킨 돈' })).findByRole('alert');
    isBroken = false;
    fireEvent.click(within(savedMoneyCard()).getByRole('button', { name: '다시 시도' }));

    expect(await within(savedMoneyCard()).findByText('700원')).toBeInTheDocument();
    expect(summaryCalls()).toHaveLength(2);
  });

  it('ROC-339: 가상 주문이 완료돼 주문 쿼리가 무효화되면 합계를 다시 조회해 값이 바뀐다', async () => {
    let total = 3000;
    serve({
      summary: () => ({ status: 200, data: { totalAmount: total, orderCount: total / 3000 } }),
    });
    const queryClient = createTestQueryClient();

    renderWithRouteSource('/my', sessionAuthSource, { queryClient });

    expect(
      await within(await screen.findByRole('region', { name: '지킨 돈' })).findByText('3,000원'),
    ).toBeInTheDocument();

    // 주문 완료(바로 구매·장바구니 결제)는 VIRTUAL_ORDERS_QUERY_KEY 뿌리를 무효화한다.
    total = 9000;
    await act(async () => {
      await queryClient.invalidateQueries({ queryKey: VIRTUAL_ORDERS_QUERY_KEY });
    });

    await waitFor(() => expect(savedMoneyCard()).toHaveTextContent('9,000원'));
    expect(savedMoneyCard()).toHaveTextContent('가상 주문 3건');
  });
});

describe('MyPage 지킨 돈 카드 배치(ROC-339, Figma 933:8254·933:8364)', () => {
  it('ROC-339: 프로필 카드 바로 뒤, "가상 주문 내역" 앞에 두고 한 묶음(데스크톱 1:1 두 칸)으로 감싼다', () => {
    renderInRouter(
      <MyPage
        profile={{ nickname: '장보는곰' }}
        orders={[]}
        savedMoney={{ summary: { totalAmount: 16900, orderCount: 2 } }}
      />,
    );

    const profile = screen.getByRole('region', { name: '내 정보' });
    const saved = savedMoneyCard();
    const heading = screen.getByRole('heading', { level: 2, name: '가상 주문 내역' });
    expect(profile.compareDocumentPosition(saved) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(saved.compareDocumentPosition(heading) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(profile.parentElement).toBe(saved.parentElement);
    expect(profile.parentElement).toHaveClass('grid', 'xl:grid-cols-2');
  });

  it('ROC-339: savedMoney를 넘기지 않으면 카드를 그리지 않는다', () => {
    renderInRouter(<MyPage profile={{ nickname: '장보는곰' }} orders={[]} />);

    expect(screen.queryByRole('region', { name: '지킨 돈' })).not.toBeInTheDocument();
  });
});
