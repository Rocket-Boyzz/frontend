import { afterEach, describe, expect, it } from 'vitest';
import { errorBody, mockApi } from '../test/mockApi';
import { CLIENT_ERROR_CODES } from './apiError';
import { getCategories, getCategoryPriceStats } from './categories';

let server: ReturnType<typeof mockApi> | undefined;

afterEach(() => {
  server?.restore();
  server = undefined;
});

const ITEM = {
  id: 101,
  parentCategoryId: 10,
  depth: 3,
  name: '스낵',
  isOpen: true,
  sortOrder: 1,
  naverCategoryCode: '50000143',
  amountUnit: 'g',
};

describe('카테고리 목록 API (ROC-44)', () => {
  it('ROC-44: GET /categories 로 평평한 목록을 받는다(amountUnit 포함, naverCategoryCode는 null 가능)', async () => {
    const root = {
      ...ITEM,
      id: 1,
      parentCategoryId: null,
      depth: 1,
      naverCategoryCode: null,
      name: '가공식품',
    };
    const iceCream = { ...ITEM, id: 102, name: '아이스크림', amountUnit: 'ml' };
    server = mockApi(() => ({ status: 200, data: { items: [root, ITEM, iceCream] } }));

    const response = await getCategories();

    expect(server.calls[0]).toMatchObject({ method: 'GET', url: '/categories' });
    expect(response.items).toEqual([root, ITEM, iceCream]);
  });

  it('ROC-44: 빈 목록도 정상 응답이다', async () => {
    server = mockApi(() => ({ status: 200, data: { items: [] } }));

    await expect(getCategories()).resolves.toEqual({ items: [] });
  });

  it('ROC-44: amountUnit이 g·ml이 아니거나 필수 필드가 없으면 UNEXPECTED_RESPONSE로 실패한다', async () => {
    server = mockApi(() => ({
      status: 200,
      data: { items: [{ ...ITEM, amountUnit: 'kg' }] },
    }));
    await expect(getCategories()).rejects.toMatchObject({
      code: CLIENT_ERROR_CODES.unexpectedResponse,
      status: 200,
    });

    server.restore();
    server = mockApi(() => ({ status: 200, data: { items: [{ ...ITEM, depth: 4 }] } }));
    await expect(getCategories()).rejects.toMatchObject({
      code: CLIENT_ERROR_CODES.unexpectedResponse,
    });
  });

  it('ROC-51: 깊이가 1~3이 아니면 UNEXPECTED_RESPONSE로 실패한다', async () => {
    server = mockApi(() => ({ status: 200, data: { items: [{ ...ITEM, depth: 4 }] } }));

    await expect(getCategories()).rejects.toMatchObject({
      code: CLIENT_ERROR_CODES.unexpectedResponse,
    });
  });

  it('ROC-44: 서버 오류는 ApiError로 던진다', async () => {
    server = mockApi(() => ({
      status: 401,
      data: errorBody('UNAUTHORIZED', '로그인이 필요해요.'),
    }));

    await expect(getCategories()).rejects.toMatchObject({ status: 401, code: 'UNAUTHORIZED' });
  });
});

const OK_STATS = {
  categoryId: 101,
  status: 'ok',
  sampleCount: 13,
  medianPrice: 1863,
  p25Price: 1370,
  p75Price: 1888,
  methodVersion: 'v1-per100-median-iqr',
  computedAt: '2026-11-03T01:02:03Z',
  amountUnit: 'g',
};

describe('카테고리 가격 참고 API (ROC-44)', () => {
  it('ROC-44: GET /categories/{id}/price-stats 로 100g당 중앙값·25%·75% 값과 단위를 받는다', async () => {
    server = mockApi(() => ({ status: 200, data: OK_STATS }));

    const stats = await getCategoryPriceStats(101);

    expect(server.calls[0]).toMatchObject({ method: 'GET', url: '/categories/101/price-stats' });
    expect(stats).toEqual(OK_STATS);
  });

  it('ROC-44: 표본 부족(insufficient)은 가격 세 개가 null이고 sampleCount는 0일 수 있다', async () => {
    const insufficient = {
      ...OK_STATS,
      status: 'insufficient',
      sampleCount: 0,
      medianPrice: null,
      p25Price: null,
      p75Price: null,
      amountUnit: 'ml',
    };
    server = mockApi(() => ({ status: 200, data: insufficient }));

    await expect(getCategoryPriceStats(101)).resolves.toEqual(insufficient);
  });

  it('ROC-44: ok인데 가격이 null이거나 insufficient인데 가격이 있으면 UNEXPECTED_RESPONSE다', async () => {
    server = mockApi(() => ({ status: 200, data: { ...OK_STATS, medianPrice: null } }));
    await expect(getCategoryPriceStats(101)).rejects.toMatchObject({
      code: CLIENT_ERROR_CODES.unexpectedResponse,
    });

    server.restore();
    server = mockApi(() => ({ status: 200, data: { ...OK_STATS, status: 'insufficient' } }));
    await expect(getCategoryPriceStats(101)).rejects.toMatchObject({
      code: CLIENT_ERROR_CODES.unexpectedResponse,
    });
  });

  it('ROC-44: 가격이 정수가 아니거나 단위가 없으면 UNEXPECTED_RESPONSE다', async () => {
    server = mockApi(() => ({ status: 200, data: { ...OK_STATS, p25Price: 1370.5 } }));
    await expect(getCategoryPriceStats(101)).rejects.toMatchObject({
      code: CLIENT_ERROR_CODES.unexpectedResponse,
    });

    server.restore();
    server = mockApi(() => ({ status: 200, data: { ...OK_STATS, amountUnit: undefined } }));
    await expect(getCategoryPriceStats(101)).rejects.toMatchObject({
      code: CLIENT_ERROR_CODES.unexpectedResponse,
    });
  });

  it('ROC-44: 세부 카테고리가 아니면 400 NOT_LEAF_CATEGORY, 없으면 404 NOT_FOUND를 그대로 던진다', async () => {
    server = mockApi(() => ({
      status: 400,
      data: errorBody('NOT_LEAF_CATEGORY', '세부 카테고리(depth 3)가 아닙니다.'),
    }));
    await expect(getCategoryPriceStats(10)).rejects.toMatchObject({
      status: 400,
      code: 'NOT_LEAF_CATEGORY',
    });

    server.restore();
    server = mockApi(() => ({
      status: 404,
      data: errorBody('NOT_FOUND', '카테고리를 찾을 수 없습니다.'),
    }));
    await expect(getCategoryPriceStats(999)).rejects.toMatchObject({
      status: 404,
      code: 'NOT_FOUND',
    });
  });
});
