import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { errorBody, mockApi, type MockApiCall, type MockApiReply } from '../../test/mockApi';
import { visibleText } from '../../test/visibleText';
import {
  LOCATION_SEARCH_TEST_ID,
  renderWithRoute,
  TEST_AUTH_STATES,
} from '../../test/renderWithRoute';
import {
  CLOSED_SUB_ID,
  FOOD_CATEGORY_ID,
  MIDDLE_CATEGORY_IDS,
  SHOP_CATEGORY_MOCKS,
  SHOP_CATEGORY_MOCKS_WITH_CLOSED,
} from './categoryMocks';

/*
 * ROC-232 장보기 소분류 패널. 주소 쿼리(categoryId, keyword)가 원본이고 GET /categories의 소분류로 패널을 그린다.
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

function chips() {
  return within(screen.getByRole('group', { name: '분류' }));
}

function panel(middleName: string) {
  return screen.queryByRole('group', { name: `${middleName} 소분류` });
}

function labelOf(chip: HTMLElement) {
  return visibleText(chip);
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

describe('ShopContainer 소분류 패널 (ROC-232)', () => {
  it('ROC-232: 소분류가 있는 중분류로 들어오면 선택한 칩에 ▾가 붙고, 누르면 중분류 칩이 첫 칩(선택 상태)인 소분류 패널이 열린다', async () => {
    await renderShop(`/shop?categoryId=${NOODLE}`);

    const chip = chips().getByRole('button', { name: '라면/면류' });
    expect(labelOf(chip)).toBe('라면/면류 ▾');
    expect(chip).toHaveAttribute('aria-pressed', 'true');
    expect(panel('라면/면류')).not.toBeInTheDocument();

    fireEvent.click(chip, { detail: 1 });

    const group = within(panel('라면/면류') as HTMLElement);
    expect(group.getAllByRole('button').map((button) => button.textContent)).toEqual([
      '라면/면류',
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
    expect(group.getAllByRole('button', { pressed: true }).map((b) => b.textContent)).toEqual([
      '라면/면류',
    ]);
    expect(calls()).toEqual([`GET /products?categoryId=${NOODLE}`]);
  });

  it('ROC-232: 소분류로 들어오면 선택한 중분류 칩에 "중분류 › 소분류"가 쓰이고, 패널 맨 앞에서 그 소분류가 선택 표시된다', async () => {
    await renderShop(`/shop?categoryId=${CUP_NOODLE}`);

    const chip = chips().getByRole('button', { name: '라면/면류 컵라면' });
    expect(labelOf(chip)).toBe('라면/면류 › 컵라면 ▾');
    expect(chip).toHaveAttribute('aria-pressed', 'true');

    fireEvent.click(chip, { detail: 1 });

    const group = within(panel('라면/면류') as HTMLElement);
    const names = group.getAllByRole('button').map((button) => button.textContent);
    expect(names.slice(0, 4)).toEqual(['라면/면류', '컵라면', '봉지라면', '비빔면']);
    // 소분류를 골랐으므로 그 소분류만 선택 상태이고 중분류 칩은 일반 상태다.
    expect(group.getAllByRole('button', { pressed: true }).map((b) => b.textContent)).toEqual([
      '컵라면',
    ]);
    // 상품은 소분류 id로 걸러진다.
    expect(calls()).toEqual([`GET /products?categoryId=${CUP_NOODLE}`]);
  });

  it('ROC-232: 패널에서 소분류를 고르면 그 소분류로 거르고(검색어 유지) 패널이 닫히며 칩 글자가 바뀐다', async () => {
    await renderShop(`/shop?categoryId=${NOODLE}&keyword=${ENCODED_KEYWORD}`);
    fireEvent.click(chips().getByRole('button', { name: '라면/면류' }), { detail: 1 });

    fireEvent.click(
      within(panel('라면/면류') as HTMLElement).getByRole('button', { name: '컵라면' }),
    );

    await waitFor(() =>
      expect(calls()).toContain(
        `GET /products?categoryId=${CUP_NOODLE}&keyword=${ENCODED_KEYWORD}`,
      ),
    );
    expect(screen.getByTestId(LOCATION_SEARCH_TEST_ID)).toHaveTextContent(
      `?categoryId=${CUP_NOODLE}&keyword=${ENCODED_KEYWORD}`,
    );
    expect(panel('라면/면류')).not.toBeInTheDocument();
    const chip = chips().getByRole('button', { name: '라면/면류 컵라면' });
    expect(labelOf(chip)).toBe('라면/면류 › 컵라면 ▾');
    expect(chip).toHaveFocus();
  });

  it('ROC-232: 패널의 중분류 칩을 누르면 그 중분류로 돌아가고(검색어 유지) 패널이 닫히며 중분류 칩이 선택 상태가 된다', async () => {
    await renderShop(`/shop?categoryId=${CUP_NOODLE}&keyword=${ENCODED_KEYWORD}`);
    fireEvent.click(chips().getByRole('button', { name: /라면\/면류/ }), { detail: 1 });

    fireEvent.click(
      within(panel('라면/면류') as HTMLElement).getByRole('button', { name: '라면/면류 전체' }),
    );

    await waitFor(() =>
      expect(screen.getByTestId(LOCATION_SEARCH_TEST_ID)).toHaveTextContent(
        `?categoryId=${NOODLE}&keyword=${ENCODED_KEYWORD}`,
      ),
    );
    await waitFor(() =>
      expect(calls()).toContain(`GET /products?categoryId=${NOODLE}&keyword=${ENCODED_KEYWORD}`),
    );
    expect(panel('라면/면류')).not.toBeInTheDocument();
    const chip = chips().getByRole('button', { name: '라면/면류' });
    expect(labelOf(chip)).toBe('라면/면류 ▾');
    fireEvent.click(chip, { detail: 1 });
    expect(
      within(panel('라면/면류') as HTMLElement)
        .getAllByRole('button', { pressed: true })
        .map((button) => button.textContent),
    ).toEqual(['라면/면류']);
  });

  it('ROC-232: 선택하지 않은 다른 중분류 칩을 누르면 바로 그 중분류로 이동하고(패널 없음), 선택된 새 칩에 ▾가 붙는다', async () => {
    await renderShop(`/shop?categoryId=${CUP_NOODLE}`);

    fireEvent.click(chips().getByRole('button', { name: '스낵/과자' }), { detail: 1 });

    await waitFor(() =>
      expect(screen.getByTestId(LOCATION_SEARCH_TEST_ID)).toHaveTextContent(
        `?categoryId=${MIDDLE_CATEGORY_IDS.snack}`,
      ),
    );
    expect(panel('스낵/과자')).not.toBeInTheDocument();
    expect(labelOf(chips().getByRole('button', { name: '스낵/과자' }))).toBe('스낵/과자 ▾');
    expect(chips().getByRole('button', { name: '라면/면류' })).toHaveTextContent(/^라면\/면류$/);

    // 소분류가 없는 중분류는 선택해도 화살표가 없다.
    fireEvent.click(chips().getByRole('button', { name: '밀키트' }), { detail: 1 });
    await waitFor(() =>
      expect(labelOf(chips().getByRole('button', { name: '밀키트' }))).toBe('밀키트'),
    );
    expect(chips().getByRole('button', { name: '밀키트' })).not.toHaveAttribute('aria-expanded');
  });

  it('ROC-232: 전체 칩이나 대분류 id로 들어오면 화살표도 패널도 없다', async () => {
    const { unmount } = await renderShop('/shop');
    expect(document.querySelector('.size-4[data-icon="chevDown"]')).toBeNull();
    unmount();
    server?.restore();

    await renderShop(`/shop?categoryId=${FOOD_CATEGORY_ID}`);
    expect(document.querySelector('.size-4[data-icon="chevDown"]')).toBeNull();
  });

  it('ROC-232: 준비 중(isOpen=false) 소분류는 패널에 보이지 않는다(ROC-35 규칙)', async () => {
    await renderShop(`/shop?categoryId=${NOODLE}`, SHOP_CATEGORY_MOCKS_WITH_CLOSED);

    fireEvent.click(chips().getByRole('button', { name: '라면/면류' }), { detail: 1 });

    const group = within(panel('라면/면류') as HTMLElement);
    expect(group.getByRole('button', { name: '봉지라면' })).toBeInTheDocument();
    expect(group.queryByRole('button', { name: '준비 중 소분류' })).not.toBeInTheDocument();
  });

  it('ROC-232: 주소가 준비 중 소분류 id면 칩에는 중분류 이름만 쓰고 패널에서도 선택 표시하지 않는다(주소·상품 조회는 그대로)', async () => {
    await renderShop(`/shop?categoryId=${CLOSED_SUB_ID}`, SHOP_CATEGORY_MOCKS_WITH_CLOSED);

    const chip = chips().getByRole('button', { name: '라면/면류' });
    expect(labelOf(chip)).toBe('라면/면류 ▾');
    fireEvent.click(chip, { detail: 1 });
    // 선택된 소분류가 없는 것으로 보고 중분류 칩이 선택 상태다.
    expect(
      within(panel('라면/면류') as HTMLElement)
        .getAllByRole('button', { pressed: true })
        .map((button) => button.textContent),
    ).toEqual(['라면/면류']);
    expect(screen.getByTestId(LOCATION_SEARCH_TEST_ID)).toHaveTextContent(
      `?categoryId=${CLOSED_SUB_ID}`,
    );
    expect(calls()).toEqual([`GET /products?categoryId=${CLOSED_SUB_ID}`]);
  });

  it('ROC-232: 분류를 불러오는 동안과 분류 조회가 실패했을 때는 화살표도 패널도 없다', async () => {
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
    expect(document.querySelector('.size-4[data-icon="chevDown"]')).toBeNull();

    shouldFail = false;
    fireEvent.click(within(alert).getByRole('button', { name: '다시 시도' }));
    await screen.findByText('분류를 불러오는 중');
    expect(document.querySelector('.size-4[data-icon="chevDown"]')).toBeNull();

    expect(await chips().findByRole('button', { name: '라면/면류 컵라면' })).toBeInTheDocument();
  });
});
