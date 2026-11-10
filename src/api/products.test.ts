import { afterEach, describe, expect, it } from 'vitest';
import { errorBody, mockApi } from '../test/mockApi';
import { ApiError, CLIENT_ERROR_CODES } from './apiError';
import { getProduct, getProducts, isProductId } from './products';

const ITEM = {
  id: '3f6b2c1e-8a4d-4f7e-9b21-5c0d7e8a1f42',
  productType: 'upcoming',
  categoryId: 101,
  name: '불맛 마라 비빔면',
  price: 4500,
  unitLabel: '130g×4',
  imageUrl: 'https://cdn.test/media/c2d9e4f1.jpg',
};

/** 화면이 받는 모양. productType은 읽어 두기만 하고 화면은 쓰지 않는다. */
const SUMMARY = {
  id: ITEM.id,
  productType: 'upcoming',
  categoryId: 101,
  name: '불맛 마라 비빔면',
  price: 4500,
  unitLabel: '130g×4',
  imageUrl: 'https://cdn.test/media/c2d9e4f1.jpg',
};

let server: ReturnType<typeof mockApi> | undefined;

afterEach(() => {
  server?.restore();
  server = undefined;
});

describe('장보기 상품 목록 API (ROC-32)', () => {
  it('ROC-32: 첫 페이지는 GET /products 로 조회 조건 없이(size 없이) 부르고 items·nextCursor를 돌려준다', async () => {
    server = mockApi(() => ({ status: 200, data: { items: [ITEM], nextCursor: 'eyJpZCI6' } }));

    const page = await getProducts();

    expect(server.calls[0]).toMatchObject({ method: 'GET', url: '/products' });
    expect(page).toEqual({ items: [SUMMARY], nextCursor: 'eyJpZCI6' });
  });

  it('ROC-32: 다음 페이지는 cursor를 쿼리로 보내고, nextCursor가 null이면 다음 페이지가 없다', async () => {
    server = mockApi(() => ({ status: 200, data: { items: [], nextCursor: null } }));

    const page = await getProducts({ cursor: 'eyJpZCI6' });

    expect(server.calls[0].url).toBe('/products?cursor=eyJpZCI6');
    expect(page).toEqual({ items: [], nextCursor: null });
  });

  it('ROC-32: 분류·검색어 조건은 있을 때만 쿼리에 넣는다', async () => {
    server = mockApi(() => ({ status: 200, data: { items: [], nextCursor: null } }));

    await getProducts({ categoryId: 101, keyword: '마라' });

    expect(server.calls[0].url).toBe('/products?categoryId=101&keyword=%EB%A7%88%EB%9D%BC');
  });

  it('ROC-192: size를 주면 쿼리에 넣고, 분류와 함께 보낸다(홈 섹션은 categoryId와 size=4)', async () => {
    server = mockApi(() => ({ status: 200, data: { items: [], nextCursor: null } }));

    await getProducts({ categoryId: 2, size: 4 });
    await getProducts({ size: 100 });

    expect(server.calls[0].url).toBe('/products?categoryId=2&size=4');
    expect(server.calls[1].url).toBe('/products?size=100');
  });

  it('ROC-192: 응답의 productType(upcoming·existing)을 읽고, 없거나 모르는 값이면 비운 채로 받는다', async () => {
    server = mockApi(() => ({
      status: 200,
      data: {
        items: [
          { ...ITEM, id: 'a', productType: 'existing' },
          { ...ITEM, id: 'b', productType: 'something-new' },
          { ...ITEM, id: 'c', productType: undefined },
        ],
        nextCursor: null,
      },
    }));

    const page = await getProducts();

    expect(page.items.map((item) => item.productType)).toEqual(['existing', undefined, undefined]);
    expect(page.items.map((item) => item.id)).toEqual(['a', 'b', 'c']);
  });

  it('ROC-32: 목록 항목에 필수 필드가 없으면 UNEXPECTED_RESPONSE로 실패한다', async () => {
    server = mockApi(() => ({
      status: 200,
      data: { items: [{ ...ITEM, price: '4500' }], nextCursor: null },
    }));

    await expect(getProducts()).rejects.toMatchObject({
      code: CLIENT_ERROR_CODES.unexpectedResponse,
      status: 200,
    });
  });

  it('ROC-32: items가 배열이 아니면 UNEXPECTED_RESPONSE로 실패한다', async () => {
    server = mockApi(() => ({ status: 200, data: { nextCursor: null } }));

    await expect(getProducts()).rejects.toMatchObject({
      code: CLIENT_ERROR_CODES.unexpectedResponse,
    });
  });
});

describe('장보기 상품 상세 API (ROC-32)', () => {
  it('ROC-32: GET /products/{productId} 로 부르고 description까지 돌려준다', async () => {
    server = mockApi(() => ({
      status: 200,
      data: { ...ITEM, description: '불향 가득한 마라 비빔면.\n4개입이에요.' },
    }));

    const detail = await getProduct(ITEM.id);

    expect(server.calls[0]).toMatchObject({ method: 'GET', url: `/products/${ITEM.id}` });
    expect(detail).toEqual({ ...SUMMARY, description: '불향 가득한 마라 비빔면.\n4개입이에요.' });
  });

  it('ROC-32: 상세 응답에 description이 없으면 UNEXPECTED_RESPONSE로 실패한다', async () => {
    server = mockApi(() => ({ status: 200, data: ITEM }));

    await expect(getProduct(ITEM.id)).rejects.toMatchObject({
      code: CLIENT_ERROR_CODES.unexpectedResponse,
    });
  });

  it('ROC-32: 없거나 내려간 상품(404 PRODUCT_NOT_FOUND)은 ApiError로 바꿔 던진다', async () => {
    server = mockApi(() => ({
      status: 404,
      data: errorBody('PRODUCT_NOT_FOUND', '없거나 내려간 상품이에요.'),
    }));

    const result = getProduct('missing');

    await expect(result).rejects.toBeInstanceOf(ApiError);
    await expect(result).rejects.toMatchObject({
      status: 404,
      code: 'PRODUCT_NOT_FOUND',
      message: '없거나 내려간 상품이에요.',
      requestId: 'req_test',
    });
  });
});

describe('가격 형식 확인 (ROC-32 검토)', () => {
  it.each([4500.5, Number.NaN, Number.POSITIVE_INFINITY])(
    'ROC-32: price가 원 단위 정수가 아니면(%s) UNEXPECTED_RESPONSE로 실패한다',
    async (price) => {
      server = mockApi(() => ({
        status: 200,
        data: { items: [{ ...ITEM, price }], nextCursor: null },
      }));

      await expect(getProducts()).rejects.toMatchObject({
        code: CLIENT_ERROR_CODES.unexpectedResponse,
      });
    },
  );
});

describe('isProductId (ROC-32)', () => {
  it('ROC-32: 8-4-4-4-12 16진수 uuid만 상품 id로 본다', () => {
    expect(isProductId('3f6b2c1e-8a4d-4f7e-9b21-5c0d7e8a1f42')).toBe(true);
    expect(isProductId('3F6B2C1E-8A4D-4F7E-9B21-5C0D7E8A1F42')).toBe(true);
    expect(isProductId('abc')).toBe(false);
    expect(isProductId('')).toBe(false);
    expect(isProductId('1-1-1-1-1')).toBe(false);
    expect(isProductId('3f6b2c1e-8a4d-4f7e-9b21-5c0d7e8a1f42x')).toBe(false);
  });
});
