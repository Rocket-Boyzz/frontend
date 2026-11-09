import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { errorBody, mockApi, type MockApiCall, type MockApiReply } from '../../test/mockApi';
import {
  LOCATION_SEARCH_TEST_ID,
  renderWithRoute,
  TEST_AUTH_STATES,
} from '../../test/renderWithRoute';
import {
  FOOD_CATEGORY_ID,
  MIDDLE_CATEGORY_IDS,
  SHOP_CATEGORY_MOCKS,
  SHOP_CATEGORY_MOCKS_WITH_CLOSED,
} from './categoryMocks';

/*
 * ROC-232 장보기 소분류 칩 줄. 주소 쿼리(categoryId, keyword)가 원본이고 GET /categories의 소분류로 줄을 그린다.
 * 분류 목 데이터(시드 모양)는 라면/면류(4) 아래 봉지라면(7)·컵라면(8)…, 스낵/과자(3) 아래 스낵(17)…이 있고 밀키트(5)는 소분류가 없다.
 */
const NOODLE = MIDDLE_CATEGORY_IDS.noodle;
const CUP_NOODLE = 8;
const KEYWORD = '마라';
const ENCODED_KEYWORD = encodeURIComponent(KEYWORD);

const PRODUCTS_REPLY: MockApiReply = {
  status: 200,
  data: {
    items: [
      {
        id: 'p-1',
        productType: 'existing',
        categoryId: CUP_NOODLE,
        name: '불맛 마라 비빔면',
        price: 4500,
        unitLabel: '130g×4',
        imageUrl: '',
      },
    ],
    nextCursor: null,
  },
};

let server: ReturnType<typeof mockApi> | undefined;

afterEach(() => {
  server?.restore();
  server = undefined;
  vi.restoreAllMocks();
});

function calls() {
  return (server?.calls ?? []).map((call: MockApiCall) => `${call.method} ${call.url}`);
}

function subGroup(middleName: string) {
  return screen.getByRole('group', { name: `${middleName} 소분류` });
}

function buttonNames(group: HTMLElement) {
  return within(group)
    .getAllByRole('button')
    .map((button) => button.textContent);
}

function pressedNames(group: HTMLElement) {
  return within(group)
    .getAllByRole('button')
    .filter((button) => button.getAttribute('aria-pressed') === 'true')
    .map((button) => button.textContent);
}

async function renderShop(path: string, categories?: typeof SHOP_CATEGORY_MOCKS | null) {
  server = mockApi(() => PRODUCTS_REPLY);
  const view = renderWithRoute(
    path,
    TEST_AUTH_STATES.consumerComplete,
    categories === undefined ? {} : { categories },
  );
  await screen.findByRole('link', { name: /불맛 마라 비빔면/ });
  return view;
}

describe('ShopContainer 소분류 칩 줄 (ROC-232)', () => {
  it('ROC-232: 중분류로 들어오면 그 중분류의 소분류 칩 줄이 보이고 "전체"가 선택 상태다', async () => {
    await renderShop(`/shop?categoryId=${NOODLE}`);

    const group = subGroup('라면/면류');
    expect(buttonNames(group)).toEqual([
      '전체',
      '봉지라면',
      '컵라면',
      '비빔면',
      '냉면',
      '짜장면',
      '우동',
      '쌀국수',
      '파스타면',
      '두부면',
      '소면·국수',
    ]);
    expect(pressedNames(group)).toEqual(['전체']);
    expect(pressedNames(screen.getByRole('group', { name: '분류' }))).toEqual(['라면/면류']);
    expect(calls()).toEqual([`GET /products?categoryId=${NOODLE}`]);
  });

  it('ROC-232: 소분류로 들어오면 부모 중분류 칩과 그 소분류 칩이 함께 선택되고, 소분류가 "전체" 다음 맨 앞이다', async () => {
    await renderShop(`/shop?categoryId=${CUP_NOODLE}`);

    const group = subGroup('라면/면류');
    expect(pressedNames(group)).toEqual(['컵라면']);
    expect(buttonNames(group).slice(0, 3)).toEqual(['전체', '컵라면', '봉지라면']);
    expect(pressedNames(screen.getByRole('group', { name: '분류' }))).toEqual(['라면/면류']);
    // 상품은 소분류 id로 걸러진다.
    expect(calls()).toEqual([`GET /products?categoryId=${CUP_NOODLE}`]);
  });

  it('ROC-232: 소분류 칩을 누르면 그 소분류로 상품을 거르고 검색어는 유지한다', async () => {
    await renderShop(`/shop?categoryId=${NOODLE}&keyword=${ENCODED_KEYWORD}`);

    fireEvent.click(within(subGroup('라면/면류')).getByRole('button', { name: '컵라면' }));

    await waitFor(() =>
      expect(calls()).toContain(
        `GET /products?categoryId=${CUP_NOODLE}&keyword=${ENCODED_KEYWORD}`,
      ),
    );
    expect(screen.getByTestId(LOCATION_SEARCH_TEST_ID)).toHaveTextContent(
      `?categoryId=${CUP_NOODLE}&keyword=${ENCODED_KEYWORD}`,
    );
    expect(pressedNames(subGroup('라면/면류'))).toEqual(['컵라면']);
    expect(pressedNames(screen.getByRole('group', { name: '분류' }))).toEqual(['라면/면류']);
  });

  it('ROC-232: 소분류 줄의 "전체"를 누르면 중분류 전체로 돌아가고 검색어는 유지한다', async () => {
    await renderShop(`/shop?categoryId=${CUP_NOODLE}&keyword=${ENCODED_KEYWORD}`);

    fireEvent.click(within(subGroup('라면/면류')).getByRole('button', { name: '전체' }));

    await waitFor(() =>
      expect(screen.getByTestId(LOCATION_SEARCH_TEST_ID)).toHaveTextContent(
        `?categoryId=${NOODLE}&keyword=${ENCODED_KEYWORD}`,
      ),
    );
    expect(pressedNames(subGroup('라면/면류'))).toEqual(['전체']);
    await waitFor(() =>
      expect(calls()).toContain(`GET /products?categoryId=${NOODLE}&keyword=${ENCODED_KEYWORD}`),
    );
  });

  it('ROC-232: 다른 중분류 칩을 누르면 소분류 줄이 그 중분류의 소분류로 바뀌고, 소분류가 없는 중분류는 줄이 없다', async () => {
    await renderShop(`/shop?categoryId=${CUP_NOODLE}`);

    const middleChips = within(screen.getByRole('group', { name: '분류' }));
    fireEvent.click(middleChips.getByRole('button', { name: '스낵/과자' }));

    const group = await screen.findByRole('group', { name: '스낵/과자 소분류' });
    expect(pressedNames(group)).toEqual(['전체']);
    expect(within(group).getByRole('button', { name: '초콜릿' })).toBeInTheDocument();
    expect(screen.queryByRole('group', { name: '라면/면류 소분류' })).not.toBeInTheDocument();

    fireEvent.click(middleChips.getByRole('button', { name: '밀키트' }));
    await waitFor(() =>
      expect(screen.queryByRole('group', { name: /소분류/ })).not.toBeInTheDocument(),
    );
  });

  it('ROC-232: 전체 칩으로 들어오거나 대분류 id로 들어오면 소분류 줄이 없다', async () => {
    const { unmount } = await renderShop('/shop');
    expect(screen.queryByRole('group', { name: /소분류/ })).not.toBeInTheDocument();
    unmount();
    server?.restore();

    await renderShop(`/shop?categoryId=${FOOD_CATEGORY_ID}`);
    expect(screen.queryByRole('group', { name: /소분류/ })).not.toBeInTheDocument();
  });

  it('ROC-232: 준비 중(isOpen=false) 소분류는 칩으로 보이지 않는다(ROC-35 규칙)', async () => {
    await renderShop(`/shop?categoryId=${NOODLE}`, SHOP_CATEGORY_MOCKS_WITH_CLOSED);

    const group = subGroup('라면/면류');
    expect(within(group).getByRole('button', { name: '봉지라면' })).toBeInTheDocument();
    expect(within(group).queryByRole('button', { name: '준비 중 소분류' })).not.toBeInTheDocument();
  });

  it('ROC-232: 분류를 불러오는 동안과 분류 조회가 실패했을 때는 소분류 줄을 그리지 않는다', async () => {
    let shouldFail = true;
    server = mockApi((call) => {
      if (call.url !== '/categories') return PRODUCTS_REPLY;
      return shouldFail
        ? { status: 500, data: errorBody('INTERNAL_ERROR', '서버 내부 오류') }
        : { status: 200, data: SHOP_CATEGORY_MOCKS, delayMs: 100 };
    });

    renderWithRoute(`/shop?categoryId=${CUP_NOODLE}`, TEST_AUTH_STATES.consumerComplete, {
      categories: null,
    });

    const alert = await screen.findByRole('alert');
    expect(screen.queryByRole('group', { name: /소분류/ })).not.toBeInTheDocument();

    shouldFail = false;
    fireEvent.click(within(alert).getByRole('button', { name: '다시 시도' }));
    await screen.findByText('분류를 불러오는 중');
    expect(screen.queryByRole('group', { name: /소분류/ })).not.toBeInTheDocument();

    expect(await screen.findByRole('group', { name: '라면/면류 소분류' })).toBeInTheDocument();
  });
});
