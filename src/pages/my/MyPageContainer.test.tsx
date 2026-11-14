import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { VIRTUAL_ORDERS_PAGE_SIZE } from '../../api/virtualOrders';
import {
  clearLoginProvider,
  registerLoginProviderCleanup,
  saveLoginProvider,
} from '../../auth/loginMethod';
import { clearSession, sessionAuthSource, signIn } from '../../auth/session';
import { errorBody, mockApi, type MockApiReply } from '../../test/mockApi';
import { renderWithRouteSource } from '../../test/renderWithRoute';

const CONSUMER = { id: 'u-1', nickname: '장보는곰', ageGroup: '20대', gender: '여' };

let server: ReturnType<typeof mockApi> | undefined;

/** 번호 index(1부터)로 만든 주문. 번호가 클수록 최신이다. */
function makeOrder(index: number) {
  const serial = String(index).padStart(6, '0');
  return {
    id: `6a1f0c2d-3b4e-4f5a-8b6c-7d8e9f${serial}`,
    orderNo: `20261105-${serial}`,
    purchasePath: index % 2 === 0 ? 'cart' : 'direct',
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
}

/** GET /virtual-orders만 흉내 낸다. handler는 요청의 cursor(첫 쪽은 null)를 받아 응답을 정한다. */
function serveOrders(handler: (cursor: string | null) => MockApiReply) {
  server?.restore();
  server = mockApi((call) => {
    // 지킨 돈 합계(ROC-339)는 MyPageSavedMoney.test.tsx가 확인한다. 여기서는 항상 성공으로 답해 주문 내역 오류와 섞이지 않게 한다.
    if (call.url === '/virtual-orders/summary') {
      return { status: 200, data: { totalAmount: 0, orderCount: 0 } };
    }
    if (call.url.startsWith('/virtual-orders')) {
      return handler(new URL(call.url, 'http://x').searchParams.get('cursor'));
    }
    return { status: 202, data: { saved: [], duplicates: [] } };
  });
}

function orderRequests() {
  return (
    server?.calls.filter(
      (call) => call.url.startsWith('/virtual-orders') && call.url !== '/virtual-orders/summary',
    ) ?? []
  );
}

beforeEach(() => {
  serveOrders(() => ({ status: 200, data: { items: [], nextCursor: null } }));
  clearSession();
  signIn({ role: 'consumer', accessToken: 'access-u', profileComplete: true, consumer: CONSUMER });
});

afterEach(() => {
  server?.restore();
  server = undefined;
  clearSession();
  clearLoginProvider();
});

describe('MyPageContainer 프로필 카드(ROC-39)', () => {
  it('세션의 닉네임·연령대·성별과 기억한 로그인 방식을 보여 준다', () => {
    saveLoginProvider('kakao');

    renderWithRouteSource('/my', sessionAuthSource);

    const profile = screen.getByRole('region', { name: '내 정보' });
    expect(profile).toHaveTextContent('장보는곰 님');
    expect(profile).toHaveTextContent('20대 · 여 · 카카오 로그인');
  });

  it.each([
    ['naver', '네이버 로그인'],
    ['google', 'Google 로그인'],
  ] as const)('%s로 로그인했으면 "%s"을 보여 준다', (provider, label) => {
    saveLoginProvider(provider);

    renderWithRouteSource('/my', sessionAuthSource);

    expect(screen.getByRole('region', { name: '내 정보' })).toHaveTextContent(
      `20대 · 여 · ${label}`,
    );
  });

  it('기억한 값이 없으면(이 기능 전에 로그인한 사용자) 로그인 방식 항목을 빼고 보여 준다', () => {
    renderWithRouteSource('/my', sessionAuthSource);

    const profile = screen.getByRole('region', { name: '내 정보' });
    expect(profile).toHaveTextContent('20대 · 여');
    expect(profile).not.toHaveTextContent('로그인');
    expect(profile).not.toHaveTextContent('·  ');
  });

  it('로그아웃으로 세션이 끝나면 기억한 값을 지워 다음 사용자에게 보이지 않는다', () => {
    const unregister = registerLoginProviderCleanup();
    saveLoginProvider('kakao');

    clearSession({ role: 'consumer', reason: 'logout' });
    unregister();
    signIn({
      role: 'consumer',
      accessToken: 'access-v',
      profileComplete: true,
      consumer: CONSUMER,
    });
    renderWithRouteSource('/my', sessionAuthSource);

    expect(screen.getByRole('region', { name: '내 정보' })).not.toHaveTextContent('카카오 로그인');
  });
});

describe('MyPageContainer 주문 내역(ROC-40, GET /virtual-orders)', () => {
  it('ROC-40: 불러오는 동안 자리표시를 보이고, 받은 주문을 응답 순서 그대로(바로 구매·장바구니 구매 모두) 보여 준다', async () => {
    serveOrders(() => ({
      status: 200,
      delayMs: 10,
      data: { items: [makeOrder(3), makeOrder(2), makeOrder(1)], nextCursor: null },
    }));

    renderWithRouteSource('/my', sessionAuthSource);

    expect(screen.getByText('주문 내역을 불러오는 중')).toBeInTheDocument();
    const cards = await screen.findAllByRole('article');
    expect(cards.map((card) => card.querySelector('h3')?.textContent)).toEqual([
      '주문번호 20261105-000003',
      '주문번호 20261105-000002',
      '주문번호 20261105-000001',
    ]);
    expect(screen.getByText('3건')).toBeInTheDocument();
  });

  it('ROC-40: 첫 조회는 GET으로 size=20만 보낸다', async () => {
    renderWithRouteSource('/my', sessionAuthSource);
    await screen.findByText('아직 주문이 없어요.');

    expect(orderRequests()).toMatchObject([
      { method: 'GET', url: `/virtual-orders?size=${VIRTUAL_ORDERS_PAGE_SIZE}` },
    ]);
  });

  it('ROC-40: 주문이 없으면 빈 상태를 보인다', async () => {
    renderWithRouteSource('/my', sessionAuthSource);

    expect(await screen.findByText('아직 주문이 없어요.')).toBeInTheDocument();
    expect(screen.queryByText('주문 더 보기')).not.toBeInTheDocument();
  });

  it('ROC-40: 조회에 실패하면 서버 message와 다시 시도를 보이고, 다시 시도하면 목록을 불러온다', async () => {
    let shouldFail = true;
    serveOrders(() =>
      shouldFail
        ? { status: 403, data: errorBody('ACCOUNT_WITHDRAWN', '탈퇴한 계정이에요.') }
        : { status: 200, data: { items: [makeOrder(1)], nextCursor: null } },
    );

    renderWithRouteSource('/my', sessionAuthSource);

    expect(await screen.findByText('탈퇴한 계정이에요.')).toBeInTheDocument();
    shouldFail = false;
    fireEvent.click(screen.getByRole('button', { name: '다시 시도' }));
    expect(await screen.findByText(/주문번호 20261105-000001/)).toBeInTheDocument();
    expect(screen.queryByText('탈퇴한 계정이에요.')).not.toBeInTheDocument();
  });

  it('ROC-40: 서버 오류(5xx)는 서버 문구 대신 다시 시도 문구를 보인다', async () => {
    serveOrders(() => ({ status: 500, data: errorBody('INTERNAL_ERROR', 'java.lang.Exception') }));

    renderWithRouteSource('/my', sessionAuthSource);

    expect(
      await screen.findByText('서버와 연결하지 못했어요. 잠시 후 다시 시도해 주세요.'),
    ).toBeInTheDocument();
    expect(screen.queryByText(/java/)).not.toBeInTheDocument();
  });

  it('ROC-40: 주문 더 보기는 nextCursor로 다음 쪽을 받아 뒤에 이어 붙이고, 마지막 쪽이면 버튼이 사라지고 건수가 보인다', async () => {
    const first = Array.from({ length: 20 }, (_, index) => makeOrder(41 - index));
    serveOrders((cursor) =>
      cursor === null
        ? { status: 200, data: { items: first, nextCursor: 'cursor-2' } }
        : { status: 200, data: { items: [makeOrder(21), makeOrder(20)], nextCursor: null } },
    );

    renderWithRouteSource('/my', sessionAuthSource);

    await screen.findAllByRole('article');
    expect(screen.getAllByRole('article')).toHaveLength(20);
    // 더 있으면 전체 건수를 몰라 건수를 숨긴다.
    expect(screen.queryByText('20건')).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: '주문 더 보기' }));

    await waitFor(() => expect(screen.getAllByRole('article')).toHaveLength(22));
    const cards = screen.getAllByRole('article');
    expect(cards[19]).toHaveTextContent('주문번호 20261105-000022');
    expect(cards[20]).toHaveTextContent('주문번호 20261105-000021');
    expect(screen.queryByRole('button', { name: '주문 더 보기' })).not.toBeInTheDocument();
    expect(screen.getByText('22건')).toBeInTheDocument();
    expect(orderRequests()[1].url).toBe('/virtual-orders?size=20&cursor=cursor-2');
  });

  it('ROC-40: 주문 더 보기가 실패해도 받은 목록은 그대로 두고 안내를 보이며, 다시 누르면 이어 받는다', async () => {
    const first = Array.from({ length: 20 }, (_, index) => makeOrder(41 - index));
    let shouldFail = true;
    serveOrders((cursor) => {
      if (cursor === null) return { status: 200, data: { items: first, nextCursor: 'cursor-2' } };
      return shouldFail
        ? { status: 400, data: errorBody('INVALID_INPUT', '커서 값이 올바르지 않습니다.') }
        : { status: 200, data: { items: [makeOrder(21)], nextCursor: null } };
    });

    renderWithRouteSource('/my', sessionAuthSource);

    await screen.findAllByRole('article');
    fireEvent.click(screen.getByRole('button', { name: '주문 더 보기' }));

    expect(await screen.findByText('주문을 더 불러오지 못했어요')).toBeInTheDocument();
    expect(screen.getByText('커서 값이 올바르지 않습니다.')).toBeInTheDocument();
    expect(screen.getAllByRole('article')).toHaveLength(20);
    // 첫 조회 실패와 달리 목록 전체를 오류 화면으로 바꾸지 않는다.
    expect(screen.queryByText(/주문 내역을 불러오지 못했어요/)).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: '주문 더 보기' })).toBeEnabled();

    shouldFail = false;
    fireEvent.click(screen.getByRole('button', { name: '주문 더 보기' }));
    await waitFor(() => expect(screen.getAllByRole('article')).toHaveLength(21));
    expect(screen.queryByText('주문을 더 불러오지 못했어요')).not.toBeInTheDocument();
  });

  it('ROC-40: 주문 카드에 주문 상세 화면으로 가는 링크는 없고, 상품 줄 링크만 상품 상세로 간다(ROC-296)', async () => {
    serveOrders(() => ({ status: 200, data: { items: [makeOrder(1)], nextCursor: null } }));

    renderWithRouteSource('/my', sessionAuthSource);

    const [card] = await screen.findAllByRole('article');
    // 도착한 주문의 상품 줄은 상품 상세 링크다. 주문 상세로 가는 링크는 없다.
    const links = within(card).getAllByRole('link');
    links.forEach((link) => expect(link.getAttribute('href')).toMatch(/^\/shop\/products\//));
  });
});
