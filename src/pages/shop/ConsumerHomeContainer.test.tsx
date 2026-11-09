import { act, fireEvent, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { errorBody, mockApi, type MockApiReply } from '../../test/mockApi';
import { LOCATION_TEST_ID, renderWithRoute, TEST_AUTH_STATES } from '../../test/renderWithRoute';
import { WORLD_CUP_COMING_SOON_MESSAGE } from './homeMessages';
import { MIDDLE_CATEGORY_IDS, SHOP_CATEGORY_MOCKS } from './categoryMocks';
import { HOME_SECTION_DEFINITIONS } from './homeSections';
import type { CategoryItem } from '../biz/productCreateTypes';

type FetchHomeSectionProducts = typeof import('./homeProducts').fetchHomeSectionProducts;

const source = vi.hoisted(() => ({ fetch: vi.fn() }));

vi.mock('./homeProducts', async (importOriginal) => {
  const actual = await importOriginal<typeof import('./homeProducts')>();
  return { ...actual, fetchHomeSectionProducts: source.fetch };
});

let actualFetch: FetchHomeSectionProducts;
let server: ReturnType<typeof mockApi> | undefined;

beforeEach(async () => {
  const actual = await vi.importActual<typeof import('./homeProducts')>('./homeProducts');
  actualFetch = actual.fetchHomeSectionProducts;
  source.fetch.mockReset();
  source.fetch.mockImplementation(actualFetch);
  // 홈은 이벤트·API를 부르지 않는다(상품 API 연결은 ROC-192, 노출 이벤트는 그 뒤). 요청이 생기면 아래 calls 확인에서 드러난다.
  server = mockApi(() => ({ status: 500, data: errorBody('UNEXPECTED', '부르면 안 되는 요청') }));
});

afterEach(() => {
  server?.restore();
  server = undefined;
  vi.useRealTimers();
});

function renderHome() {
  return renderWithRoute('/home', TEST_AUTH_STATES.consumerComplete);
}

const FIRST_TITLE = HOME_SECTION_DEFINITIONS[0].title;

describe('ConsumerHomeContainer(SCR-005) (ROC-191)', () => {
  it('ROC-191: 불러오는 동안 자리표시를 보인 뒤 분류별 섹션과 배너를 그린다', async () => {
    renderHome();

    expect(screen.getByText('홈 상품을 불러오는 중')).toBeInTheDocument();
    for (const { title } of HOME_SECTION_DEFINITIONS) {
      const section = await screen.findByRole('region', { name: title });
      expect(within(section).getAllByRole('listitem')).toHaveLength(4);
    }
    expect(screen.getAllByText('01 / 05').length).toBeGreaterThan(0);
    expect(server?.calls).toEqual([]);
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

    const { title } = HOME_SECTION_DEFINITIONS[1];
    const link = await screen.findByRole('link', { name: `${title} 전체보기` });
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
    expect(screen.queryByText(WORLD_CUP_COMING_SOON_MESSAGE)).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: '참여하기' }));

    expect(screen.getByText(WORLD_CUP_COMING_SOON_MESSAGE)).toBeInTheDocument();
    expect(screen.getByTestId(LOCATION_TEST_ID).textContent).toBe('/home');
    expect(server?.calls).toEqual([]);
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

  it('ROC-191: 진열된 상품이 없으면 빈 결과 안내를 보인다', async () => {
    source.fetch.mockResolvedValue([]);
    renderHome();

    expect(
      await screen.findByRole('heading', { name: '아직 진열된 상품이 없어요' }),
    ).toBeInTheDocument();
    expect(screen.queryByRole('region', { name: FIRST_TITLE })).not.toBeInTheDocument();
  });

  it('ROC-191: 조회가 실패하면 오류 안내를 보이고, 다시 시도하면 상품을 그린다', async () => {
    source.fetch.mockRejectedValue(new Error('network'));
    renderHome();

    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent('서버와 연결하지 못했어요.');

    source.fetch.mockImplementation(actualFetch);
    fireEvent.click(within(alert).getByRole('button'));

    await waitFor(() =>
      expect(screen.getByRole('region', { name: FIRST_TITLE })).toBeInTheDocument(),
    );
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  it('ROC-191: 한 섹션만 실패하면 받은 섹션은 그대로 보여 준다', async () => {
    source.fetch.mockImplementation((target: { categoryId: number }, size?: number) =>
      target.categoryId === MIDDLE_CATEGORY_IDS.noodle
        ? Promise.reject(new Error('network'))
        : actualFetch(target as never, size),
    );
    renderHome();

    expect(await screen.findByRole('region', { name: FIRST_TITLE })).toBeInTheDocument();
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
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

  function serveCategories(items: readonly CategoryItem[] | MockApiReply) {
    server?.restore();
    server = mockApi((call) => {
      if (call.url !== '/categories') {
        return { status: 500, data: errorBody('UNEXPECTED', '부르면 안 되는 요청') };
      }
      return Array.isArray(items) ? { status: 200, data: { items } } : (items as MockApiReply);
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
    const section = await screen.findByRole('region', { name: HOME_SECTION_DEFINITIONS[1].title });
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
