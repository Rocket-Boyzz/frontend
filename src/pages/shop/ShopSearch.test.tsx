import { fireEvent, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { mockApi, type MockApiReply } from '../../test/mockApi';
import {
  LOCATION_SEARCH_TEST_ID,
  LOCATION_TEST_ID,
  renderWithRoute,
  TEST_AUTH_STATES,
} from '../../test/renderWithRoute';

/*
 * ROC-35 검색·분류·카테고리 메뉴를 앱 라우트(RoleLayout 헤더 + /shop)에서 확인한다.
 * 앞쪽 테스트는 조건과 상관없이 같은 응답을 주고, 맨 아래 "검색 조건으로 목록 조회"가 요청 주소를 확인한다.
 */

const PRODUCT_REPLY: MockApiReply = {
  status: 200,
  data: {
    items: [
      {
        id: 'p-1',
        productType: 'existing',
        categoryId: 1,
        name: '불맛 마라 비빔면',
        price: 4500,
        unitLabel: '130g×4',
        imageUrl: '',
      },
    ],
    nextCursor: null,
  },
};
const EMPTY_REPLY: MockApiReply = { status: 200, data: { items: [], nextCursor: null } };

let server: ReturnType<typeof mockApi> | undefined;

afterEach(() => {
  server?.restore();
  server = undefined;
});

function renderAt(path: string, reply: MockApiReply = PRODUCT_REPLY) {
  server = mockApi(() => reply);
  return renderWithRoute(path, TEST_AUTH_STATES.consumerComplete);
}

function expectLocation(pathname: string, search: string) {
  expect(screen.getByTestId(LOCATION_TEST_ID)).toHaveTextContent(pathname);
  expect(screen.getByTestId(LOCATION_SEARCH_TEST_ID)).toHaveTextContent(search);
}

function searchFor(keyword: string) {
  const input = screen.getByRole('textbox', { name: '상품 검색' });
  fireEvent.change(input, { target: { value: keyword } });
  fireEvent.submit(screen.getByRole('search'));
}

function chips() {
  return within(screen.getByRole('group', { name: '분류' }));
}

describe('헤더 검색창 → 장보기 검색 결과 (ROC-35)', () => {
  it('ROC-35: 홈에서 검색어를 제출하면 /shop?keyword= 로 가서 “검색어” 검색 결과를 보여 주고 검색창에 검색어가 남는다', async () => {
    renderAt('/home');

    searchFor('  마라 비빔면 ');

    expect(
      await screen.findByRole('heading', { level: 1, name: '“마라 비빔면” 검색 결과' }),
    ).toBeInTheDocument();
    expectLocation('/shop', '?keyword=%EB%A7%88%EB%9D%BC+%EB%B9%84%EB%B9%94%EB%A9%B4');
    expect(screen.getByRole('textbox', { name: '상품 검색' })).toHaveValue('마라 비빔면');
    expect(chips().getByRole('button', { name: '전체' })).toHaveAttribute('aria-pressed', 'true');
  });

  it('ROC-35: 분류를 고른 상태에서 검색하면 분류는 풀고 검색어만 건다', async () => {
    renderAt('/shop?categoryId=5');

    searchFor('콜라');

    await screen.findByRole('heading', { level: 1, name: '“콜라” 검색 결과' });
    expect(screen.getByTestId(LOCATION_SEARCH_TEST_ID)).toHaveTextContent(
      `?keyword=${encodeURIComponent('콜라')}`,
    );
  });

  it('ROC-35: 모바일에서 검색 아이콘 → 전체 화면 검색에 제출하면 /shop?keyword= 로 가고 화면이 닫힌다', async () => {
    renderAt('/home');
    fireEvent.click(await screen.findByRole('button', { name: '상품 검색' }));

    const dialog = within(screen.getByRole('dialog', { name: '상품 검색' }));
    fireEvent.change(dialog.getByRole('textbox', { name: '상품 검색' }), {
      target: { value: '콜라' },
    });
    fireEvent.submit(dialog.getByRole('search'));

    await screen.findByRole('heading', { level: 1, name: '“콜라” 검색 결과' });
    expectLocation('/shop', `?keyword=${encodeURIComponent('콜라')}`);
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('ROC-35: 빈 검색어는 이동하지 않고 입력칸에 포커스를 둔다', async () => {
    renderAt('/home');
    await screen.findByRole('heading', { level: 1 });

    searchFor('   ');

    expectLocation('/home', '');
    expect(screen.getByRole('textbox', { name: '상품 검색' })).toHaveFocus();
  });
});

describe('장보기 분류 칩과 주소 (ROC-35)', () => {
  it('ROC-35: 주소의 categoryId에 맞는 분류 칩이 선택된 상태로 보인다(홈 배너·전체보기 이동)', async () => {
    renderAt('/shop?categoryId=3');

    await screen.findByRole('link', { name: /불맛 마라 비빔면/ });
    expect(chips().getByRole('button', { name: '스낵/과자' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    expect(chips().getByRole('button', { name: '전체' })).toHaveAttribute('aria-pressed', 'false');
  });

  it('ROC-35: 소분류 id로 들어오면 그 소분류의 중분류 칩이 선택된 상태로 보이고 칩 이름에 소분류가 함께 읽힌다(ROC-232)', async () => {
    renderAt('/shop?categoryId=7');

    await screen.findByRole('link', { name: /불맛 마라 비빔면/ });
    expect(chips().getByRole('button', { name: '라면/면류 봉지라면' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
  });

  it('ROC-35: 분류 칩을 누르면 주소의 categoryId가 바뀌고 검색어는 그대로 둔다', async () => {
    renderAt('/shop?keyword=%EB%9D%BC%EB%A9%B4');
    await screen.findByRole('link', { name: /불맛 마라 비빔면/ });

    fireEvent.click(chips().getByRole('button', { name: '밀키트' }));

    expectLocation('/shop', `?categoryId=5&keyword=${encodeURIComponent('라면')}`);
    expect(chips().getByRole('button', { name: '밀키트' })).toHaveAttribute('aria-pressed', 'true');

    fireEvent.click(chips().getByRole('button', { name: '전체' }));

    expectLocation('/shop', `?keyword=${encodeURIComponent('라면')}`);
  });

  it('ROC-35: 분류 칩은 네이버 중분류 5개를 보여 준다', async () => {
    renderAt('/shop');

    await screen.findByRole('link', { name: /불맛 마라 비빔면/ });
    // 전체 + 중분류 5개
    expect(chips().getAllByRole('button')).toHaveLength(6);
  });
});

describe('검색 결과 없음 (ROC-35, Figma 97:251)', () => {
  it('ROC-35: 검색 결과가 없으면 안내와 분류 바로가기를 보여 주고, 바로가기를 누르면 검색어 없이 그 분류로 간다', async () => {
    renderAt('/shop?keyword=%ED%8A%B8%EB%9F%AC%ED%94%8C', EMPTY_REPLY);

    expect(
      await screen.findByRole('heading', { name: '조건에 맞는 상품이 없습니다.' }),
    ).toBeInTheDocument();
    expect(screen.getByText('상품 0개')).toBeInTheDocument();

    const empty = within(screen.getByRole('region', { name: '조건에 맞는 상품이 없습니다.' }));
    fireEvent.click(empty.getByRole('link', { name: '스낵/과자' }));

    expectLocation('/shop', '?categoryId=3');
  });

  it('ROC-35: 전체 상품 보기를 누르면 조건을 모두 푼다', async () => {
    renderAt('/shop?categoryId=3&keyword=%ED%8A%B8%EB%9F%AC%ED%94%8C', EMPTY_REPLY);
    await screen.findByRole('heading', { name: '조건에 맞는 상품이 없습니다.' });

    fireEvent.click(screen.getByRole('link', { name: '전체 상품 보기' }));

    expectLocation('/shop', '');
    expect(screen.getByRole('textbox', { name: '상품 검색' })).toHaveValue('');
  });

  it('ROC-35: 조건 없이 전체 목록이 비면 결과 없음이 아니라 진열 상품 없음 안내다', async () => {
    renderAt('/shop', EMPTY_REPLY);

    expect(await screen.findByText('아직 진열된 상품이 없어요')).toBeInTheDocument();
    expect(screen.queryByText('조건에 맞는 상품이 없습니다.')).not.toBeInTheDocument();
  });
});

describe('카테고리 메뉴 (ROC-35, Figma 187:1756·187:1965·187:2159)', () => {
  it('ROC-35: 홈에서 카테고리에 마우스를 올려 소분류를 누르면 /shop?categoryId= 로 가고 메뉴가 닫힌다', async () => {
    renderAt('/home');
    // 모바일 헤더에도 같은 이름의 버튼이 있어 데스크톱 헤더 버튼은 메뉴 컨트롤(aria-expanded)로 고른다.
    const button = (await screen.findAllByRole('button', { name: '카테고리' })).find((candidate) =>
      candidate.hasAttribute('aria-expanded'),
    ) as HTMLElement;

    fireEvent.mouseEnter(button);
    fireEvent.mouseEnter(screen.getByRole('link', { name: /스낵\/과자/ }));
    fireEvent.click(
      within(screen.getByRole('list', { name: '소분류' })).getByRole('link', { name: '스낵' }),
    );

    expectLocation('/shop', '?categoryId=17');
    expect(screen.queryByRole('navigation', { name: '전체 카테고리' })).not.toBeInTheDocument();
  });

  it('ROC-35: 장보기에서도 같은 메뉴가 열리고 중분류를 누르면 그 분류 칩이 선택된다', async () => {
    renderAt('/shop');
    await screen.findByRole('link', { name: /불맛 마라 비빔면/ });

    // 칩 줄의 모바일 '카테고리' 칩과 이름이 같아 데스크톱 헤더 버튼은 메뉴 컨트롤(aria-expanded)로 고른다.
    const headerButton = screen
      .getAllByRole('button', { name: '카테고리' })
      .find((button) => button.hasAttribute('aria-expanded'));
    fireEvent.mouseEnter(headerButton as HTMLElement);
    fireEvent.click(
      within(screen.getByRole('list', { name: '중분류' })).getByRole('link', { name: /밀키트/ }),
    );

    expectLocation('/shop', '?categoryId=5');
    expect(chips().getByRole('button', { name: '밀키트' })).toHaveAttribute('aria-pressed', 'true');
  });

  it('ROC-35: 모바일 카테고리 칩을 누르면 전체 화면이 열리고, 소분류를 누르면 이동하며 닫힌다', async () => {
    renderAt('/shop');
    await screen.findByRole('link', { name: /불맛 마라 비빔면/ });
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();

    // 데스크톱 헤더의 버튼은 메뉴 밖 칩 줄에 없다. 칩 줄의 '카테고리' 칩은 분류 그룹 밖에 있다.
    const chipRow = screen.getByRole('group', { name: '분류' }).parentElement as HTMLElement;
    fireEvent.click(within(chipRow).getByRole('button', { name: '카테고리' }));

    const sheet = within(screen.getByRole('dialog', { name: '카테고리' }));
    fireEvent.click(sheet.getByRole('button', { name: '스낵/과자' }));
    fireEvent.click(sheet.getByRole('link', { name: /쿠키·비스킷/ }));

    expectLocation('/shop', '?categoryId=18');
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });
});

function listItem(id: string, name: string) {
  return {
    id,
    productType: 'existing',
    categoryId: 1,
    name,
    price: 4500,
    unitLabel: '130g×4',
    imageUrl: '',
  };
}

describe('검색 조건으로 목록 조회 (ROC-35)', () => {
  const KEYWORD_QUERY = `keyword=${encodeURIComponent('라면')}`;

  function calls() {
    return (server?.calls ?? []).map((call) => `${call.method} ${call.url}`);
  }

  it('ROC-35: 주소의 분류·검색어를 GET /products에 넘긴다(중분류 id 그대로, 하위 분류는 서버가 포함)', async () => {
    renderAt(`/shop?categoryId=3&${KEYWORD_QUERY}`);

    await screen.findByRole('link', { name: /불맛 마라 비빔면/ });
    expect(calls()).toEqual([`GET /products?categoryId=3&${KEYWORD_QUERY}`]);
  });

  it('ROC-35: 조건이 없으면 쿼리 없이 조회한다', async () => {
    renderAt('/shop');

    await screen.findByRole('link', { name: /불맛 마라 비빔면/ });
    expect(calls()).toEqual(['GET /products']);
  });

  it('ROC-35: 더 보기도 같은 조건과 cursor로 이어 받는다', async () => {
    server = mockApi((call) =>
      call.url.includes('cursor=c-2')
        ? { status: 200, data: { items: [listItem('p-3', '버터풍미 오징어채')], nextCursor: null } }
        : {
            status: 200,
            data: { items: [listItem('p-1', '불맛 마라 비빔면')], nextCursor: 'c-2' },
          },
    );
    renderWithRoute(`/shop?categoryId=3&${KEYWORD_QUERY}`, TEST_AUTH_STATES.consumerComplete);

    fireEvent.click(await screen.findByRole('button', { name: '상품 더 보기' }));

    await screen.findByRole('link', { name: /버터풍미 오징어채/ });
    expect(calls()).toEqual([
      `GET /products?categoryId=3&${KEYWORD_QUERY}`,
      `GET /products?categoryId=3&${KEYWORD_QUERY}&cursor=c-2`,
    ]);
  });

  it('ROC-35: 분류 칩을 바꾸면 그 조건으로 새로 조회하고, 결과가 없으면 결과 없음 안내가 나온다', async () => {
    server = mockApi((call) =>
      call.url === '/products?categoryId=5'
        ? EMPTY_REPLY
        : { status: 200, data: { items: [listItem('p-1', '불맛 마라 비빔면')], nextCursor: null } },
    );
    renderWithRoute('/shop', TEST_AUTH_STATES.consumerComplete);
    await screen.findByRole('link', { name: /불맛 마라 비빔면/ });

    fireEvent.click(chips().getByRole('button', { name: '밀키트' }));

    expect(
      await screen.findByRole('heading', { name: '조건에 맞는 상품이 없습니다.' }),
    ).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: /불맛 마라 비빔면/ })).not.toBeInTheDocument();
    expect(calls()).toEqual(['GET /products', 'GET /products?categoryId=5']);
  });

  it('ROC-35: 헤더에서 새 검색어를 제출하면 그 검색어로 새로 조회한다', async () => {
    server = mockApi((call) =>
      call.url === `/products?${KEYWORD_QUERY}`
        ? EMPTY_REPLY
        : { status: 200, data: { items: [listItem('p-1', '불맛 마라 비빔면')], nextCursor: null } },
    );
    renderWithRoute('/shop', TEST_AUTH_STATES.consumerComplete);
    await screen.findByRole('link', { name: /불맛 마라 비빔면/ });

    searchFor('라면');

    expect(await screen.findByText('상품 0개')).toBeInTheDocument();
    expect(calls()).toEqual(['GET /products', `GET /products?${KEYWORD_QUERY}`]);
  });

  it('ROC-35: 조건마다 목록을 따로 보여 준다(다른 조건의 상품이 남지 않는다)', async () => {
    server = mockApi((call) =>
      call.url === '/products?categoryId=5'
        ? {
            status: 200,
            data: { items: [listItem('p-2', '콜라향 제로 탄산수')], nextCursor: null },
          }
        : { status: 200, data: { items: [listItem('p-1', '불맛 마라 비빔면')], nextCursor: null } },
    );
    renderWithRoute('/shop', TEST_AUTH_STATES.consumerComplete);
    await screen.findByRole('link', { name: /불맛 마라 비빔면/ });

    fireEvent.click(chips().getByRole('button', { name: '밀키트' }));

    expect(await screen.findByRole('link', { name: /콜라향 제로 탄산수/ })).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: /불맛 마라 비빔면/ })).not.toBeInTheDocument();
  });
});
