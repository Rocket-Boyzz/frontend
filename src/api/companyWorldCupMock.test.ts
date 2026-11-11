import { describe, expect, it } from 'vitest';
import { ApiError } from './apiError';
import { createMockCompanyWorldCupApi } from './companyWorldCupMock';
import { MOCK_EXISTING_CANDIDATES, MOCK_OWN_CANDIDATES } from './companyWorldCupMockData';

/*
 * TC 시나리오 없음: ROC-285 — 기업이 후보를 골라 월드컵을 등록하면 진행 중으로 목록에 추가되고, 내리면 내림으로 바뀐다.
 * 규칙은 목업 규칙이다(api/companyWorldCups.ts).
 */

const NOW = new Date('2026-11-11T03:00:00Z');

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

async function expectInvalid(promise: Promise<unknown>) {
  const error = await promise.then(
    () => undefined,
    (reason: unknown) => reason,
  );
  expect(error).toBeInstanceOf(ApiError);
  expect(error).toMatchObject({ status: 400, code: 'INVALID_INPUT' });
}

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

  it('ROC-285: 처음 목록은 Figma 예시 한 건(가온식품 라면 8강, 참여 96회, 진행 중)이다', async () => {
    expect(await createApi().getMyWorldCups()).toEqual([
      expect.objectContaining({
        title: '가온식품 라면 8강',
        organizer: 'company',
        roundSize: 8,
        status: 'active',
        participationCount: 96,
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
  it('ROC-285: 등록하면 진행 중으로 목록 맨 앞에 추가되고 참여는 0회다', async () => {
    const api = createApi();

    const created = await api.createWorldCup(validInput);

    expect(created).toEqual({
      id: 'new-cup',
      title: '가온식품 면 요리 8강',
      description: '신상과 인기 라면',
      organizer: 'company',
      roundSize: 8,
      status: 'active',
      createdAt: NOW.toISOString(),
      participationCount: 0,
    });
    const list = await api.getMyWorldCups();
    expect(list.map(({ id }) => id)).toEqual(['new-cup', expect.any(String)]);
  });

  it('ROC-285: 후보 16개는 16강, 9~15개는 8강으로 등록한다', async () => {
    const api = createApi();

    const sixteen = await api.createWorldCup({
      ...validInput,
      candidateIds: [...ownIds, ...existingIds.slice(0, 12)],
    });
    const eleven = await api.createWorldCup({
      ...validInput,
      candidateIds: [...ownIds.slice(0, 1), ...existingIds.slice(0, 10)],
    });

    expect(sixteen.roundSize).toBe(16);
    expect(eleven.roundSize).toBe(8);
  });

  it.each([
    ['제목이 비면', { title: '  ' }],
    ['후보가 7개면', { candidateIds: [...ownIds.slice(0, 2), ...existingIds.slice(0, 5)] }],
    ['우리 회사 상품이 없으면', { candidateIds: existingIds.slice(0, 8) }],
    [
      '같은 상품을 두 번 넣으면',
      { candidateIds: [...validInput.candidateIds.slice(0, 7), ownIds[0]] },
    ],
    ['모르는 상품이 있으면', { candidateIds: [...validInput.candidateIds.slice(0, 7), 'unknown'] }],
  ])('ROC-285: %s 400 INVALID_INPUT으로 거절하고 목록은 그대로다', async (_name, override) => {
    const api = createApi();

    await expectInvalid(api.createWorldCup({ ...validInput, ...override }));

    expect(await api.getMyWorldCups()).toHaveLength(1);
  });
});

describe('목업 기업 월드컵 API 후보 상한', () => {
  it('ROC-285: 후보가 17개면 400 INVALID_INPUT으로 거절한다', async () => {
    const extra = { id: 'extra', name: '추가 상품', kind: 'existing' as const };
    const api = createApi({ existingCandidates: [...MOCK_EXISTING_CANDIDATES, extra] });

    await expectInvalid(
      api.createWorldCup({ ...validInput, candidateIds: [...ownIds, ...existingIds, 'extra'] }),
    );
  });
});

describe('목업 기업 월드컵 API 내리기', () => {
  it('ROC-285: 내리면 목록에 closed로 남고 다른 월드컵은 그대로다', async () => {
    const api = createApi();
    await api.createWorldCup(validInput);

    const closed = await api.closeWorldCup('new-cup');

    expect(closed.status).toBe('closed');
    expect((await api.getMyWorldCups()).map(({ id, status }) => [id, status])).toEqual([
      ['new-cup', 'closed'],
      ['d4000000-0000-4000-8000-000000000001', 'active'],
    ]);
  });

  it('ROC-285: 이미 내린 월드컵을 또 내려도 성공이다(멱등)', async () => {
    const api = createApi();
    await api.closeWorldCup('d4000000-0000-4000-8000-000000000001');

    await expect(api.closeWorldCup('d4000000-0000-4000-8000-000000000001')).resolves.toMatchObject({
      status: 'closed',
    });
  });

  it('ROC-285: 없는 월드컵은 404 WORLDCUP_NOT_FOUND다', async () => {
    await expect(createApi().closeWorldCup('none')).rejects.toMatchObject({
      status: 404,
      code: 'WORLDCUP_NOT_FOUND',
    });
  });
});

describe('목업 기업 월드컵 API 빈 상태', () => {
  it('ROC-285: 초기 월드컵·후보를 비우면 빈 배열을 돌려준다', async () => {
    const api = createApi({ initialWorldCups: [], ownCandidates: [], existingCandidates: [] });

    expect(await api.getMyWorldCups()).toEqual([]);
    expect(await api.getCandidates()).toEqual([]);
  });
});
