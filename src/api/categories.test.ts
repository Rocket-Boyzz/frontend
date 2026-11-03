import { afterEach, describe, expect, it } from 'vitest';
import { mockApi } from '../test/mockApi';
import { CLIENT_ERROR_CODES } from './apiError';
import { getCategories } from './categories';

const TOP = {
  id: 1,
  parentCategoryId: null,
  depth: 1,
  name: '가공식품',
  isOpen: true,
  sortOrder: 1,
  naverCategoryCode: null,
  amountUnit: null,
};
const SUB = {
  id: 201,
  parentCategoryId: 20,
  depth: 3,
  name: '컵밥',
  isOpen: true,
  sortOrder: 1,
  naverCategoryCode: '50000xxx',
  amountUnit: 'g',
};

let server: ReturnType<typeof mockApi> | undefined;

afterEach(() => {
  server?.restore();
  server = undefined;
});

describe('ROC-51 카테고리 목록 API', () => {
  it('ROC-51: GET /categories 의 평평한 목록을 돌려준다(코드가 없는 분류는 null)', async () => {
    server = mockApi(() => ({ status: 200, data: { items: [TOP, SUB] } }));

    const { items } = await getCategories();

    expect(server.calls[0]).toMatchObject({ method: 'GET', url: '/categories' });
    expect(items).toEqual([
      {
        id: 1,
        parentCategoryId: null,
        depth: 1,
        name: '가공식품',
        isOpen: true,
        sortOrder: 1,
        naverCategoryCode: null,
      },
      {
        id: 201,
        parentCategoryId: 20,
        depth: 3,
        name: '컵밥',
        isOpen: true,
        sortOrder: 1,
        naverCategoryCode: '50000xxx',
      },
    ]);
  });

  it('ROC-51: 깊이가 1~3이 아니면 UNEXPECTED_RESPONSE로 실패한다', async () => {
    server = mockApi(() => ({ status: 200, data: { items: [{ ...SUB, depth: 4 }] } }));

    await expect(getCategories()).rejects.toMatchObject({
      code: CLIENT_ERROR_CODES.unexpectedResponse,
    });
  });
});
