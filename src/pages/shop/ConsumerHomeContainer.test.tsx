import { focusManager, onlineManager } from '@tanstack/react-query';
import { act, fireEvent, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { CATEGORIES_QUERY_KEY } from '../../api/categories';
import { createStaticAuthSource } from '../../auth/staticAuthSource';
import { HOME_CODES, mockHomeSectionOrder } from '../../test/homeSectionOrder';
import { errorBody, mockApi, type MockApiCall, type MockApiReply } from '../../test/mockApi';
import {
  createTestQueryClient,
  LOCATION_TEST_ID,
  renderWithRoute,
  renderWithRouteSource,
  TEST_AUTH_STATES,
} from '../../test/renderWithRoute';
import type { CategoryItem } from '../biz/productCreateTypes';
import { MIDDLE_CATEGORY_IDS, SHOP_CATEGORY_MOCKS } from './categoryMocks';
import { WORLD_CUP_COMING_SOON_MESSAGE } from './homeMessages';
import { homeProductsResponse } from './homeProductMocks';
import { HOME_SECTION_DEFINITIONS, resolveHomeSectionTargets } from './homeSections';
import { HOME_SECTION_MAX_AUTO_REFETCHES } from './homeSectionPlan';

/** 섹션 후보 순서를 냉동/간편조리식품 → 라면/면류 → 스낵/과자 → 밀키트 → 아이스크림/빙수로 고정한다(앞의 둘이 섹션). */
const DEFAULT_ORDER = [
  HOME_CODES.frozenMeal,
  HOME_CODES.noodle,
  HOME_CODES.snack,
  HOME_CODES.mealKit,
  HOME_CODES.iceCream,
];

const SERVER_ERROR: MockApiReply = {
  status: 500,
  data: errorBody('INTERNAL_ERROR', '서버 내부 오류'),
};

let server: ReturnType<typeof mockApi> | undefined;

/** GET /products?categoryId=…&size=… 호출. 분류 목록 요청은 제외한다. */
function productCalls(): MockApiCall[] {
  return server?.calls.filter((call) => call.url.startsWith('/products')) ?? [];
}

function requestedCategoryIds(): number[] {
  return productCalls().map((call) =>
    Number(new URL(call.url, 'http://test').searchParams.get('categoryId')),
  );
}

type ProductsOverride = (categoryId: number) => MockApiReply | undefined;

/**
 * 가짜 서버. GET /products는 분류 id에 해당하는 목 상품(homeProductsResponse)을 돌려주고, override가 응답을 바꿀 수 있다.
 * categories는 분류 id → 네이버 분류 코드를 찾는 목록이고, 분류 목록 요청(GET /categories)도 같은 값으로 응답한다.
 */
function serveHome(
  override: ProductsOverride = () => undefined,
  categories: readonly CategoryItem[] = SHOP_CATEGORY_MOCKS.items,
) {
  const targets = resolveHomeSectionTargets(categories);
  server?.restore();
  server = mockApi((call) => {
    if (call.url === '/categories') return { status: 200, data: { items: categories } };
    if (!call.url.startsWith('/products')) {
      return { status: 500, data: errorBody('UNEXPECTED', '부르면 안 되는 요청') };
    }
    const params = new URL(call.url, 'http://test').searchParams;
    const categoryId = Number(params.get('categoryId'));
    const size = Number(params.get('size'));
    const target = targets.find((candidate) => candidate.categoryId === categoryId);
    return (
      override(categoryId) ?? {
        status: 200,
        data: target ? homeProductsResponse(target, size) : { items: [], nextCursor: null },
      }
    );
  });
}

beforeEach(() => {
  mockHomeSectionOrder(DEFAULT_ORDER);
  serveHome();
});

afterEach(() => {
  server?.restore();
  server = undefined;
  vi.useRealTimers();
  vi.restoreAllMocks();
});

function renderHome() {
  return renderWithRoute('/home', TEST_AUTH_STATES.consumerComplete);
}

const FIRST_TITLE = HOME_SECTION_DEFINITIONS[0].title;
const SNACK_TITLE = HOME_SECTION_DEFINITIONS[1].title;
const NOODLE_TITLE = HOME_SECTION_DEFINITIONS[2].title;
const MEAL_KIT_ID = MIDDLE_CATEGORY_IDS.mealKit;
const LOADING_NOODLE = `${NOODLE_TITLE} 상품을 불러오는 중`;

function sectionTitles(): (string | null)[] {
  return screen.getAllByRole('heading', { level: 2 }).map((heading) => heading.textContent);
}

describe('ConsumerHomeContainer(SCR-005) (ROC-191)', () => {
  it('ROC-192: 불러오는 동안 자리표시를 보인 뒤 고른 두 분류의 섹션과 배너를 그리고, 분류마다 GET /products?categoryId=…&size=4를 한 번씩 부른다', async () => {
    renderHome();

    expect(screen.getByText('홈 상품을 불러오는 중')).toBeInTheDocument();
    for (const title of [FIRST_TITLE, NOODLE_TITLE]) {
      const section = await screen.findByRole('region', { name: title });
      expect(within(section).getAllByRole('listitem')).toHaveLength(4);
    }
    expect(screen.getAllByText('01 / 05').length).toBeGreaterThan(0);
    expect(productCalls().map((call) => call.url)).toEqual([
      `/products?categoryId=${MIDDLE_CATEGORY_IDS.frozenMeal}&size=4`,
      `/products?categoryId=${MIDDLE_CATEGORY_IDS.noodle}&size=4`,
    ]);
    // 고르지 않은 후보 분류는 부르지 않는다.
    expect(screen.queryByRole('region', { name: SNACK_TITLE })).not.toBeInTheDocument();
  });

  it('ROC-191: 상품 카드를 누르면 상품 상세로 이동한다', async () => {
    renderHome();

    const section = await screen.findByRole('region', { name: FIRST_TITLE });
    const card = within(section).getAllByRole('link', { name: /원/ })[0];
    expect(card).toHaveAttribute(
      'href',
      expect.stringMatching(/^\/shop\/products\/[0-9a-f-]{36}$/),
    );
    fireEvent.click(card);

    expect(screen.getByTestId(LOCATION_TEST_ID)).toHaveTextContent(/^\/shop\/products\//);
  });

  it('ROC-191: 전체보기를 누르면 그 섹션의 분류로 장보기에 간다', async () => {
    renderHome();

    const link = await screen.findByRole('link', { name: `${NOODLE_TITLE} 전체보기` });
    expect(link).toHaveAttribute('href', `/shop?categoryId=${MIDDLE_CATEGORY_IDS.noodle}`);
    fireEvent.click(link);

    expect(screen.getByTestId(LOCATION_TEST_ID).textContent).toBe('/shop');
  });

  it('ROC-191: 배너의 둘러보기를 누르면 그 분류의 장보기로 간다', async () => {
    renderHome();

    await screen.findByRole('region', { name: FIRST_TITLE });
    const link = screen.getByRole('link', { name: '냉동/간편조리식품 둘러보기' });
    expect(link).toHaveAttribute('href', `/shop?categoryId=${MIDDLE_CATEGORY_IDS.frozenMeal}`);
    fireEvent.click(link);

    expect(screen.getByTestId(LOCATION_TEST_ID).textContent).toBe('/shop');
  });

  it('ROC-191: 월드컵 참여하기를 누르면 준비 중 안내만 띄우고 이동하지 않는다', async () => {
    renderHome();

    await screen.findByRole('region', { name: FIRST_TITLE });
    const callCount = server?.calls.length;
    expect(screen.queryByText(WORLD_CUP_COMING_SOON_MESSAGE)).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: '참여하기' }));

    expect(screen.getByText(WORLD_CUP_COMING_SOON_MESSAGE)).toBeInTheDocument();
    expect(screen.getByTestId(LOCATION_TEST_ID).textContent).toBe('/home');
    expect(server?.calls).toHaveLength(callCount ?? -1);
  });

  it('ROC-191: 월드컵 안내는 잠시 뒤 사라진다', async () => {
    renderHome();
    await screen.findByRole('region', { name: FIRST_TITLE });
    vi.useFakeTimers();

    fireEvent.click(screen.getByRole('button', { name: '참여하기' }));
    expect(screen.getByText(WORLD_CUP_COMING_SOON_MESSAGE)).toBeInTheDocument();
    act(() => {
      vi.advanceTimersByTime(5000);
    });

    expect(screen.queryByText(WORLD_CUP_COMING_SOON_MESSAGE)).not.toBeInTheDocument();
  });
});

describe('홈 섹션의 무작위 분류 (ROC-192)', () => {
  it('ROC-192: 후보 5개 중 겹치지 않는 2개를 골라 섹션으로 그린다(고른 순서가 섹션 순서다)', async () => {
    mockHomeSectionOrder([
      HOME_CODES.iceCream,
      HOME_CODES.snack,
      HOME_CODES.noodle,
      HOME_CODES.mealKit,
      HOME_CODES.frozenMeal,
    ]);
    renderHome();

    await screen.findByRole('region', { name: '아이스크림/빙수' });
    await screen.findByRole('region', { name: SNACK_TITLE });

    expect(sectionTitles()).toEqual(['아이스크림/빙수', SNACK_TITLE]);
    expect(requestedCategoryIds()).toEqual([
      MIDDLE_CATEGORY_IDS.iceCream,
      MIDDLE_CATEGORY_IDS.snack,
    ]);
  });

  it('ROC-192: 같은 화면에 있는 동안 다시 그리기·다시 받기로 섹션이 바뀌지 않는다', async () => {
    const queryClient = createTestQueryClient();
    queryClient.setQueryData(CATEGORIES_QUERY_KEY, SHOP_CATEGORY_MOCKS);
    renderWithRouteSource('/home', createStaticAuthSource(TEST_AUTH_STATES.consumerComplete), {
      queryClient,
    });
    await screen.findByRole('region', { name: NOODLE_TITLE });
    // 다시 그릴 때 다시 섞으면 바뀌도록 난수를 다르게 바꿔 둔다. 이미 정한 순서를 유지해야 한다.
    mockHomeSectionOrder([
      HOME_CODES.iceCream,
      HOME_CODES.snack,
      HOME_CODES.mealKit,
      HOME_CODES.noodle,
      HOME_CODES.frozenMeal,
    ]);

    // 월드컵 안내를 열어 컨테이너를 다시 그리고, 상품 조회를 다시 받는다.
    fireEvent.click(screen.getByRole('button', { name: '참여하기' }));
    await act(async () => {
      await queryClient.refetchQueries({ queryKey: ['products'] });
    });

    expect(sectionTitles()).toEqual([FIRST_TITLE, NOODLE_TITLE]);
    expect(requestedCategoryIds()).toEqual([
      MIDDLE_CATEGORY_IDS.frozenMeal,
      MIDDLE_CATEGORY_IDS.noodle,
      MIDDLE_CATEGORY_IDS.frozenMeal,
      MIDDLE_CATEGORY_IDS.noodle,
    ]);
  });

  it('ROC-192: 홈을 떠났다 다시 들어오면(마운트마다) 다시 고른다', async () => {
    const first = renderHome();
    await screen.findByRole('region', { name: NOODLE_TITLE });
    first.unmount();
    mockHomeSectionOrder([
      HOME_CODES.iceCream,
      HOME_CODES.snack,
      HOME_CODES.noodle,
      HOME_CODES.mealKit,
      HOME_CODES.frozenMeal,
    ]);

    renderHome();

    await screen.findByRole('region', { name: '아이스크림/빙수' });
    await screen.findByRole('region', { name: SNACK_TITLE });
    expect(screen.queryByRole('region', { name: NOODLE_TITLE })).not.toBeInTheDocument();
  });

  it('ROC-192: 분류 목록에 없는 후보(준비 중·없음)는 후보에서 빼고 다음 후보를 쓴다', async () => {
    serveHome(
      () => undefined,
      SHOP_CATEGORY_MOCKS.items.filter((item) => item.naverCategoryCode !== HOME_CODES.noodle),
    );
    renderHome();

    await screen.findByRole('region', { name: FIRST_TITLE });
    await screen.findByRole('region', { name: SNACK_TITLE });
    expect(screen.queryByRole('region', { name: NOODLE_TITLE })).not.toBeInTheDocument();
  });
});

describe('홈 섹션은 반드시 뜬다 (ROC-192, 사용자 결정 2026-11-09)', () => {
  it('ROC-192: 고른 분류의 상품이 0개이면 쓰지 않은 다음 후보로 바꿔 채운다', async () => {
    // 밀키트는 목 상품이 없어 0개로 온다.
    mockHomeSectionOrder([
      HOME_CODES.frozenMeal,
      HOME_CODES.mealKit,
      HOME_CODES.noodle,
      HOME_CODES.snack,
      HOME_CODES.iceCream,
    ]);
    renderHome();

    await screen.findByRole('region', { name: FIRST_TITLE });
    const replaced = await screen.findByRole('region', { name: NOODLE_TITLE });
    expect(within(replaced).getAllByRole('listitem')).toHaveLength(4);
    expect(screen.queryByRole('region', { name: '밀키트' })).not.toBeInTheDocument();
    expect(requestedCategoryIds()).toEqual([
      MIDDLE_CATEGORY_IDS.frozenMeal,
      MIDDLE_CATEGORY_IDS.mealKit,
      MIDDLE_CATEGORY_IDS.noodle,
    ]);
    expect(
      screen.queryByRole('heading', { name: '아직 진열된 상품이 없어요' }),
    ).not.toBeInTheDocument();
  });

  it('ROC-192: 후보가 다 떨어졌을 때(모두 0개)만 진열 상품 없음 안내를 보인다', async () => {
    serveHome(() => ({ status: 200, data: { items: [], nextCursor: null } }));
    renderHome();

    expect(
      await screen.findByRole('heading', { name: '아직 진열된 상품이 없어요' }),
    ).toBeInTheDocument();
    expect(screen.queryByRole('region', { name: FIRST_TITLE })).not.toBeInTheDocument();
    expect(new Set(requestedCategoryIds()).size).toBe(5);
    expect(productCalls()).toHaveLength(5);
  });

  it('ROC-192: 한 섹션만 실패하면 그 섹션은 숨기거나 비우지 않고 자리표시를 유지하고, 받은 섹션은 그대로 보여 준다(오류 안내 없음)', async () => {
    serveHome((categoryId) =>
      categoryId === MIDDLE_CATEGORY_IDS.noodle ? SERVER_ERROR : undefined,
    );
    renderHome();

    expect(await screen.findByRole('region', { name: FIRST_TITLE })).toBeInTheDocument();
    await waitFor(() => expect(requestedCategoryIds()).toContain(MIDDLE_CATEGORY_IDS.noodle));
    expect(await screen.findByText(LOADING_NOODLE)).toBeInTheDocument();
    expect(screen.queryByRole('region', { name: NOODLE_TITLE })).not.toBeInTheDocument();
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    expect(
      screen.queryByRole('heading', { name: '아직 진열된 상품이 없어요' }),
    ).not.toBeInTheDocument();
    expect(screen.getAllByText('01 / 05').length).toBeGreaterThan(0);
  });

  it('ROC-192: 실패한 섹션은 창 포커스로 다시 받아 채운다', async () => {
    let isNoodleDown = true;
    serveHome((categoryId) =>
      categoryId === MIDDLE_CATEGORY_IDS.noodle && isNoodleDown ? SERVER_ERROR : undefined,
    );
    renderHome();
    await screen.findByText(LOADING_NOODLE);
    isNoodleDown = false;

    act(() => {
      focusManager.setFocused(false);
      focusManager.setFocused(true);
    });

    expect(await screen.findByRole('region', { name: NOODLE_TITLE })).toBeInTheDocument();
    expect(screen.queryByText(LOADING_NOODLE)).not.toBeInTheDocument();
  });

  it('ROC-192: 실패한 섹션은 10초 간격으로 자동으로 다시 받아 채운다', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    let isNoodleDown = true;
    serveHome((categoryId) =>
      categoryId === MIDDLE_CATEGORY_IDS.noodle && isNoodleDown ? SERVER_ERROR : undefined,
    );
    renderHome();
    await screen.findByText(LOADING_NOODLE);
    isNoodleDown = false;

    await act(async () => {
      await vi.advanceTimersByTimeAsync(10_000);
    });

    expect(await screen.findByRole('region', { name: NOODLE_TITLE })).toBeInTheDocument();
  });

  it('ROC-192: 계속 실패해도 자동 재조회는 정해진 횟수(5번 실패)에서 멈춘다', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    serveHome((categoryId) =>
      categoryId === MIDDLE_CATEGORY_IDS.noodle ? SERVER_ERROR : undefined,
    );
    renderHome();
    await screen.findByText(LOADING_NOODLE);

    for (let round = 0; round < 12; round += 1) {
      await act(async () => {
        await vi.advanceTimersByTimeAsync(10_000);
      });
    }

    const noodleCalls = requestedCategoryIds().filter((id) => id === MIDDLE_CATEGORY_IDS.noodle);
    expect(noodleCalls).toHaveLength(HOME_SECTION_MAX_AUTO_REFETCHES);
    // 상한까지 실패한 후보는 0개 후보처럼 다음 후보(스낵/과자)로 바꿔 채운다. 자리표시로 남지 않는다.
    expect(await screen.findByRole('region', { name: SNACK_TITLE })).toBeInTheDocument();
    expect(screen.queryByText(LOADING_NOODLE)).not.toBeInTheDocument();
  });

  it('ROC-192: 섹션을 하나도 받지 못한 채 모두 실패하면 오류 안내를 보이고, 다시 시도하면 상품을 그린다', async () => {
    serveHome(() => SERVER_ERROR);
    renderHome();

    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent('서버와 연결하지 못했어요.');

    serveHome();
    fireEvent.click(within(alert).getByRole('button'));

    await waitFor(() =>
      expect(screen.getByRole('region', { name: FIRST_TITLE })).toBeInTheDocument(),
    );
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  it('ROC-192: 한 섹션이 아직 받는 중이어도 받은 섹션을 먼저 보여 준다(전체 자리표시로 가리지 않는다)', async () => {
    serveHome((categoryId) =>
      categoryId === MIDDLE_CATEGORY_IDS.noodle ? 'no-response' : undefined,
    );
    renderHome();

    expect(await screen.findByRole('region', { name: FIRST_TITLE })).toBeInTheDocument();
    expect(screen.queryByText('홈 상품을 불러오는 중')).not.toBeInTheDocument();
    expect(screen.getByText(LOADING_NOODLE)).toBeInTheDocument();
  });
});

describe('홈 섹션 리뷰 반영 (ROC-192)', () => {
  const NOT_FOUND: MockApiReply = { status: 404, data: errorBody('NOT_FOUND', '없는 분류') };

  async function advanceTicks(rounds: number) {
    for (let round = 0; round < rounds; round += 1) {
      await act(async () => {
        await vi.advanceTimersByTimeAsync(10_000);
      });
    }
  }

  /** 다시 받은 결과가 화면에 반영되고 후속 조회가 나갈 때까지 잠깐 기다린다(알림이 다음 작업 틱에 나간다). */
  async function settle() {
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 80));
    });
  }

  function renderHomeWithClient() {
    const queryClient = createTestQueryClient();
    queryClient.setQueryData(CATEGORIES_QUERY_KEY, SHOP_CATEGORY_MOCKS);
    renderWithRouteSource('/home', createStaticAuthSource(TEST_AUTH_STATES.consumerComplete), {
      queryClient,
    });
    return queryClient;
  }

  it('ROC-192: 모든 섹션이 실패한 오류 안내는 10초 자동 재조회가 진행되는 동안에도 유지된다(전체 자리표시로 깜빡이지 않는다)', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    let isSlow = false;
    serveHome(() => ({ ...SERVER_ERROR, delayMs: isSlow ? 3000 : undefined }));
    renderHome();
    await screen.findByRole('alert');
    const callsBefore = productCalls().length;
    isSlow = true;

    await act(async () => {
      await vi.advanceTimersByTimeAsync(10_000);
    });

    // 다시 받는 요청이 나가 있고(응답은 3초 뒤), 그동안에도 오류 안내가 남는다.
    expect(productCalls().length).toBeGreaterThan(callsBefore);
    expect(screen.getByRole('alert')).toBeInTheDocument();
    expect(screen.queryByText('홈 상품을 불러오는 중')).not.toBeInTheDocument();
  });

  it('ROC-192: 같은 화면에서는 창 포커스·재연결 때 받은 섹션을 다시 받지 않는다', async () => {
    renderHome();
    await screen.findByRole('region', { name: NOODLE_TITLE });
    const callsBefore = productCalls().length;

    act(() => {
      focusManager.setFocused(false);
      focusManager.setFocused(true);
      onlineManager.setOnline(false);
      onlineManager.setOnline(true);
    });
    await act(async () => {
      await Promise.resolve();
    });

    expect(productCalls()).toHaveLength(callsBefore);
    expect(sectionTitles()).toEqual([FIRST_TITLE, NOODLE_TITLE]);
  });

  it('ROC-192: 받은 섹션이 나중에 0개로 바뀌어도 다른 후보로 바꾸지 않는다', async () => {
    const queryClient = renderHomeWithClient();
    await screen.findByRole('region', { name: NOODLE_TITLE });
    serveHome((categoryId) =>
      categoryId === MIDDLE_CATEGORY_IDS.frozenMeal
        ? { status: 200, data: { items: [], nextCursor: null } }
        : undefined,
    );

    await act(async () => {
      await queryClient.refetchQueries({ queryKey: ['products'] });
    });
    await settle();

    expect(requestedCategoryIds()).not.toContain(MIDDLE_CATEGORY_IDS.snack);
    expect(screen.queryByText(`${SNACK_TITLE} 상품을 불러오는 중`)).not.toBeInTheDocument();
    expect(screen.getByRole('region', { name: NOODLE_TITLE })).toBeInTheDocument();
  });

  it('ROC-192: 0개여서 바뀐 후보가 나중에 상품을 받아도 섹션 구성은 그대로다', async () => {
    // 밀키트는 목 상품이 없어 0개로 오고, 다음 후보(라면/면류)가 대신 쓰인다.
    mockHomeSectionOrder([
      HOME_CODES.frozenMeal,
      HOME_CODES.mealKit,
      HOME_CODES.noodle,
      HOME_CODES.snack,
      HOME_CODES.iceCream,
    ]);
    const queryClient = renderHomeWithClient();
    await screen.findByRole('region', { name: NOODLE_TITLE });
    expect(sectionTitles()).toEqual([FIRST_TITLE, NOODLE_TITLE]);
    const frozen = resolveHomeSectionTargets(SHOP_CATEGORY_MOCKS.items)[0];
    serveHome((categoryId) =>
      categoryId === MEAL_KIT_ID
        ? { status: 200, data: homeProductsResponse(frozen, 4) }
        : undefined,
    );

    await act(async () => {
      await queryClient.refetchQueries({ queryKey: ['products'] });
    });
    await settle();

    expect(sectionTitles()).toEqual([FIRST_TITLE, NOODLE_TITLE]);
  });

  it('ROC-192: 4xx로 실패한 섹션은 자동으로 다시 받지 않고, 0개 후보처럼 다음 후보로 바꿔 채운다', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    serveHome((categoryId) => (categoryId === MIDDLE_CATEGORY_IDS.noodle ? NOT_FOUND : undefined));
    renderHome();

    expect(await screen.findByRole('region', { name: SNACK_TITLE })).toBeInTheDocument();
    await advanceTicks(3);

    const noodleCalls = requestedCategoryIds().filter((id) => id === MIDDLE_CATEGORY_IDS.noodle);
    expect(noodleCalls).toHaveLength(1);
    expect(screen.queryByText(LOADING_NOODLE)).not.toBeInTheDocument();
    expect(sectionTitles()).toEqual([FIRST_TITLE, SNACK_TITLE]);
  });

  it('ROC-192: 연결 실패(응답 없음)는 자동으로 다시 받아 채운다', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    let isDown = true;
    serveHome((categoryId) =>
      categoryId === MIDDLE_CATEGORY_IDS.noodle && isDown ? 'network-error' : undefined,
    );
    renderHome();
    await screen.findByText(LOADING_NOODLE);
    isDown = false;

    await advanceTicks(1);

    expect(await screen.findByRole('region', { name: NOODLE_TITLE })).toBeInTheDocument();
  });

  it('ROC-192: 모든 후보가 4xx로 실패하면 후보를 모두 시도한 뒤 홈 오류 안내를 보이고, 다시 시도하면 처음부터 다시 고른다', async () => {
    serveHome(() => NOT_FOUND);
    renderHome();

    const alert = await screen.findByRole('alert');
    expect(new Set(requestedCategoryIds()).size).toBe(5);
    expect(screen.queryByRole('region', { name: FIRST_TITLE })).not.toBeInTheDocument();

    serveHome();
    fireEvent.click(within(alert).getByRole('button'));

    expect(await screen.findByRole('region', { name: FIRST_TITLE })).toBeInTheDocument();
    expect(await screen.findByRole('region', { name: NOODLE_TITLE })).toBeInTheDocument();
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  it('ROC-192: 숨은 탭에서는 자동 재조회를 하지 않는다', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    serveHome((categoryId) =>
      categoryId === MIDDLE_CATEGORY_IDS.noodle ? SERVER_ERROR : undefined,
    );
    renderHome();
    await screen.findByText(LOADING_NOODLE);
    const callsBefore = productCalls().length;

    act(() => {
      focusManager.setFocused(false);
    });
    await advanceTicks(3);

    expect(productCalls()).toHaveLength(callsBefore);
  });
});

describe('ConsumerHomeContainer 분류 연동 (ROC-36)', () => {
  // id가 시드와 다른 환경(기존 DB는 id를 유지한다). 배너·섹션이 id가 아니라 네이버 분류 코드로 분류를 찾는지 확인한다.
  const SHIFT = 500;
  const shifted: CategoryItem[] = SHOP_CATEGORY_MOCKS.items.map((item) => ({
    ...item,
    id: item.id + SHIFT,
    parentCategoryId: item.parentCategoryId === null ? null : item.parentCategoryId + SHIFT,
  }));

  /** 분류 목록 응답을 정한다. 목록이면 상품 요청도 그 분류 id로 응답하고, 응답이면(오류 등) 분류 목록만 그 응답으로 둔다. */
  function serveCategories(items: readonly CategoryItem[] | MockApiReply) {
    if (Array.isArray(items)) {
      serveHome(() => undefined, items);
      return;
    }
    server?.restore();
    server = mockApi((call) => {
      if (call.url !== '/categories') {
        return { status: 500, data: errorBody('UNEXPECTED', '부르면 안 되는 요청') };
      }
      return items as MockApiReply;
    });
  }

  function renderHomeWithApiCategories() {
    return renderWithRoute('/home', TEST_AUTH_STATES.consumerComplete, { categories: null });
  }

  it('ROC-36: 분류를 불러오는 동안 홈 자리표시를 보이고, 받으면 코드로 찾은 실제 분류 id로 배너·전체보기를 연결한다', async () => {
    serveCategories(shifted);

    renderHomeWithApiCategories();

    expect(screen.getByText('홈 상품을 불러오는 중')).toBeInTheDocument();
    const banner = await screen.findByRole('link', { name: '냉동/간편조리식품 둘러보기' });
    expect(banner).toHaveAttribute(
      'href',
      `/shop?categoryId=${MIDDLE_CATEGORY_IDS.frozenMeal + SHIFT}`,
    );
    expect(screen.getByRole('link', { name: '라면/면류 전체보기' })).toHaveAttribute(
      'href',
      `/shop?categoryId=${MIDDLE_CATEGORY_IDS.noodle + SHIFT}`,
    );
    // 목 상품은 분류 id가 아니라 코드로 걸러져 id가 달라도 섹션에 보인다.
    const section = await screen.findByRole('region', { name: NOODLE_TITLE });
    expect(within(section).getAllByRole('listitem')).toHaveLength(4);
    expect(screen.getAllByText('01 / 05').length).toBeGreaterThan(0);
  });

  it('ROC-36: 분류 조회가 실패하면 오류 안내를 보이고, 배너·섹션 링크는 만들지 않는다. 다시 시도하면 그린다', async () => {
    serveCategories({ status: 500, data: errorBody('INTERNAL_ERROR', '서버 내부 오류') });
    renderHomeWithApiCategories();

    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent('카테고리를 불러오지 못했어요 서버와 연결하지 못했어요.');
    expect(screen.queryByRole('link', { name: /둘러보기/ })).not.toBeInTheDocument();
    expect(screen.queryByRole('link', { name: /전체보기/ })).not.toBeInTheDocument();

    serveCategories(SHOP_CATEGORY_MOCKS.items);
    fireEvent.click(within(alert).getByRole('button', { name: '다시 시도' }));

    expect(await screen.findByRole('region', { name: FIRST_TITLE })).toBeInTheDocument();
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  it('ROC-36: 코드를 찾지 못한 배너·섹션은 빼고 찾은 것만 그린다(빈 링크·잘못된 id로 가지 않는다)', async () => {
    // 라면/면류(50013960) 코드가 없는 환경.
    serveCategories(
      SHOP_CATEGORY_MOCKS.items.filter((item) => item.naverCategoryCode !== '50013960'),
    );
    renderHomeWithApiCategories();

    expect(await screen.findByRole('region', { name: FIRST_TITLE })).toBeInTheDocument();
    // 찾지 못한 후보는 빼고 다음 후보(스낵/과자)가 섹션이 된다.
    expect(await screen.findByRole('region', { name: SNACK_TITLE })).toBeInTheDocument();
    expect(screen.queryByRole('region', { name: '라면/면류' })).not.toBeInTheDocument();
    expect(screen.queryByRole('link', { name: '라면/면류 둘러보기' })).not.toBeInTheDocument();
    expect(screen.getAllByText('01 / 04').length).toBeGreaterThan(0);
    const hrefs = screen
      .getAllByRole('link')
      .map((link) => link.getAttribute('href') ?? '')
      .filter((href) => href.startsWith('/shop?categoryId='));
    expect(hrefs.length).toBeGreaterThan(0);
    expect(hrefs.every((href) => /^\/shop\?categoryId=\d+$/.test(href))).toBe(true);
  });

  it('ROC-36: 분류가 하나도 맞지 않으면 배너·섹션 없이 진열 상품 없음 안내를 보인다', async () => {
    serveCategories([]);
    renderHomeWithApiCategories();

    expect(
      await screen.findByRole('heading', { name: '아직 진열된 상품이 없어요' }),
    ).toBeInTheDocument();
    expect(screen.queryByRole('region', { name: '오늘의 장보기' })).not.toBeInTheDocument();
    expect(screen.queryByRole('link', { name: /둘러보기|전체보기/ })).not.toBeInTheDocument();
  });

  it('ROC-36: 코드를 못 찾아 배너·섹션을 뺄 때 못 찾은 코드를 console.warn으로 한 번만 남긴다(화면은 조용히 생략)', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    serveCategories(
      SHOP_CATEGORY_MOCKS.items.filter((item) => item.naverCategoryCode !== '50013960'),
    );
    renderHomeWithApiCategories();
    await screen.findByRole('region', { name: FIRST_TITLE });

    const homeWarnings = warn.mock.calls.filter(([message]) =>
      String(message).startsWith('[home]'),
    );
    expect(homeWarnings).toHaveLength(1);
    expect(String(homeWarnings[0][0])).toContain('banner-noodle(50013960)');
    expect(String(homeWarnings[0][0])).toContain('라면/면류(50013960)');
    expect(screen.queryByRole('region', { name: '라면/면류' })).not.toBeInTheDocument();
    warn.mockRestore();
  });

  it('ROC-36: 모두 찾으면 경고하지 않는다', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    serveCategories(SHOP_CATEGORY_MOCKS.items);
    renderHomeWithApiCategories();
    await screen.findByRole('region', { name: FIRST_TITLE });

    expect(warn.mock.calls.filter(([message]) => String(message).startsWith('[home]'))).toEqual([]);
    warn.mockRestore();
  });
});
