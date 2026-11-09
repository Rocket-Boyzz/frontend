import { act, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { CATEGORIES_QUERY_KEY } from '../../api/categories';
import { createStaticAuthSource } from '../../auth/staticAuthSource';
import { getTrackingConsumerId, trackEvents } from '../../events/trackEvent';
import { HOME_CODES, mockHomeSectionOrder } from '../../test/homeSectionOrder';
import { errorBody, mockApi, type MockApiReply } from '../../test/mockApi';
import {
  createTestQueryClient,
  renderWithRoute,
  renderWithRouteSource,
  TEST_AUTH_STATES,
} from '../../test/renderWithRoute';
import { SHOP_CATEGORY_MOCKS } from './categoryMocks';
import { homeProductsResponse } from './homeProductMocks';
import { HOME_SECTION_DEFINITIONS, resolveHomeSectionTargets } from './homeSections';

/*
 * ROC-192 소비자 홈(SCR-005) 노출 이벤트 연결. 전송·재시도·임시 큐는 src/events의 단위 테스트가 확인하므로,
 * 여기서는 홈이 어떤 상품을 언제 trackEvents에 넘기는지만 확인한다(장보기는 ShopImpressions.test.tsx).
 * 기준: frontend ADR 2026-11-04-impression-event-tracking, 공통 ADR-044(제안) "그려진 카드".
 */
vi.mock('../../events/trackEvent', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../../events/trackEvent')>()),
  getTrackingConsumerId: vi.fn(),
  trackEvents: vi.fn(),
}));

const track = vi.mocked(trackEvents);

// 후보 순서: 냉동/간편조리식품, 스낵/과자, 라면/면류, 밀키트, 아이스크림/빙수
const TARGETS = resolveHomeSectionTargets(SHOP_CATEGORY_MOCKS.items);
const FROZEN = TARGETS[0];
const SNACK = TARGETS[1];
const NOODLE = TARGETS[2];
const FIRST_TITLE = HOME_SECTION_DEFINITIONS[0].title;
const SNACK_TITLE = HOME_SECTION_DEFINITIONS[1].title;
const NOODLE_TITLE = HOME_SECTION_DEFINITIONS[2].title;
const SERVER_ERROR: MockApiReply = {
  status: 500,
  data: errorBody('INTERNAL_ERROR', '서버 오류'),
};

let server: ReturnType<typeof mockApi> | undefined;

function itemsOf(target: (typeof TARGETS)[number]) {
  return homeProductsResponse(target).items;
}

function idsOf(target: (typeof TARGETS)[number]) {
  return itemsOf(target).map((item) => item.id);
}

type Override = (categoryId: number) => MockApiReply | undefined;

function serveHome(override: Override = () => undefined) {
  server?.restore();
  server = mockApi((call) => {
    const params = new URL(call.url, 'http://test').searchParams;
    const categoryId = Number(params.get('categoryId'));
    const target = TARGETS.find((candidate) => candidate.categoryId === categoryId);
    return (
      override(categoryId) ?? {
        status: 200,
        data: target ? homeProductsResponse(target) : { items: [], nextCursor: null },
      }
    );
  });
}

function trackedIds(): string[][] {
  return track.mock.calls.map(([, items]) => items.map((tracked) => tracked.productId));
}

function renderHome() {
  return renderWithRoute('/home', TEST_AUTH_STATES.consumerComplete);
}

function orderStartingWith(...first: string[]) {
  const rest = Object.values(HOME_CODES).filter((code) => !first.includes(code));
  mockHomeSectionOrder([...first, ...rest]);
}

beforeEach(() => {
  window.sessionStorage.clear();
  vi.mocked(getTrackingConsumerId).mockReturnValue('consumer-a');
  orderStartingWith(HOME_CODES.frozenMeal, HOME_CODES.noodle);
  serveHome();
});

afterEach(() => {
  server?.restore();
  server = undefined;
  window.sessionStorage.clear();
  vi.clearAllMocks();
  vi.restoreAllMocks();
});

describe('소비자 홈 노출 이벤트 (ROC-192)', () => {
  it('ROC-192: 그려진 모든 섹션의 카드를 impression으로 한 번에 넣는다. 가격은 카드에 보여 준 price다', async () => {
    renderHome();
    await screen.findByRole('region', { name: NOODLE_TITLE });

    expect(track).toHaveBeenCalledTimes(1);
    expect(track.mock.calls[0][0]).toBe('impression');
    expect(trackedIds()).toEqual([[...idsOf(FROZEN), ...idsOf(NOODLE)]]);
    const prices = itemsOf(FROZEN).map((item) => item.price);
    expect(track.mock.calls[0][1].slice(0, 4).map((item) => item.presentedPrice)).toEqual(prices);
  });

  it('ROC-192: 모바일에서 CSS로 숨기는 뒤의 2개도 DOM에 그려져 있으므로 섹션마다 4개를 모두 센다', async () => {
    renderHome();
    const section = await screen.findByRole('region', { name: FIRST_TITLE });

    const cards = within(section).getAllByRole('listitem');
    expect(cards).toHaveLength(4);
    expect(cards.filter((card) => card.className.includes('max-xl:hidden'))).toHaveLength(2);
    expect(trackedIds()[0].slice(0, 4)).toEqual(idsOf(FROZEN));
  });

  it('ROC-192: 불러오는 동안과 모든 섹션이 실패한 오류에서는 보내지 않는다', async () => {
    serveHome(() => SERVER_ERROR);

    renderHome();
    expect(screen.getByText('홈 상품을 불러오는 중')).toBeInTheDocument();
    expect(track).not.toHaveBeenCalled();
    await screen.findByRole('alert');

    expect(track).not.toHaveBeenCalled();
  });

  it('ROC-192: 모든 후보가 빈 결과이면 보내지 않는다', async () => {
    serveHome(() => ({ status: 200, data: { items: [], nextCursor: null } }));

    renderHome();
    await screen.findByRole('heading', { name: '아직 진열된 상품이 없어요' });

    expect(track).not.toHaveBeenCalled();
  });

  it('ROC-192: 한 섹션만 받았으면 그려진 그 섹션 카드만 보내고, 나머지 섹션을 나중에 받으면 그 카드만 더 보낸다', async () => {
    let isNoodleDown = true;
    serveHome((categoryId) =>
      categoryId === NOODLE.categoryId && isNoodleDown ? SERVER_ERROR : undefined,
    );
    const queryClient = createTestQueryClient();
    queryClient.setQueryData(CATEGORIES_QUERY_KEY, SHOP_CATEGORY_MOCKS);
    renderWithRouteSource('/home', createStaticAuthSource(TEST_AUTH_STATES.consumerComplete), {
      queryClient,
    });
    await screen.findByText(`${NOODLE_TITLE} 상품을 불러오는 중`);
    expect(trackedIds()).toEqual([idsOf(FROZEN)]);
    isNoodleDown = false;

    await act(async () => {
      await queryClient.refetchQueries({ queryKey: ['products', 'home', NOODLE.categoryId] });
    });
    await screen.findByRole('region', { name: NOODLE_TITLE });

    expect(trackedIds()).toEqual([idsOf(FROZEN), idsOf(NOODLE)]);
  });

  it('ROC-192: 같은 상품이 여러 섹션에 있어도 1건이다', async () => {
    const shared = itemsOf(FROZEN);
    serveHome(() => ({ status: 200, data: { items: shared, nextCursor: null } }));

    renderHome();
    await screen.findByRole('region', { name: NOODLE_TITLE });

    expect(trackedIds()).toEqual([shared.map((item) => item.id)]);
  });

  it('ROC-192: 다시 받거나 StrictMode로 effect가 두 번 돌아도, 화면을 새로 그려도(새로고침) 같은 상품은 다시 보내지 않는다', async () => {
    const queryClient = createTestQueryClient();
    queryClient.setQueryData(CATEGORIES_QUERY_KEY, SHOP_CATEGORY_MOCKS);
    const first = renderWithRouteSource(
      '/home',
      createStaticAuthSource(TEST_AUTH_STATES.consumerComplete),
      { isStrictMode: true, queryClient },
    );
    await screen.findByRole('region', { name: NOODLE_TITLE });
    await act(async () => {
      await queryClient.refetchQueries({ queryKey: ['products'] });
    });
    first.unmount();

    renderHome();
    await screen.findByRole('region', { name: NOODLE_TITLE });

    expect(trackedIds()).toEqual([[...idsOf(FROZEN), ...idsOf(NOODLE)]]);
  });

  it('ROC-192: 새로고침해 다른 분류가 뽑히면 새로 보인 상품만 새로 센다', async () => {
    const first = renderHome();
    await screen.findByRole('region', { name: NOODLE_TITLE });
    first.unmount();
    // 이번에는 냉동/간편조리식품(이미 센 상품)과 스낵/과자(새 상품)가 뽑힌다.
    orderStartingWith(HOME_CODES.frozenMeal, HOME_CODES.snack);

    renderHome();
    await screen.findByRole('region', { name: SNACK_TITLE });

    expect(idsOf(SNACK).length).toBeGreaterThan(0);
    expect(trackedIds()).toEqual([[...idsOf(FROZEN), ...idsOf(NOODLE)], idsOf(SNACK)]);
  });

  it('ROC-192: 장보기와 홈은 따로 센다(장보기에서 센 상품도 홈에서 센다)', async () => {
    // 장보기(/shop)와 홈이 같은 상품 id를 돌려주도록 /products 응답을 냉동/간편조리식품 상품으로 통일한다.
    const items = itemsOf(FROZEN);
    server?.restore();
    server = mockApi(() => ({ status: 200, data: { items, nextCursor: null } }));
    const shop = renderWithRoute('/shop', TEST_AUTH_STATES.consumerComplete);
    await screen.findByRole('link', { name: new RegExp(items[0].name) });
    expect(trackedIds()).toEqual([items.map((item) => item.id)]);
    shop.unmount();

    renderHome();
    await screen.findByRole('region', { name: NOODLE_TITLE });

    expect(trackedIds()).toEqual([items.map((item) => item.id), items.map((item) => item.id)]);
  });

  it('ROC-192: 소비자 id를 알 수 없으면(기록하는 사람이 없으면) 보내지 않는다', async () => {
    vi.mocked(getTrackingConsumerId).mockReturnValue(null);

    renderHome();
    await screen.findByRole('region', { name: NOODLE_TITLE });

    expect(track).not.toHaveBeenCalled();
  });
});
