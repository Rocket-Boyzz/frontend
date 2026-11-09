import { act, fireEvent, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { CATEGORIES_QUERY_KEY } from '../../api/categories';
import { createStaticAuthSource } from '../../auth/staticAuthSource';
import { getTrackingConsumerId, trackEvents } from '../../events/trackEvent';
import { errorBody, mockApi, type MockApiReply } from '../../test/mockApi';
import {
  createTestQueryClient,
  renderWithRoute,
  renderWithRouteSource,
  TEST_AUTH_STATES,
} from '../../test/renderWithRoute';
import { SHOP_CATEGORY_MOCKS } from './categoryMocks';
import { HOME_SECTION_DEFINITIONS } from './homeSections';

/*
 * ROC-76 장보기 목록(SCR-006) 노출 이벤트 연결. 전송·재시도·임시 큐는 src/events의 단위 테스트가 확인하므로,
 * 여기서는 화면이 어떤 상품을 언제 trackEvents에 넘기는지만 확인한다.
 * 실제 POST /events까지의 흐름은 ShopImpressionsDelivery.test.tsx가 확인한다.
 */
vi.mock('../../events/trackEvent', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../../events/trackEvent')>()),
  getTrackingConsumerId: vi.fn(),
  trackEvents: vi.fn(),
}));

const track = vi.mocked(trackEvents);

function item(id: string, price: number, productType = 'existing') {
  return {
    id,
    productType,
    categoryId: 1,
    name: `상품 ${id}`,
    price,
    unitLabel: '1개',
    imageUrl: '',
  };
}

const FIRST_PAGE: MockApiReply = {
  status: 200,
  data: { items: [item('p-1', 4500), item('p-2', 3200, 'upcoming')], nextCursor: 'c-2' },
};
const SECOND_PAGE: MockApiReply = {
  status: 200,
  data: { items: [item('p-3', 1800)], nextCursor: null },
};
const EMPTY_PAGE: MockApiReply = { status: 200, data: { items: [], nextCursor: null } };

let server: ReturnType<typeof mockApi> | undefined;

function serveProducts(first: MockApiReply = FIRST_PAGE) {
  server?.restore();
  server = mockApi((call) => (call.url.includes('cursor=c-2') ? SECOND_PAGE : first));
}

function trackedIds(): string[][] {
  return track.mock.calls.map(([, items]) => items.map((tracked) => tracked.productId));
}

function renderShop(path = '/shop') {
  return renderWithRoute(path, TEST_AUTH_STATES.consumerComplete);
}

beforeEach(() => {
  window.sessionStorage.clear();
  vi.mocked(getTrackingConsumerId).mockReturnValue('consumer-a');
});

afterEach(() => {
  server?.restore();
  server = undefined;
  window.sessionStorage.clear();
  vi.clearAllMocks();
});

describe('장보기 목록 노출 이벤트 (ROC-76)', () => {
  it('ROC-76: 목록이 그려지면 그려진 상품을 impression으로 한 번에 넣는다. 가격은 카드에 보여 준 price이고 테스트 상품도 센다', async () => {
    serveProducts();

    renderShop();
    await screen.findByRole('link', { name: /상품 p-1/ });

    expect(track).toHaveBeenCalledTimes(1);
    expect(track).toHaveBeenCalledWith('impression', [
      { productId: 'p-1', presentedPrice: 4500 },
      { productId: 'p-2', presentedPrice: 3200 },
    ]);
  });

  it('ROC-76: 불러오는 동안과 오류에서는 보내지 않는다', async () => {
    serveProducts({ status: 500, data: errorBody('INTERNAL_ERROR', '서버 오류') });

    renderShop();
    expect(screen.getByText('상품 목록을 불러오는 중')).toBeInTheDocument();
    expect(track).not.toHaveBeenCalled();
    await screen.findByRole('button', { name: '다시 시도' });

    expect(track).not.toHaveBeenCalled();
  });

  it('ROC-76: 빈 결과에서는 보내지 않는다', async () => {
    serveProducts(EMPTY_PAGE);

    renderShop();
    await screen.findByText('아직 진열된 상품이 없어요');

    expect(track).not.toHaveBeenCalled();
  });

  it('ROC-76: 더 보기로 붙은 상품만 추가로 보낸다', async () => {
    serveProducts();
    renderShop();

    fireEvent.click(await screen.findByRole('button', { name: '상품 더 보기' }));
    await screen.findByRole('link', { name: /상품 p-3/ });

    expect(trackedIds()).toEqual([['p-1', 'p-2'], ['p-3']]);
  });

  it('ROC-76: 목록을 다시 불러오거나 StrictMode로 effect가 두 번 돌아도 다시 보내지 않는다', async () => {
    serveProducts();
    const queryClient = createTestQueryClient();
    queryClient.setQueryData(CATEGORIES_QUERY_KEY, SHOP_CATEGORY_MOCKS);
    renderWithRouteSource('/shop', createStaticAuthSource(TEST_AUTH_STATES.consumerComplete), {
      isStrictMode: true,
      queryClient,
    });
    await screen.findByRole('link', { name: /상품 p-1/ });

    await act(async () => {
      await queryClient.refetchQueries({ queryKey: ['products'] });
    });

    expect(trackedIds()).toEqual([['p-1', 'p-2']]);
  });

  it('ROC-76: 화면을 새로 그려도(새로고침) 같은 조건에서 이미 보낸 상품은 다시 보내지 않는다', async () => {
    serveProducts();
    const first = renderShop();
    await screen.findByRole('link', { name: /상품 p-1/ });
    first.unmount();

    renderShop();
    await screen.findByRole('link', { name: /상품 p-1/ });

    expect(trackedIds()).toEqual([['p-1', 'p-2']]);
  });

  it('ROC-76: 검색어가 바뀌면 같은 상품도 다시 세고, 분류가 바뀌어도 다시 센다', async () => {
    serveProducts();
    renderShop();
    await screen.findByRole('link', { name: /상품 p-1/ });

    fireEvent.change(screen.getByRole('textbox', { name: '상품 검색' }), {
      target: { value: '라면' },
    });
    fireEvent.submit(screen.getByRole('search'));
    await screen.findByRole('heading', { level: 1, name: '“라면” 검색 결과' });
    await screen.findByRole('link', { name: /상품 p-1/ });
    expect(trackedIds()).toEqual([
      ['p-1', 'p-2'],
      ['p-1', 'p-2'],
    ]);

    const chips = within(screen.getByRole('group', { name: '분류' }));
    fireEvent.click(chips.getAllByRole('button')[1]);
    await vi.waitFor(() => expect(track).toHaveBeenCalledTimes(3));

    expect(trackedIds()[2]).toEqual(['p-1', 'p-2']);
  });

  it('ROC-76: 소비자가 아니면(기록하는 사람이 없으면) 보내지 않는다', async () => {
    vi.mocked(getTrackingConsumerId).mockReturnValue(null);
    serveProducts();

    renderWithRoute('/shop', TEST_AUTH_STATES.operator);
    await screen.findByRole('link', { name: /상품 p-1/ });

    expect(track).not.toHaveBeenCalled();
  });
});

describe('소비자 홈 노출 이벤트는 아직 연결하지 않는다 (ROC-76, ROC-192 뒤에 연결)', () => {
  it('ROC-76: 홈은 목 데이터라 가짜 상품 id로 impression을 보내지 않는다', async () => {
    server = mockApi(() => ({ status: 500, data: errorBody('UNEXPECTED', '부르면 안 되는 요청') }));

    renderWithRoute('/home', TEST_AUTH_STATES.consumerComplete);
    await screen.findByRole('region', { name: HOME_SECTION_DEFINITIONS[0].title });

    expect(track).not.toHaveBeenCalled();
  });
});
