import { afterEach, describe, expect, it } from 'vitest';
import { errorBody, mockApi } from '../test/mockApi';
import { CLIENT_ERROR_CODES } from './apiError';
import { IDEMPOTENCY_KEY_HEADER } from './idempotency';
import {
  COMPANY_PRODUCT_PAGE_SIZE,
  COMPANY_PRODUCT_PAGE_LIMIT,
  getAllCompanyProducts,
  getCompanyProductsPage,
  hideCompanyProduct,
} from './companyProducts';

let server: ReturnType<typeof mockApi> | undefined;

afterEach(() => {
  server?.restore();
  server = undefined;
});

const PRODUCT_ID = '0b7e9c52-0000-4000-8000-000000000003';
const HIDDEN = {
  id: PRODUCT_ID,
  name: '버터풍미 오징어채',
  price: 4900,
  status: 'hidden',
  listedAt: '2026-11-03T01:00:00Z',
  productDraftId: '5f6d3e1a-8b2c-4d7e-9a10-3c4b5d6e7f80',
};

describe('자사 상품 내리기 API (ROC-49)', () => {
  it('ROC-49: PATCH /company/products/{id} 로 { status: "hidden" }만 보낸다(Idempotency-Key 없음)', async () => {
    server = mockApi(() => ({ status: 200, data: HIDDEN }));

    const product = await hideCompanyProduct(PRODUCT_ID);

    expect(server.calls[0]).toMatchObject({
      method: 'PATCH',
      url: `/company/products/${PRODUCT_ID}`,
      body: { status: 'hidden' },
    });
    expect(server.calls[0].headers.has(IDEMPOTENCY_KEY_HEADER)).toBe(false);
    expect(product).toEqual(HIDDEN);
  });

  it('ROC-49: 이미 내린 상품도 200이라 같은 결과로 받는다(멱등)', async () => {
    server = mockApi(() => ({ status: 200, data: HIDDEN }));

    await hideCompanyProduct(PRODUCT_ID);
    await expect(hideCompanyProduct(PRODUCT_ID)).resolves.toEqual(HIDDEN);
  });

  it('ROC-49: 등록 건과 이어지지 않은 상품이면 productDraftId는 null이다', async () => {
    server = mockApi(() => ({ status: 200, data: { ...HIDDEN, productDraftId: null } }));

    await expect(hideCompanyProduct(PRODUCT_ID)).resolves.toMatchObject({ productDraftId: null });
  });

  it('ROC-49: 상품 id는 경로에 맞게 인코딩한다', async () => {
    server = mockApi(() => ({ status: 200, data: HIDDEN }));

    await hideCompanyProduct('a/b');

    expect(server.calls[0].url).toBe('/company/products/a%2Fb');
  });

  it('ROC-49: 응답 형식이 다르면 UNEXPECTED_RESPONSE로 실패한다', async () => {
    for (const data of [
      { ...HIDDEN, status: 'listed' },
      { ...HIDDEN, price: '4900' },
      { ...HIDDEN, id: '' },
      { ...HIDDEN, productDraftId: 3 },
      null,
    ]) {
      server?.restore();
      server = mockApi(() => ({ status: 200, data }));
      await expect(hideCompanyProduct(PRODUCT_ID)).rejects.toMatchObject({
        code: CLIENT_ERROR_CODES.unexpectedResponse,
        status: 200,
      });
    }
  });

  it('ROC-49: 403·404·400 오류를 서버 코드·문구·requestId와 함께 던진다', async () => {
    const cases = [
      { status: 403, code: 'FORBIDDEN', message: '기업만 사용할 수 있습니다.' },
      { status: 403, code: 'FORBIDDEN_COMPANY', message: '다른 기업의 상품입니다.' },
      { status: 404, code: 'PRODUCT_NOT_FOUND', message: '상품을 찾을 수 없습니다.' },
      { status: 400, code: 'INVALID_STATUS', message: '상품은 내리기(hidden)만 할 수 있습니다.' },
      { status: 400, code: 'INVALID_INPUT', message: '입력 값을 확인해 주세요.' },
    ];
    for (const { status, code, message } of cases) {
      server?.restore();
      server = mockApi(() => ({ status, data: errorBody(code, message) }));
      await expect(hideCompanyProduct(PRODUCT_ID)).rejects.toMatchObject({
        status,
        code,
        message,
        requestId: 'req_test',
      });
    }
  });
});

/*
 * ROC-54 자사 상품 목록. 계약은 backend ROC-194(PR #128) `CompanyProductListItem`·`CompanyProductListResponse`:
 * 정렬 listedAt·id 내림차순 keyset, cursor는 불투명 문자열, size 1~100(기본 20), 마지막 페이지의 nextCursor는 null.
 */
const LISTED_ITEM = {
  id: '2b6f0e10-0000-4000-8000-000000000001',
  name: '불향 마라 비빔면',
  price: 4900,
  status: 'listed',
  listedAt: '2026-10-04T15:00:00Z',
  productDraftId: '5c2b0a10-0000-4000-8000-000000000011',
  hiddenAt: null,
  categoryPath: '가공식품 > 라면/면류 > 비빔면',
  mainImageUrl: 'https://cdn.example.com/product-images/a.webp',
};
const HIDDEN_ITEM = {
  ...LISTED_ITEM,
  id: '2b6f0e10-0000-4000-8000-000000000003',
  name: '흑임자 두유 라떼',
  status: 'hidden',
  hiddenAt: '2026-10-20T03:00:00Z',
};

function listUrl(call: { url: string }) {
  return new URL(call.url, 'http://x');
}

describe('자사 상품 목록 한 쪽 조회 (ROC-54)', () => {
  it('ROC-54: GET /company/products를 부르고 cursor·size가 없으면 쿼리를 붙이지 않는다', async () => {
    server = mockApi(() => ({ status: 200, data: { items: [], nextCursor: null } }));

    await getCompanyProductsPage();

    expect(server.calls[0]).toMatchObject({ method: 'GET', url: '/company/products' });
  });

  it('ROC-54: cursor는 받은 값 그대로, size는 숫자로 쿼리에 넣는다', async () => {
    server = mockApi(() => ({ status: 200, data: { items: [], nextCursor: null } }));

    await getCompanyProductsPage({ cursor: 'eyJsaXN0ZWRBdCI6IngifQ', size: 100 });

    const url = listUrl(server.calls[0]);
    expect(url.pathname).toBe('/company/products');
    expect(url.searchParams.get('cursor')).toBe('eyJsaXN0ZWRBdCI6IngifQ');
    expect(url.searchParams.get('size')).toBe('100');
  });

  it('ROC-54: 진열 중·내린 상품과 hiddenAt·categoryPath·mainImageUrl을 값 그대로 옮긴다', async () => {
    server = mockApi(() => ({
      status: 200,
      data: { items: [LISTED_ITEM, HIDDEN_ITEM], nextCursor: 'next-1' },
    }));

    const page = await getCompanyProductsPage();

    expect(page.items).toEqual([LISTED_ITEM, HIDDEN_ITEM]);
    expect(page.nextCursor).toBe('next-1');
  });

  it('ROC-54: 분류 경로가 빈 문자열이면 null로 받는다(카테고리 이름이 빈 문자열이면 backend concat_ws가 빈 문자열을 준다)', async () => {
    server = mockApi(() => ({
      status: 200,
      data: { items: [{ ...LISTED_ITEM, categoryPath: '' }], nextCursor: null },
    }));

    const page = await getCompanyProductsPage();

    expect(page.items[0].categoryPath).toBeNull();
  });

  it('ROC-54: 대표 이미지·분류가 없으면 null로 받는다', async () => {
    server = mockApi(() => ({
      status: 200,
      data: {
        items: [{ ...LISTED_ITEM, mainImageUrl: null, categoryPath: null }],
        nextCursor: null,
      },
    }));

    const page = await getCompanyProductsPage();

    expect(page.items[0]).toMatchObject({ mainImageUrl: null, categoryPath: null });
  });

  it('ROC-54: 등록 건과 이어지지 않은 상품(left join)의 productDraftId는 null로 받는다', async () => {
    server = mockApi(() => ({
      status: 200,
      data: { items: [{ ...LISTED_ITEM, productDraftId: null }], nextCursor: null },
    }));

    const page = await getCompanyProductsPage();

    expect(page.items[0].productDraftId).toBeNull();
  });

  it('ROC-54: 내렸는데 hiddenAt이 null인 행도 받는다(서버는 이때 운영 기간 끝을 오늘로 본다)', async () => {
    server = mockApi(() => ({
      status: 200,
      data: { items: [{ ...LISTED_ITEM, status: 'hidden' }], nextCursor: null },
    }));

    const page = await getCompanyProductsPage();

    expect(page.items[0]).toMatchObject({ status: 'hidden', hiddenAt: null });
  });

  it('ROC-54: 상품이 없으면 items가 빈 배열이고 nextCursor는 null이다', async () => {
    server = mockApi(() => ({ status: 200, data: { items: [], nextCursor: null } }));

    await expect(getCompanyProductsPage()).resolves.toEqual({ items: [], nextCursor: null });
  });

  it('ROC-54: nextCursor가 빈 문자열이면 다음 쪽이 없는 것으로 본다', async () => {
    server = mockApi(() => ({ status: 200, data: { items: [], nextCursor: '' } }));

    await expect(getCompanyProductsPage()).resolves.toMatchObject({ nextCursor: null });
  });

  it.each([
    ['본문이 객체가 아님', 'ok'],
    ['items가 없음', { nextCursor: null }],
    ['items가 배열이 아님', { items: {}, nextCursor: null }],
    ['nextCursor가 숫자', { items: [], nextCursor: 3 }],
    ['nextCursor 키가 없음', { items: [] }],
    ['상품 id가 비어 있음', { items: [{ ...LISTED_ITEM, id: '' }], nextCursor: null }],
    ['가격이 소수', { items: [{ ...LISTED_ITEM, price: 4900.5 }], nextCursor: null }],
    ['가격이 문자열', { items: [{ ...LISTED_ITEM, price: '4900' }], nextCursor: null }],
    [
      '상태가 listed·hidden이 아님',
      { items: [{ ...LISTED_ITEM, status: 'draft' }], nextCursor: null },
    ],
    ['listedAt이 시각이 아님', { items: [{ ...LISTED_ITEM, listedAt: 'soon' }], nextCursor: null }],
    ['listedAt이 없음', { items: [{ ...LISTED_ITEM, listedAt: undefined }], nextCursor: null }],
    ['hiddenAt이 시각이 아님', { items: [{ ...HIDDEN_ITEM, hiddenAt: 'x' }], nextCursor: null }],
    ['hiddenAt 키가 없음', { items: [{ ...LISTED_ITEM, hiddenAt: undefined }], nextCursor: null }],
    ['categoryPath가 숫자', { items: [{ ...LISTED_ITEM, categoryPath: 1 }], nextCursor: null }],
    ['mainImageUrl이 숫자', { items: [{ ...LISTED_ITEM, mainImageUrl: 1 }], nextCursor: null }],
    ['상품 하나가 null', { items: [LISTED_ITEM, null], nextCursor: null }],
  ])('ROC-54: 응답 형식이 맞지 않으면(%s) UNEXPECTED_RESPONSE로 거절한다', async (_, data) => {
    server = mockApi(() => ({ status: 200, data }));

    await expect(getCompanyProductsPage()).rejects.toMatchObject({
      code: CLIENT_ERROR_CODES.unexpectedResponse,
      status: 200,
    });
  });

  it('ROC-54: 401·403(FORBIDDEN·ACCOUNT_SUSPENDED)·400(INVALID_INPUT) 오류를 서버 코드·문구·requestId와 함께 던진다', async () => {
    const cases = [
      { status: 403, code: 'FORBIDDEN', message: '기업만 사용할 수 있습니다.' },
      { status: 403, code: 'ACCOUNT_SUSPENDED', message: '이용이 정지된 기업 계정이에요.' },
      { status: 400, code: 'INVALID_INPUT', message: '입력 값을 확인해 주세요.' },
    ];
    for (const { status, code, message } of cases) {
      server?.restore();
      server = mockApi(() => ({ status, data: errorBody(code, message) }));
      await expect(getCompanyProductsPage()).rejects.toMatchObject({
        status,
        code,
        message,
        requestId: 'req_test',
      });
    }
  });
});

describe('자사 상품 목록 전체 받기 (ROC-54)', () => {
  /** n개를 size씩 끊어 주는 가짜 서버. 다음 쪽 cursor는 "c{시작 위치}"다. */
  function servePages(total: number) {
    const all = Array.from({ length: total }, (_, index) => ({
      ...LISTED_ITEM,
      id: `2b6f0e10-0000-4000-8000-${String(index).padStart(12, '0')}`,
      name: `상품 ${index}`,
    }));
    return mockApi((call) => {
      const params = listUrl(call).searchParams;
      const start = Number(params.get('cursor')?.slice(1) ?? 0);
      const size = Number(params.get('size') ?? 20);
      const items = all.slice(start, start + size);
      const next = start + size < total ? `c${start + size}` : null;
      return { status: 200, data: { items, nextCursor: next } };
    });
  }

  it('ROC-54: 한 쪽에 서버가 받는 최대 크기(100)로 요청한다(backend size 상한 100)', () => {
    expect(COMPANY_PRODUCT_PAGE_SIZE).toBe(100);
  });

  it('ROC-54: 상품이 한 쪽 안이면 한 번만 부른다', async () => {
    server = servePages(3);

    const products = await getAllCompanyProducts();

    expect(products).toHaveLength(3);
    expect(server.calls).toHaveLength(1);
    expect(listUrl(server.calls[0]).searchParams.get('size')).toBe('100');
    expect(listUrl(server.calls[0]).searchParams.has('cursor')).toBe(false);
  });

  it('ROC-54: nextCursor가 null이 될 때까지 받은 cursor를 그대로 보내 이어 받고 순서를 지킨다', async () => {
    server = servePages(250);

    const products = await getAllCompanyProducts();

    expect(products).toHaveLength(250);
    expect(products.map((item) => item.name)).toEqual(
      Array.from({ length: 250 }, (_, index) => `상품 ${index}`),
    );
    expect(server.calls.map((call) => listUrl(call).searchParams.get('cursor'))).toEqual([
      null,
      'c100',
      'c200',
    ]);
  });

  it('ROC-54: 중간 쪽이 실패하면 받아 둔 쪽을 버리고 그 오류로 실패한다(일부 목록을 보이지 않는다)', async () => {
    let count = 0;
    server = mockApi(() => {
      count += 1;
      return count === 1
        ? { status: 200, data: { items: [LISTED_ITEM], nextCursor: 'c1' } }
        : { status: 500, data: errorBody('INTERNAL_ERROR', '서버 오류') };
    });

    await expect(getAllCompanyProducts()).rejects.toMatchObject({ status: 500 });
  });

  it('ROC-54: 같은 cursor를 되돌려 주면(끝나지 않는 목록) 무한히 받지 않고 UNEXPECTED_RESPONSE로 멈춘다', async () => {
    server = mockApi(() => ({
      status: 200,
      data: { items: [LISTED_ITEM], nextCursor: 'same' },
    }));

    await expect(getAllCompanyProducts()).rejects.toMatchObject({
      code: CLIENT_ERROR_CODES.unexpectedResponse,
    });
    expect(server.calls.length).toBeLessThanOrEqual(2);
  });

  it(`ROC-54: 쪽 수 한도(${COMPANY_PRODUCT_PAGE_LIMIT}쪽)에 닿으면 잘린 목록을 돌려주지 않고 UNEXPECTED_RESPONSE로 실패한다`, async () => {
    let page = 0;
    server = mockApi(() => {
      page += 1;
      return { status: 200, data: { items: [LISTED_ITEM], nextCursor: `c${page}` } };
    });

    await expect(getAllCompanyProducts()).rejects.toMatchObject({
      code: CLIENT_ERROR_CODES.unexpectedResponse,
    });
    expect(server.calls).toHaveLength(COMPANY_PRODUCT_PAGE_LIMIT);
  });

  it('ROC-54: 한도 쪽이 마지막이면(nextCursor null) 한도만큼 받아도 정상이다', async () => {
    let page = 0;
    server = mockApi(() => {
      page += 1;
      const isLast = page === COMPANY_PRODUCT_PAGE_LIMIT;
      return {
        status: 200,
        data: { items: [LISTED_ITEM], nextCursor: isLast ? null : `c${page}` },
      };
    });

    await expect(getAllCompanyProducts()).resolves.toHaveLength(COMPANY_PRODUCT_PAGE_LIMIT);
  });

  it('ROC-54: 이미 받은 cursor가 돌아오면(A→B→A 순환) 한 바퀴 돌기 전에 UNEXPECTED_RESPONSE로 멈춘다', async () => {
    const cursors = ['A', 'B', 'A'];
    let call = 0;
    server = mockApi(() => {
      const nextCursor = cursors[call];
      call += 1;
      return { status: 200, data: { items: [LISTED_ITEM], nextCursor } };
    });

    await expect(getAllCompanyProducts()).rejects.toMatchObject({
      code: CLIENT_ERROR_CODES.unexpectedResponse,
    });
    // 첫 쪽(→A), A 쪽(→B), B 쪽(→A)에서 이미 본 A가 되돌아와 멈춘다
    expect(server.calls).toHaveLength(3);
  });

  it('ROC-54: 요청을 취소하면 다음 쪽을 부르지 않는다', async () => {
    const controller = new AbortController();
    server = mockApi(() => {
      controller.abort();
      return { status: 200, data: { items: [LISTED_ITEM], nextCursor: 'c1' } };
    });

    await getAllCompanyProducts(controller.signal).catch(() => undefined);

    expect(server.calls).toHaveLength(1);
  });
});
