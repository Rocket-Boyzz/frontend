import { describe, expect, it } from 'vitest';
import { ApiError } from './apiError';
import { createMockCompanyWorldCupApi } from './companyWorldCupMock';
import { MOCK_EXISTING_CANDIDATES, MOCK_OWN_CANDIDATES } from './companyWorldCupMockData';
import { WORLD_CUP_ERROR_CODES } from './worldCupErrorCodes';

/*
 * TC 시나리오 없음: ROC-285·ROC-297 — 기업이 후보 8개를 골라 월드컵을 등록하면 open으로 목록에 추가되고, 내리면 closed로 바뀌며,
 * 월드컵별 우승 랭킹을 볼 수 있다. 규칙은 공통 ADR-070이다(api/companyWorldCups.ts).
 */

const NOW = new Date('2026-11-11T03:00:00Z');
const SEED_CUP_ID = 'd4000000-0000-4000-8000-000000000001';

function createApi(options: Parameters<typeof createMockCompanyWorldCupApi>[0] = {}) {
  return createMockCompanyWorldCupApi({
    latencyMs: 0,
    now: () => NOW,
    createId: () => 'new-cup',
    ...options,
  });
}

const ownIds = MOCK_OWN_CANDIDATES.map(({ id }) => id);
const existingIds = MOCK_EXISTING_CANDIDATES.map(({ id }) => id);
const validInput = {
  title: ' 가온식품 면 요리 8강 ',
  description: ' 신상과 인기 라면 ',
  candidateIds: [...ownIds.slice(0, 2), ...existingIds.slice(0, 6)],
};

async function expectError(promise: Promise<unknown>, expected: { status: number; code: string }) {
  const error = await promise.then(
    () => undefined,
    (reason: unknown) => reason,
  );
  expect(error).toBeInstanceOf(ApiError);
  expect(error).toMatchObject(expected);
}

const INVALID_INPUT = { status: 400, code: 'INVALID_INPUT' };

describe('목업 기업 월드컵 API 조회', () => {
  it('ROC-285: 후보는 우리 회사 상품(own)과 기존 상품(existing) 구분을 가진다', async () => {
    const candidates = await createApi().getCandidates();

    expect(candidates.filter(({ kind }) => kind === 'own')).toHaveLength(
      MOCK_OWN_CANDIDATES.length,
    );
    expect(candidates.filter(({ kind }) => kind === 'existing')).toHaveLength(
      MOCK_EXISTING_CANDIDATES.length,
    );
  });

  it('ROC-297: 처음 목록은 Figma 예시 한 건(가온식품 라면 8강, 완료 96판, open)이다', async () => {
    expect(await createApi().getMyWorldCups()).toEqual([
      expect.objectContaining({
        title: '가온식품 라면 8강',
        roundSize: 8,
        status: 'open',
        closedAt: null,
        completedCount: 96,
      }),
    ]);
  });

  it('ROC-285: 응답을 고쳐도 목업의 원본은 바뀌지 않는다', async () => {
    const api = createApi();
    const [cup] = await api.getMyWorldCups();
    cup.title = '바뀜';

    expect((await api.getMyWorldCups())[0].title).toBe('가온식품 라면 8강');
  });
});

describe('목업 기업 월드컵 API 등록', () => {
  it('ROC-297: 등록하면 open으로 목록 맨 앞에 추가되고 완료된 판은 0이다(만든 쪽 organizer 필드는 없다)', async () => {
    const api = createApi();

    const created = await api.createWorldCup(validInput);

    expect(created).toEqual({
      id: 'new-cup',
      title: '가온식품 면 요리 8강',
      description: '신상과 인기 라면',
      roundSize: 8,
      status: 'open',
      createdAt: NOW.toISOString(),
      closedAt: null,
      completedCount: 0,
    });
    const list = await api.getMyWorldCups();
    expect(list.map(({ id }) => id)).toEqual(['new-cup', SEED_CUP_ID]);
  });

  it('ROC-297: 제목 30자·소개 40자까지 받고(앞뒤 공백 제외, 공백 포함, 코드 포인트 단위) 넘으면 400 INVALID_INPUT이다', async () => {
    const api = createApi();

    await expect(
      api.createWorldCup({
        ...validInput,
        title: ` ${'가'.repeat(30)} `,
        description: '나'.repeat(40),
      }),
    ).resolves.toMatchObject({ title: '가'.repeat(30), description: '나'.repeat(40) });
    // 이모지는 UTF-16으로는 2칸이지만 한 글자로 센다.
    await expect(
      api.createWorldCup({ ...validInput, title: '🍜'.repeat(30) }),
    ).resolves.toBeDefined();
    await expectError(api.createWorldCup({ ...validInput, title: '가'.repeat(31) }), INVALID_INPUT);
    await expectError(
      api.createWorldCup({ ...validInput, description: '나'.repeat(41) }),
      INVALID_INPUT,
    );
    // 실패한 두 번은 목록에 들어가지 않는다(처음 1건 + 성공 2건).
    expect(await api.getMyWorldCups()).toHaveLength(3);
  });

  it('ROC-285: 제목이 비면 400 INVALID_INPUT으로 거절하고 목록은 그대로다', async () => {
    const api = createApi();

    await expectError(api.createWorldCup({ ...validInput, title: '  ' }), INVALID_INPUT);

    expect(await api.getMyWorldCups()).toHaveLength(1);
  });

  it.each([
    ['후보가 7개면', [...ownIds.slice(0, 2), ...existingIds.slice(0, 5)]],
    ['후보가 9개면', [...ownIds.slice(0, 2), ...existingIds.slice(0, 7)]],
  ])(
    'ROC-297: %s 400 WORLD_CUP_CANDIDATE_COUNT로 거절한다(8개 고정)',
    async (_name, candidateIds) => {
      const api = createApi();

      await expectError(api.createWorldCup({ ...validInput, candidateIds }), {
        status: 400,
        code: WORLD_CUP_ERROR_CODES.candidateCount,
      });

      expect(await api.getMyWorldCups()).toHaveLength(1);
    },
  );

  it.each([
    ['우리 회사 상품이 없으면', existingIds.slice(0, 8)],
    ['같은 상품을 두 번 넣으면', [...validInput.candidateIds.slice(0, 7), ownIds[0]]],
    ['모르는 상품이 있으면', [...validInput.candidateIds.slice(0, 7), 'unknown']],
  ])('ROC-297: %s 400 INVALID_WORLD_CUP_CANDIDATE로 거절한다', async (_name, candidateIds) => {
    const api = createApi();

    await expectError(api.createWorldCup({ ...validInput, candidateIds }), {
      status: 400,
      code: WORLD_CUP_ERROR_CODES.invalidCandidate,
    });

    expect(await api.getMyWorldCups()).toHaveLength(1);
  });
});

describe('목업 기업 월드컵 API 내리기', () => {
  it('ROC-297: 내리면 목록에 closed로 남고 내린 시각이 생기며 다른 월드컵은 그대로다', async () => {
    const api = createApi();
    await api.createWorldCup(validInput);

    const closed = await api.closeWorldCup('new-cup');

    expect(closed).toMatchObject({ status: 'closed', closedAt: NOW.toISOString() });
    expect((await api.getMyWorldCups()).map(({ id, status }) => [id, status])).toEqual([
      ['new-cup', 'closed'],
      [SEED_CUP_ID, 'open'],
    ]);
  });

  it('ROC-285: 이미 내린 월드컵을 또 내려도 성공이고 내린 시각은 그대로다(멱등)', async () => {
    let tick = 0;
    const api = createApi({ now: () => new Date(NOW.getTime() + tick++ * 1000) });
    const first = await api.closeWorldCup(SEED_CUP_ID);

    await expect(api.closeWorldCup(SEED_CUP_ID)).resolves.toMatchObject({
      status: 'closed',
      closedAt: first.closedAt,
    });
  });

  it('ROC-297: 없는 월드컵은 404 WORLD_CUP_NOT_FOUND다', async () => {
    await expectError(createApi().closeWorldCup('none'), {
      status: 404,
      code: WORLD_CUP_ERROR_CODES.notFound,
    });
  });
});

describe('목업 기업 월드컵 API 빈 상태', () => {
  it('ROC-285: 초기 월드컵·후보를 비우면 빈 배열을 돌려준다', async () => {
    const api = createApi({ initialSeeds: [], ownCandidates: [], existingCandidates: [] });

    expect(await api.getMyWorldCups()).toEqual([]);
    expect(await api.getCandidates()).toEqual([]);
  });
});

describe('목업 기업 월드컵 API 우승 랭킹', () => {
  it('ROC-297: 처음 월드컵의 랭킹은 완료된 96판과 후보 8개를 우승 횟수 순으로 준다', async () => {
    const ranking = await createApi().getRanking(SEED_CUP_ID);

    expect(ranking.completedCount).toBe(96);
    expect(
      ranking.items.map(({ rank, product, winCount, winRate }) => [
        rank,
        product.name,
        winCount,
        winRate,
      ]),
    ).toEqual([
      [1, '불향 마라 비빔면', 24, 25],
      [2, '얼큰라면 멀티팩', 19, 19.8],
      [3, '마라 두부면 볶음', 16, 16.7],
      [4, '짜장 비빔면', 15, 15.6],
      [5, '진한 사골곰탕면', 10, 10.4],
      [6, '해물 짬뽕면', 7, 7.3],
      [7, '버터꿀 감자칩', 5, 5.2],
      [8, '매콤 우동 컵', 0, 0],
    ]);
  });

  it('ROC-297: 새로 등록한 월드컵은 완료된 판이 없어도 후보 8개를 0회로 이름 순으로 보인다', async () => {
    const api = createApi();
    await api.createWorldCup(validInput);

    const ranking = await api.getRanking('new-cup');

    expect(ranking.completedCount).toBe(0);
    expect(ranking.items).toHaveLength(8);
    expect(ranking.items.every(({ winCount, winRate }) => winCount === 0 && winRate === 0)).toBe(
      true,
    );
    const names = ranking.items.map(({ product }) => product.name);
    expect(names).toEqual([...names].sort((a, b) => a.localeCompare(b, 'ko')));
  });

  it('ROC-297: 내린 월드컵도 랭킹을 볼 수 있고, 없는 월드컵은 404 WORLD_CUP_NOT_FOUND다', async () => {
    const api = createApi();
    await api.closeWorldCup(SEED_CUP_ID);

    expect((await api.getRanking(SEED_CUP_ID)).completedCount).toBe(96);
    await expectError(api.getRanking('none'), {
      status: 404,
      code: WORLD_CUP_ERROR_CODES.notFound,
    });
  });

  it('ROC-297: 랭킹 상품에는 이름·이미지 주소 말고 브랜드·회사명·상품 유형이 없다(BR-003)', async () => {
    const [first] = (await createApi().getRanking(SEED_CUP_ID)).items;

    expect(Object.keys(first).sort()).toEqual(['product', 'rank', 'winCount', 'winRate']);
    expect(Object.keys(first.product).sort()).toEqual(['id', 'imageUrl', 'name']);
  });
});
