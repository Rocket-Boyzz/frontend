import { afterEach, describe, expect, it } from 'vitest';
import { errorBody, mockApi } from '../test/mockApi';
import { ApiError, CLIENT_ERROR_CODES } from './apiError';
import { worldCupApi } from './worldCups';

const WORLD_CUP_ID = 'a2f4c7d0-3b1e-4f6a-9c85-7e0d1b2c3a01';
const OTHER_WORLD_CUP_ID = 'a2f4c7d0-3b1e-4f6a-9c85-7e0d1b2c3a02';
const RESULT_ID = '9c1e4b7a-2d3f-4a5b-8c6d-0e1f2a3b4c5d';
const PRODUCT_A = '0b5f9a52-1d6e-4c1a-9a51-5f0d2f3c7a06';
const PRODUCT_B = '0b5f9a52-1d6e-4c1a-9a51-5f0d2f3c7a11';

const ITEM = {
  id: WORLD_CUP_ID,
  title: '상품 월드컵 8강',
  description: '여러 상품이 둘씩 맞붙어요.',
  roundSize: 8,
};

function candidate(id: string, name: string) {
  return {
    id,
    name,
    price: 3900,
    unitLabel: '230g',
    imageUrl: `https://cdn.test/product-images/${id}.png`,
  };
}

function coverProduct(
  id: string,
  name: string,
  imageUrl: string | null = `https://cdn.test/${id}.png`,
) {
  return { id, name, imageUrl };
}

const COVER_A = coverProduct(PRODUCT_A, '떡갈비 냉동 김밥');
const COVER_B = coverProduct(PRODUCT_B, '참치마요 컵밥');

const RANKING = {
  completedCount: 8,
  items: [
    {
      rank: 1,
      product: { id: PRODUCT_A, name: '떡갈비 냉동 김밥', imageUrl: 'https://cdn.test/a.png' },
      winCount: 3,
      winRate: 37.5,
    },
    {
      rank: 2,
      product: { id: PRODUCT_B, name: '참치마요 컵밥', imageUrl: null },
      winCount: 3,
      winRate: 37.5,
    },
  ],
};

let server: ReturnType<typeof mockApi> | undefined;

afterEach(() => {
  server?.restore();
  server = undefined;
});

async function rejectionOf(promise: Promise<unknown>): Promise<ApiError> {
  try {
    await promise;
  } catch (error) {
    expect(error).toBeInstanceOf(ApiError);
    return error as ApiError;
  }
  throw new Error('거절되어야 합니다.');
}

describe('소비자 월드컵 목록 (ROC-291)', () => {
  it('ROC-291: GET /world-cups?size=100 으로 받아 목록 카드에 쓰는 필드만 돌려준다', async () => {
    server = mockApi(() => ({ status: 200, data: { items: [ITEM], nextCursor: null } }));

    const worldCups = await worldCupApi.getWorldCups();

    expect(server.calls).toHaveLength(1);
    expect(server.calls[0]).toMatchObject({ method: 'GET', url: '/world-cups?size=100' });
    // coverProducts 키가 없는 응답(배포 시차)도 항목을 버리지 않고 대표 상품 없음으로 읽는다.
    expect(worldCups).toEqual([{ ...ITEM, coverProducts: [] }]);
  });

  it('ROC-324: coverProducts의 id·이름·이미지 주소만 서버 배열 순서 그대로 옮긴다(왼쪽·오른쪽은 서버가 정한다)', async () => {
    server = mockApi(() => ({
      status: 200,
      data: { items: [{ ...ITEM, coverProducts: [COVER_B, COVER_A] }], nextCursor: null },
    }));

    const [worldCup] = await worldCupApi.getWorldCups();

    expect(worldCup.coverProducts).toEqual([COVER_B, COVER_A]);
  });

  it('ROC-324: 대표 상품에는 브랜드·회사명·상품 유형·가격 같은 다른 값을 가져오지 않는다(BR-003)', async () => {
    server = mockApi(() => ({
      status: 200,
      data: {
        items: [
          {
            ...ITEM,
            coverProducts: [
              { ...COVER_A, brand: '가온식품', companyName: '가온', kind: 'test', price: 3900 },
            ],
          },
        ],
        nextCursor: null,
      },
    }));

    const [{ coverProducts }] = await worldCupApi.getWorldCups();

    expect(Object.keys(coverProducts[0] ?? {}).sort()).toEqual(['id', 'imageUrl', 'name']);
  });

  it('ROC-324: 3개 이상 오면 앞의 2개만 쓴다', async () => {
    server = mockApi(() => ({
      status: 200,
      data: {
        items: [{ ...ITEM, coverProducts: [COVER_A, COVER_B, coverProduct('third', '세 번째')] }],
        nextCursor: null,
      },
    }));

    const [{ coverProducts }] = await worldCupApi.getWorldCups();

    expect(coverProducts).toEqual([COVER_A, COVER_B]);
  });

  it('ROC-324: 대표 상품이 2개 미만이거나 배열이 아니어도 월드컵 항목은 버리지 않는다', async () => {
    server = mockApi(() => ({
      status: 200,
      data: {
        items: [
          { ...ITEM, id: 'one', coverProducts: [COVER_A] },
          { ...ITEM, id: 'empty', coverProducts: [] },
          { ...ITEM, id: 'null', coverProducts: null },
          { ...ITEM, id: 'object', coverProducts: { 0: COVER_A } },
        ],
        nextCursor: null,
      },
    }));

    const worldCups = await worldCupApi.getWorldCups();

    expect(worldCups.map(({ id }) => id)).toEqual(['one', 'empty', 'null', 'object']);
    expect(worldCups.map(({ coverProducts }) => coverProducts)).toEqual([[COVER_A], [], [], []]);
  });

  it('ROC-324: 깨진 대표 상품은 그 칸만 비우고 자리를 지킨다. 이미지 주소가 없으면 빈 주소로 둔다', async () => {
    server = mockApi(() => ({
      status: 200,
      data: {
        items: [
          { ...ITEM, id: 'broken-left', coverProducts: [{ id: 3, name: 5 }, COVER_B] },
          {
            ...ITEM,
            id: 'no-image',
            coverProducts: [coverProduct(PRODUCT_A, '이름', null), COVER_B],
          },
          { ...ITEM, id: 'junk', coverProducts: ['x', null] },
        ],
        nextCursor: null,
      },
    }));

    const worldCups = await worldCupApi.getWorldCups();

    expect(worldCups.map(({ coverProducts }) => coverProducts)).toEqual([
      [null, COVER_B],
      [{ id: PRODUCT_A, name: '이름', imageUrl: '' }, COVER_B],
      [null, null],
    ]);
  });

  it('ROC-291: 소개가 null이면 빈 문자열로 바꾼다(소개는 선택이다)', async () => {
    server = mockApi(() => ({
      status: 200,
      data: { items: [{ ...ITEM, description: null }], nextCursor: null },
    }));

    const [worldCup] = await worldCupApi.getWorldCups();

    expect(worldCup.description).toBe('');
  });

  it('ROC-291: nextCursor가 null이 될 때까지 받은 cursor를 그대로 보내 이어 받고 서버 순서를 지킨다', async () => {
    server = mockApi((call) =>
      call.url.includes('cursor=next-1')
        ? {
            status: 200,
            data: { items: [{ ...ITEM, id: OTHER_WORLD_CUP_ID, title: '둘째' }], nextCursor: null },
          }
        : { status: 200, data: { items: [ITEM], nextCursor: 'next-1' } },
    );

    const worldCups = await worldCupApi.getWorldCups();

    expect(server.calls.map((call) => call.url)).toEqual([
      '/world-cups?size=100',
      '/world-cups?size=100&cursor=next-1',
    ]);
    expect(worldCups.map((worldCup) => worldCup.id)).toEqual([WORLD_CUP_ID, OTHER_WORLD_CUP_ID]);
  });

  it('ROC-291: 쪽 수 한도(10쪽)를 넘도록 이어지면 오류 대신 받은 앞쪽(최신순)까지만 돌려준다', async () => {
    let page = 0;
    server = mockApi(() => {
      page += 1;
      return {
        status: 200,
        data: {
          items: [
            { ...ITEM, id: `a2f4c7d0-3b1e-4f6a-9c85-7e0d1b2c3a${String(page).padStart(2, '0')}` },
          ],
          nextCursor: `page-${page}`,
        },
      };
    });

    const worldCups = await worldCupApi.getWorldCups();

    expect(page).toBe(10);
    expect(worldCups).toHaveLength(10);
    expect(worldCups[0].id).toMatch(/3a01$/);
  });

  it('ROC-291: 이미 받은 cursor가 되돌아오는 순환은 앞쪽을 돌려주지 않고 형식 오류로 본다', async () => {
    server = mockApi(() => ({ status: 200, data: { items: [ITEM], nextCursor: 'loop' } }));

    const error = await rejectionOf(worldCupApi.getWorldCups());

    expect(error.code).toBe(CLIENT_ERROR_CODES.unexpectedResponse);
  });

  it('ROC-291: nextCursor 키가 없거나 문자열·null이 아니면 형식 오류로 본다', async () => {
    for (const data of [
      { items: [ITEM] },
      { items: [ITEM], nextCursor: 5 },
      { items: [ITEM], nextCursor: { next: 'x' } },
    ]) {
      server = mockApi(() => ({ status: 200, data }));
      const error = await rejectionOf(worldCupApi.getWorldCups());
      expect(error.code).toBe(CLIENT_ERROR_CODES.unexpectedResponse);
      server.restore();
    }
    server = undefined;
  });

  it('ROC-291: 진행 중인 월드컵이 없으면 빈 배열을 돌려준다', async () => {
    server = mockApi(() => ({ status: 200, data: { items: [], nextCursor: null } }));

    expect(await worldCupApi.getWorldCups()).toEqual([]);
  });

  it('ROC-291: 모양이 다른 항목이 있으면 일부만 보이지 않게 목록 전체를 형식 오류로 본다', async () => {
    server = mockApi(() => ({
      status: 200,
      data: { items: [ITEM, { id: OTHER_WORLD_CUP_ID, roundSize: 8 }], nextCursor: null },
    }));

    const error = await rejectionOf(worldCupApi.getWorldCups());

    expect(error.code).toBe(CLIENT_ERROR_CODES.unexpectedResponse);
  });

  it('ROC-291: 화면을 떠나 취소하면 요청에 취소 신호를 넘긴다', async () => {
    server = mockApi(() => ({ status: 200, data: { items: [], nextCursor: null } }));
    const controller = new AbortController();

    await worldCupApi.getWorldCups(controller.signal);

    expect(server.calls[0].signal).toBe(controller.signal);
  });
});

describe('소비자 월드컵 대진 (ROC-291)', () => {
  const CANDIDATES = [
    candidate(PRODUCT_B, '참치마요 컵밥'),
    candidate(PRODUCT_A, '떡갈비 냉동 김밥'),
  ];

  it('ROC-291: GET /world-cups/{id} 로 받고 후보를 서버가 섞은 순서 그대로 돌려준다', async () => {
    server = mockApi(() => ({ status: 200, data: { ...ITEM, candidates: CANDIDATES } }));

    const worldCup = await worldCupApi.getWorldCup(WORLD_CUP_ID);

    expect(server.calls[0]).toMatchObject({ method: 'GET', url: `/world-cups/${WORLD_CUP_ID}` });
    expect(worldCup).toEqual({ ...ITEM, candidates: CANDIDATES });
    expect(worldCup.candidates.map(({ id }) => id)).toEqual([PRODUCT_B, PRODUCT_A]);
  });

  it('ROC-324: 대진 응답에는 coverProducts가 없고 있어도 가져오지 않는다(목록 응답에만 있다)', async () => {
    server = mockApi(() => ({
      status: 200,
      data: { ...ITEM, candidates: CANDIDATES, coverProducts: [COVER_A, COVER_B] },
    }));

    const worldCup = await worldCupApi.getWorldCup(WORLD_CUP_ID);

    expect(worldCup).toEqual({ ...ITEM, candidates: CANDIDATES });
    expect(worldCup).not.toHaveProperty('coverProducts');
  });

  it('ROC-291: 후보에는 이름·가격·단위·이미지만 옮기고 브랜드·회사명 같은 다른 값은 가져오지 않는다', async () => {
    server = mockApi(() => ({
      status: 200,
      data: {
        ...ITEM,
        candidates: [{ ...CANDIDATES[0], brand: '가온식품', companyId: 'secret' }],
      },
    }));

    const [first] = (await worldCupApi.getWorldCup(WORLD_CUP_ID)).candidates;

    expect(server.calls).toHaveLength(1);
    expect(Object.keys(first).sort()).toEqual(['id', 'imageUrl', 'name', 'price', 'unitLabel']);
  });

  it('ROC-291: 이미지가 없는 후보는 빈 주소로 둔다(화면이 자리표시를 그린다)', async () => {
    server = mockApi(() => ({
      status: 200,
      data: { ...ITEM, candidates: [{ ...CANDIDATES[0], imageUrl: null }] },
    }));

    const [first] = (await worldCupApi.getWorldCup(WORLD_CUP_ID)).candidates;

    expect(server.calls).toHaveLength(1);
    expect(first.imageUrl).toBe('');
  });

  it('ROC-291: 없거나 닫힌 월드컵의 404 WORLD_CUP_NOT_FOUND를 서버 문구 그대로 ApiError로 던진다', async () => {
    server = mockApi(() => ({
      status: 404,
      data: errorBody('WORLD_CUP_NOT_FOUND', '월드컵을 찾을 수 없습니다.'),
    }));

    const error = await rejectionOf(worldCupApi.getWorldCup(WORLD_CUP_ID));

    expect(error).toMatchObject({
      status: 404,
      code: 'WORLD_CUP_NOT_FOUND',
      message: '월드컵을 찾을 수 없습니다.',
    });
  });

  it('ROC-291: 후보 가격이 정수가 아니면 형식 오류로 본다', async () => {
    server = mockApi(() => ({
      status: 200,
      data: { ...ITEM, candidates: [{ ...CANDIDATES[0], price: 3900.5 }] },
    }));

    const error = await rejectionOf(worldCupApi.getWorldCup(WORLD_CUP_ID));

    expect(error.code).toBe(CLIENT_ERROR_CODES.unexpectedResponse);
  });
});

describe('소비자 월드컵 결과 제출 (ROC-291)', () => {
  const RESULT = {
    id: RESULT_ID,
    winnerProductId: PRODUCT_A,
    occurredAt: '2026-11-12T03:04:05.000Z',
  };

  it('ROC-291: POST /world-cups/{id}/results 로 결과 id·우승 상품 id·시각만 보내고 saved를 돌려준다', async () => {
    server = mockApi(() => ({ status: 202, data: { saved: [RESULT_ID], duplicates: [] } }));

    const receipt = await worldCupApi.submitResult(WORLD_CUP_ID, RESULT);

    expect(server.calls[0]).toMatchObject({
      method: 'POST',
      url: `/world-cups/${WORLD_CUP_ID}/results`,
    });
    expect(server.calls[0].body).toEqual(RESULT);
    expect(receipt).toEqual({ saved: [RESULT_ID], duplicates: [] });
  });

  it('ROC-291: 이미 저장된 id(duplicates)도 성공으로 돌려준다', async () => {
    server = mockApi(() => ({ status: 202, data: { saved: [], duplicates: [RESULT_ID] } }));

    expect(await worldCupApi.submitResult(WORLD_CUP_ID, RESULT)).toEqual({
      saved: [],
      duplicates: [RESULT_ID],
    });
    expect(server.calls).toHaveLength(1);
  });

  it('ROC-291: 409 WORLD_CUP_CLOSED·400 후보 아님·403 CONSUMER_ONLY를 상태·코드 그대로 던져 전송 규칙이 구분하게 한다', async () => {
    const replies = [
      {
        status: 409,
        code: 'WORLD_CUP_CLOSED',
        message: '종료된 월드컵이라 결과를 저장할 수 없습니다.',
      },
      { status: 400, code: 'INVALID_INPUT', message: '입력값이 올바르지 않습니다.' },
      { status: 403, code: 'CONSUMER_ONLY', message: '소비자만 사용할 수 있습니다.' },
    ];
    for (const { status, code, message } of replies) {
      server = mockApi(() => ({ status, data: errorBody(code, message) }));
      const error = await rejectionOf(worldCupApi.submitResult(WORLD_CUP_ID, RESULT));
      expect(error).toMatchObject({ status, code, message });
      server.restore();
    }
    server = undefined;
  });

  it('ROC-291: 202인데 본문 모양이 틀리면 상태 202의 형식 오류로 던진다(전송 규칙이 받은 것으로 본다)', async () => {
    server = mockApi(() => ({ status: 202, data: 'ok' }));

    const error = await rejectionOf(worldCupApi.submitResult(WORLD_CUP_ID, RESULT));

    expect(error).toMatchObject({ status: 202, code: CLIENT_ERROR_CODES.unexpectedResponse });
  });

  it('ROC-291: 연결이 끊기면 상태 없는 NETWORK_ERROR로 던진다(재시도 대상)', async () => {
    server = mockApi(() => 'network-error');

    const error = await rejectionOf(worldCupApi.submitResult(WORLD_CUP_ID, RESULT));

    expect(error).toMatchObject({ status: null, code: CLIENT_ERROR_CODES.network });
  });
});

describe('소비자 월드컵 랭킹 (ROC-291)', () => {
  it('ROC-291: GET /world-cups/{id}/ranking 을 받아 서버가 정한 순서·순위·우승 비율을 그대로 돌려준다', async () => {
    server = mockApi(() => ({ status: 200, data: RANKING }));

    const ranking = await worldCupApi.getRanking(WORLD_CUP_ID);

    expect(server.calls[0]).toMatchObject({
      method: 'GET',
      url: `/world-cups/${WORLD_CUP_ID}/ranking`,
    });
    expect(ranking.completedCount).toBe(8);
    expect(ranking.items.map(({ rank, winRate }) => [rank, winRate])).toEqual([
      [1, 37.5],
      [2, 37.5],
    ]);
  });

  it('ROC-291: 우승 수가 같아도 순위를 겹치지 않고 서버 순번 그대로 둔다', async () => {
    server = mockApi(() => ({ status: 200, data: RANKING }));

    const { items } = await worldCupApi.getRanking(WORLD_CUP_ID);

    expect(items[0].winCount).toBe(items[1].winCount);
    expect(items.map(({ rank }) => rank)).toEqual([1, 2]);
  });

  it('ROC-291: 이미지가 없는 상품은 빈 주소로 둔다', async () => {
    server = mockApi(() => ({ status: 200, data: RANKING }));

    const { items } = await worldCupApi.getRanking(WORLD_CUP_ID);

    expect(items[1].product).toEqual({ id: PRODUCT_B, name: '참치마요 컵밥', imageUrl: '' });
  });

  it('ROC-291: 상품에는 id·이름·이미지만 옮기고 브랜드·회사명·상품 유형 같은 모르는 필드는 가져오지 않는다(BR-003)', async () => {
    server = mockApi(() => ({
      status: 200,
      data: {
        completedCount: 1,
        items: [
          {
            ...RANKING.items[0],
            product: { ...RANKING.items[0].product, brand: '가온식품', productType: 'upcoming' },
            companyId: 'secret',
          },
        ],
      },
    }));

    const { items } = await worldCupApi.getRanking(WORLD_CUP_ID);

    expect(server.calls).toHaveLength(1);
    expect(Object.keys(items[0].product).sort()).toEqual(['id', 'imageUrl', 'name']);
    expect(Object.keys(items[0]).sort()).toEqual(['product', 'rank', 'winCount', 'winRate']);
  });

  it('ROC-291: 아직 한 판도 없으면 우승 비율 0.0을 0으로 받는다', async () => {
    server = mockApi(() => ({
      status: 200,
      data: {
        completedCount: 0,
        items: [{ ...RANKING.items[0], winCount: 0, winRate: 0.0 }],
      },
    }));

    const ranking = await worldCupApi.getRanking(WORLD_CUP_ID);

    expect(ranking.completedCount).toBe(0);
    expect(ranking.items[0].winRate).toBe(0);
  });

  it('ROC-291: 없는 월드컵은 404 WORLD_CUP_NOT_FOUND ApiError로 던진다', async () => {
    server = mockApi(() => ({
      status: 404,
      data: errorBody('WORLD_CUP_NOT_FOUND', '월드컵을 찾을 수 없습니다.'),
    }));

    const error = await rejectionOf(worldCupApi.getRanking(WORLD_CUP_ID));

    expect(error).toMatchObject({ status: 404, code: 'WORLD_CUP_NOT_FOUND' });
  });

  it('ROC-291: 우승 비율이 숫자가 아니거나 순위가 정수가 아니면 형식 오류로 본다', async () => {
    for (const broken of [
      { ...RANKING.items[0], winRate: '37.5' },
      { ...RANKING.items[0], rank: 1.5 },
      { ...RANKING.items[0], product: { id: PRODUCT_A } },
    ]) {
      server = mockApi(() => ({ status: 200, data: { completedCount: 1, items: [broken] } }));
      const error = await rejectionOf(worldCupApi.getRanking(WORLD_CUP_ID));
      expect(error.code).toBe(CLIENT_ERROR_CODES.unexpectedResponse);
      server.restore();
    }
    server = undefined;
  });
});
