import { afterEach, describe, expect, it } from 'vitest';
import { errorBody, mockApi } from '../test/mockApi';
import { ApiError, CLIENT_ERROR_CODES } from './apiError';
import { companyWorldCupApi } from './companyWorldCups';

const WORLD_CUP_ID = 'd4000000-0000-4000-8000-000000000001';
const PRODUCT_IDS = Array.from(
  { length: 8 },
  (_, index) => `c3000000-0000-4000-8000-00000000000${index + 1}`,
);

const ITEM = {
  id: WORLD_CUP_ID,
  title: '가온식품 라면 8강',
  description: '신상 면 요리와 인기 라면이 맞붙어요.',
  status: 'open',
  createdAt: '2026-11-12T01:00:00Z',
  closedAt: null,
  completedCount: 96,
};

function candidateItem(id: string, name: string, productType: 'upcoming' | 'existing') {
  return {
    id,
    name,
    price: 4900,
    unitLabel: '130g×4',
    imageUrl: `https://cdn.test/${id}.png`,
    productType,
  };
}

const NEW_INPUT = {
  title: '가온식품 라면 8강',
  description: '신상 면 요리와 인기 라면이 맞붙어요.',
  candidateIds: PRODUCT_IDS,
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

describe('기업 월드컵 후보 (ROC-291)', () => {
  it('ROC-291: 우리 회사 테스트 상품은 type=upcoming으로 모두 받아 own으로 돌려준다', async () => {
    server = mockApi(() => ({
      status: 200,
      data: {
        items: [candidateItem(PRODUCT_IDS[0], '불향 마라 비빔면', 'upcoming')],
        nextCursor: null,
      },
    }));

    const candidates = await companyWorldCupApi.getOwnCandidates();

    expect(server.calls.map((call) => [call.method, call.url])).toEqual([
      ['GET', '/company/world-cup-candidates?type=upcoming&size=100'],
    ]);
    expect(candidates).toEqual([{ id: PRODUCT_IDS[0], name: '불향 마라 비빔면', kind: 'own' }]);
  });

  it('ROC-291: 화면에 쓰지 않는 값(가격·이미지·상품 유형)은 가져오지 않는다', async () => {
    server = mockApi(() => ({
      status: 200,
      data: {
        items: [candidateItem(PRODUCT_IDS[0], '불향 마라 비빔면', 'upcoming')],
        nextCursor: null,
      },
    }));

    const [first] = await companyWorldCupApi.getOwnCandidates();

    expect(server.calls).toHaveLength(1);
    expect(Object.keys(first).sort()).toEqual(['id', 'kind', 'name']);
  });

  it('ROC-291: 우리 회사 상품은 받은 cursor를 그대로 보내 끝까지 이어 받는다', async () => {
    server = mockApi((call) =>
      call.url.includes('cursor=c-1')
        ? {
            status: 200,
            data: { items: [candidateItem(PRODUCT_IDS[1], '둘째', 'upcoming')], nextCursor: null },
          }
        : {
            status: 200,
            data: { items: [candidateItem(PRODUCT_IDS[0], '첫째', 'upcoming')], nextCursor: 'c-1' },
          },
    );

    const candidates = await companyWorldCupApi.getOwnCandidates();

    expect(candidates.map(({ name }) => name)).toEqual(['첫째', '둘째']);
    expect(server.calls.map((call) => call.url)).toEqual([
      '/company/world-cup-candidates?type=upcoming&size=100',
      '/company/world-cup-candidates?type=upcoming&size=100&cursor=c-1',
    ]);
  });

  it('ROC-291: 우리 회사 상품이 쪽 수 한도(50쪽)를 넘도록 끝나지 않으면 형식 오류로 본다', async () => {
    let page = 0;
    server = mockApi(() => {
      page += 1;
      return {
        status: 200,
        data: { items: [], nextCursor: `page-${page}` },
      };
    });

    const error = await rejectionOf(companyWorldCupApi.getOwnCandidates());

    expect(error.code).toBe(CLIENT_ERROR_CODES.unexpectedResponse);
    expect(page).toBe(50);
  });

  it('ROC-291: 기존 상품은 type=existing으로 한 쪽(20개)만 받고 nextCursor를 그대로 돌려준다', async () => {
    server = mockApi(() => ({
      status: 200,
      data: {
        items: [candidateItem(PRODUCT_IDS[1], '얼큰라면 멀티팩', 'existing')],
        nextCursor: 'next-1',
      },
    }));

    const page = await companyWorldCupApi.getExistingCandidatesPage({});

    expect(server.calls.map((call) => call.url)).toEqual([
      '/company/world-cup-candidates?type=existing&size=20',
    ]);
    expect(page).toEqual({
      items: [{ id: PRODUCT_IDS[1], name: '얼큰라면 멀티팩', kind: 'existing' }],
      nextCursor: 'next-1',
    });
  });

  it('ROC-291: 검색어·분류·cursor를 값이 있을 때만 서버 keyword·categoryId·cursor로 보낸다', async () => {
    server = mockApi(() => ({ status: 200, data: { items: [], nextCursor: null } }));

    await companyWorldCupApi.getExistingCandidatesPage({
      keyword: '라면',
      categoryId: 4,
      cursor: 'next-1',
    });
    await companyWorldCupApi.getExistingCandidatesPage({ keyword: '', categoryId: undefined });

    expect(server.calls.map((call) => call.url)).toEqual([
      `/company/world-cup-candidates?type=existing&size=20&keyword=${encodeURIComponent('라면')}&categoryId=4&cursor=next-1`,
      '/company/world-cup-candidates?type=existing&size=20',
    ]);
  });

  it('ROC-291: 기존 상품 쪽을 받을 때 화면을 떠나 취소하면 취소 신호를 넘긴다', async () => {
    server = mockApi(() => ({ status: 200, data: { items: [], nextCursor: null } }));
    const controller = new AbortController();

    await companyWorldCupApi.getExistingCandidatesPage({}, controller.signal);

    expect(server.calls[0].signal).toBe(controller.signal);
  });

  it('ROC-291: 기존 상품 응답에 nextCursor가 없으면 형식 오류로 본다', async () => {
    server = mockApi(() => ({
      status: 200,
      data: { items: [candidateItem(PRODUCT_IDS[1], '얼큰라면 멀티팩', 'existing')] },
    }));

    const error = await rejectionOf(companyWorldCupApi.getExistingCandidatesPage({}));

    expect(error.code).toBe(CLIENT_ERROR_CODES.unexpectedResponse);
  });

  it('ROC-291: 정지 기업의 403 ACCOUNT_SUSPENDED를 서버 문구 그대로 던진다', async () => {
    server = mockApi(() => ({
      status: 403,
      data: errorBody('ACCOUNT_SUSPENDED', '정지된 계정입니다.'),
    }));

    const own = await rejectionOf(companyWorldCupApi.getOwnCandidates());
    const existing = await rejectionOf(companyWorldCupApi.getExistingCandidatesPage({}));

    expect(own).toMatchObject({ status: 403, code: 'ACCOUNT_SUSPENDED' });
    expect(existing).toMatchObject({ status: 403, code: 'ACCOUNT_SUSPENDED' });
  });
});

describe('기업 월드컵 목록 (ROC-291)', () => {
  it('ROC-291: GET /company/world-cups?size=100 으로 받아 소비자 카드와 같은 필드에 기업용 필드를 더해 돌려준다', async () => {
    server = mockApi(() => ({ status: 200, data: { items: [ITEM], nextCursor: null } }));

    const worldCups = await companyWorldCupApi.getMyWorldCups();

    expect(server.calls[0]).toMatchObject({
      method: 'GET',
      url: '/company/world-cups?size=100',
    });
    // 기업 응답에는 roundSize가 없다. 8강 고정이라 8로 채운다.
    expect(worldCups).toEqual([{ ...ITEM, roundSize: 8 }]);
  });

  it('ROC-291: 소개가 null이면 빈 문자열로, 내린 월드컵은 closed와 내린 시각을 그대로 옮긴다', async () => {
    server = mockApi(() => ({
      status: 200,
      data: {
        items: [{ ...ITEM, description: null, status: 'closed', closedAt: '2026-11-12T05:00:00Z' }],
        nextCursor: null,
      },
    }));

    const [worldCup] = await companyWorldCupApi.getMyWorldCups();

    expect(worldCup).toMatchObject({
      description: '',
      status: 'closed',
      closedAt: '2026-11-12T05:00:00Z',
    });
  });

  it('ROC-291: 내 월드컵 목록은 받은 cursor를 그대로 보내 끝까지 이어 받고 서버 순서(최근 등록 먼저)를 지킨다', async () => {
    server = mockApi((call) =>
      call.url.includes('cursor=w-1')
        ? {
            status: 200,
            data: {
              items: [{ ...ITEM, id: 'd4000000-0000-4000-8000-000000000002' }],
              nextCursor: null,
            },
          }
        : { status: 200, data: { items: [ITEM], nextCursor: 'w-1' } },
    );

    const worldCups = await companyWorldCupApi.getMyWorldCups();

    expect(server.calls.map((call) => call.url)).toEqual([
      '/company/world-cups?size=100',
      '/company/world-cups?size=100&cursor=w-1',
    ]);
    expect(worldCups.map(({ id }) => id)).toEqual([
      WORLD_CUP_ID,
      'd4000000-0000-4000-8000-000000000002',
    ]);
  });

  it('ROC-291: 내 월드컵이 쪽 수 한도(50쪽)를 넘도록 끝나지 않으면 일부만 보이지 않게 형식 오류로 본다', async () => {
    let page = 0;
    server = mockApi(() => {
      page += 1;
      return { status: 200, data: { items: [ITEM], nextCursor: `page-${page}` } };
    });

    const error = await rejectionOf(companyWorldCupApi.getMyWorldCups());

    expect(error.code).toBe(CLIENT_ERROR_CODES.unexpectedResponse);
    expect(page).toBe(50);
  });

  it('ROC-291: 등록한 월드컵이 없으면 빈 배열을 돌려준다', async () => {
    server = mockApi(() => ({ status: 200, data: { items: [], nextCursor: null } }));

    expect(await companyWorldCupApi.getMyWorldCups()).toEqual([]);
  });

  it('ROC-291: status가 open·closed가 아니거나 완료 수가 음수이면 형식 오류로 본다', async () => {
    for (const broken of [
      { ...ITEM, status: 'draft' },
      { ...ITEM, completedCount: -1 },
      { ...ITEM, createdAt: 12345 },
    ]) {
      server = mockApi(() => ({ status: 200, data: { items: [broken], nextCursor: null } }));
      const error = await rejectionOf(companyWorldCupApi.getMyWorldCups());
      expect(error.code).toBe(CLIENT_ERROR_CODES.unexpectedResponse);
      server.restore();
    }
    server = undefined;
  });
});

describe('기업 월드컵 등록 (ROC-291)', () => {
  it('ROC-291: POST /company/world-cups 로 제목·소개·상품 id 8개를 보내고 Idempotency-Key 헤더를 붙인다', async () => {
    server = mockApi(() => ({ status: 201, data: { ...ITEM, completedCount: 0 } }));

    const created = await companyWorldCupApi.createWorldCup(NEW_INPUT);

    const [call] = server.calls;
    expect(call).toMatchObject({ method: 'POST', url: '/company/world-cups' });
    expect(call.body).toEqual({
      title: NEW_INPUT.title,
      description: NEW_INPUT.description,
      productIds: PRODUCT_IDS,
    });
    expect(call.headers.get('Idempotency-Key')).toMatch(/^world-cup-[0-9a-f-]{36}$/);
    expect(created).toEqual({ ...ITEM, roundSize: 8, completedCount: 0 });
  });

  it('ROC-291: 제목·소개의 앞뒤 공백을 지우고, 소개가 비면 description을 보내지 않는다', async () => {
    server = mockApi(() => ({
      status: 201,
      data: { ...ITEM, description: null, completedCount: 0 },
    }));

    const created = await companyWorldCupApi.createWorldCup({
      ...NEW_INPUT,
      title: '  가온식품 라면 8강  ',
      description: '   ',
    });

    expect(server.calls[0].body).toEqual({ title: '가온식품 라면 8강', productIds: PRODUCT_IDS });
    expect(created.description).toBe('');
  });

  it('ROC-291: 연결이 끊겨 결과를 모르면 같은 내용으로 다시 보낼 때 같은 Idempotency-Key를 쓴다', async () => {
    let attempt = 0;
    server = mockApi(() => {
      attempt += 1;
      return attempt === 1
        ? 'network-error'
        : { status: 201, data: { ...ITEM, completedCount: 0 } };
    });

    await rejectionOf(companyWorldCupApi.createWorldCup(NEW_INPUT));
    await companyWorldCupApi.createWorldCup(NEW_INPUT);

    const [first, second] = server.calls.map((call) => call.headers.get('Idempotency-Key'));
    expect(first).toBeTruthy();
    expect(second).toBe(first);
  });

  it('ROC-291: 5xx로 결과를 모를 때도 같은 키를 쓰고, 순서만 다른 후보 선택도 같은 요청으로 본다', async () => {
    let attempt = 0;
    server = mockApi(() => {
      attempt += 1;
      return attempt === 1
        ? { status: 503, data: errorBody('SERVICE_UNAVAILABLE', '잠시 후 다시 시도해 주세요.') }
        : { status: 201, data: { ...ITEM, completedCount: 0 } };
    });

    await rejectionOf(companyWorldCupApi.createWorldCup(NEW_INPUT));
    await companyWorldCupApi.createWorldCup({
      ...NEW_INPUT,
      candidateIds: [...PRODUCT_IDS].reverse(),
    });

    const [first, second] = server.calls.map((call) => call.headers.get('Idempotency-Key'));
    expect(second).toBe(first);
  });

  it('ROC-291: 서버가 업무 오류(4xx)로 답했으면 고쳐서 다시 보낼 때 새 키를 쓴다', async () => {
    let attempt = 0;
    server = mockApi(() => {
      attempt += 1;
      return attempt === 1
        ? { status: 400, data: errorBody('WORLD_CUP_CANDIDATE_COUNT', '후보를 8개 선택해 주세요.') }
        : { status: 201, data: { ...ITEM, completedCount: 0 } };
    });

    await rejectionOf(companyWorldCupApi.createWorldCup(NEW_INPUT));
    await companyWorldCupApi.createWorldCup(NEW_INPUT);

    const [first, second] = server.calls.map((call) => call.headers.get('Idempotency-Key'));
    expect(second).not.toBe(first);
  });

  it('ROC-291: 결과를 모르는 채 내용을 바꿔 보내면 새 키를 쓰고, 성공한 뒤의 새 등록도 새 키를 쓴다', async () => {
    let attempt = 0;
    server = mockApi(() => {
      attempt += 1;
      return attempt === 1
        ? 'network-error'
        : { status: 201, data: { ...ITEM, completedCount: 0 } };
    });

    await rejectionOf(companyWorldCupApi.createWorldCup(NEW_INPUT));
    await companyWorldCupApi.createWorldCup({ ...NEW_INPUT, title: '다른 제목' });
    await companyWorldCupApi.createWorldCup({ ...NEW_INPUT, title: '다른 제목' });

    const keys = server.calls.map((call) => call.headers.get('Idempotency-Key'));
    expect(new Set(keys).size).toBe(3);
  });

  it('ROC-291: 2xx인데 응답 모양이 틀려 결과를 읽지 못했으면 같은 내용 재전송에 같은 키를 쓴다', async () => {
    let attempt = 0;
    server = mockApi(() => {
      attempt += 1;
      return attempt === 1
        ? { status: 201, data: 'ok' }
        : { status: 201, data: { ...ITEM, completedCount: 0 } };
    });

    const error = await rejectionOf(companyWorldCupApi.createWorldCup(NEW_INPUT));
    await companyWorldCupApi.createWorldCup(NEW_INPUT);

    expect(error).toMatchObject({ status: 201, code: CLIENT_ERROR_CODES.unexpectedResponse });
    const [first, second] = server.calls.map((call) => call.headers.get('Idempotency-Key'));
    expect(second).toBe(first);
  });

  it.each([
    [429, 'TOO_MANY_REQUESTS'],
    [401, 'UNAUTHORIZED'],
    [409, 'CONFLICT'],
  ])('ROC-291: %i %s 업무·인증 오류 뒤에는 다시 보낼 때 새 키를 쓴다', async (status, code) => {
    let attempt = 0;
    server = mockApi(() => {
      attempt += 1;
      return attempt === 1
        ? { status, data: errorBody(code, '오류') }
        : { status: 201, data: { ...ITEM, completedCount: 0 } };
    });

    await rejectionOf(companyWorldCupApi.createWorldCup(NEW_INPUT));
    await companyWorldCupApi.createWorldCup(NEW_INPUT);

    const [first, second] = server.calls.map((call) => call.headers.get('Idempotency-Key'));
    expect(second).not.toBe(first);
  });

  it('ROC-291: 첫 요청이 끝나기 전에 같은 내용으로 겹쳐 부르면 같은 키를 쓴다', async () => {
    server = mockApi(() => ({
      status: 201,
      data: { ...ITEM, completedCount: 0 },
      delayMs: 20,
    }));

    await Promise.all([
      companyWorldCupApi.createWorldCup(NEW_INPUT),
      companyWorldCupApi.createWorldCup(NEW_INPUT),
    ]);

    const [first, second] = server.calls.map((call) => call.headers.get('Idempotency-Key'));
    expect(server.calls).toHaveLength(2);
    expect(second).toBe(first);
  });

  it('ROC-291: 후보 개수 오류와 후보 규칙 오류를 코드·서버 문구·상세 그대로 던진다', async () => {
    const replies = [
      {
        code: 'WORLD_CUP_CANDIDATE_COUNT',
        message: '후보를 8개 선택해 주세요.',
        details: { required: 8, actual: 7 },
      },
      {
        code: 'INVALID_WORLD_CUP_CANDIDATE',
        message: '후보로 쓸 수 없는 상품이 있습니다.',
        details: { reason: 'PRODUCT_NOT_AVAILABLE', productIds: [PRODUCT_IDS[2]] },
      },
    ];
    for (const { code, message, details } of replies) {
      server = mockApi(() => ({ status: 400, data: errorBody(code, message, details) }));
      const error = await rejectionOf(companyWorldCupApi.createWorldCup(NEW_INPUT));
      expect(error).toMatchObject({ status: 400, code, message, details });
      server.restore();
    }
    server = undefined;
  });
});

describe('기업 월드컵 내리기·랭킹 (ROC-291)', () => {
  it('ROC-291: POST /company/world-cups/{id}/close 를 본문 없이 보내고 내려간 월드컵을 돌려준다', async () => {
    server = mockApi(() => ({
      status: 200,
      data: { ...ITEM, status: 'closed', closedAt: '2026-11-12T05:00:00Z' },
    }));

    const closed = await companyWorldCupApi.closeWorldCup(WORLD_CUP_ID);

    expect(server.calls[0]).toMatchObject({
      method: 'POST',
      url: `/company/world-cups/${WORLD_CUP_ID}/close`,
    });
    expect(server.calls[0].body).toBeUndefined();
    expect(closed).toMatchObject({ id: WORLD_CUP_ID, status: 'closed' });
  });

  it('ROC-291: 없는 월드컵의 404 WORLD_CUP_NOT_FOUND와 남의 월드컵의 403 FORBIDDEN_COMPANY를 그대로 던진다', async () => {
    const replies = [
      { status: 404, code: 'WORLD_CUP_NOT_FOUND', message: '월드컵을 찾을 수 없습니다.' },
      { status: 403, code: 'FORBIDDEN_COMPANY', message: '다른 기업의 월드컵입니다.' },
    ];
    for (const { status, code, message } of replies) {
      server = mockApi(() => ({ status, data: errorBody(code, message) }));
      const error = await rejectionOf(companyWorldCupApi.closeWorldCup(WORLD_CUP_ID));
      expect(error).toMatchObject({ status, code, message });
      server.restore();
    }
    server = undefined;
  });

  it('ROC-291: GET /company/world-cups/{id}/ranking 을 소비자 랭킹과 같은 모양으로 받는다', async () => {
    server = mockApi(() => ({
      status: 200,
      data: {
        completedCount: 96,
        items: [
          {
            rank: 1,
            product: {
              id: PRODUCT_IDS[0],
              name: '불향 마라 비빔면',
              imageUrl: 'https://cdn.test/a.png',
            },
            winCount: 24,
            winRate: 25,
          },
        ],
      },
    }));

    const ranking = await companyWorldCupApi.getRanking(WORLD_CUP_ID);

    expect(server.calls[0]).toMatchObject({
      method: 'GET',
      url: `/company/world-cups/${WORLD_CUP_ID}/ranking`,
    });
    expect(ranking).toEqual({
      completedCount: 96,
      items: [
        {
          rank: 1,
          product: {
            id: PRODUCT_IDS[0],
            name: '불향 마라 비빔면',
            imageUrl: 'https://cdn.test/a.png',
          },
          winCount: 24,
          winRate: 25,
        },
      ],
    });
  });
});
