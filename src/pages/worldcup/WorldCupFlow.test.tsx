import { act, fireEvent, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiError } from '../../api/apiError';
import { createFakeWorldCupApi } from '../../test/worldCupFake';
import { createResultQueueStore } from '../../api/worldCupResultDelivery';
import { clearSession, signIn } from '../../auth/session';
import { makeAccessToken } from '../../test/accessTokens';
import { errorBody, mockApi } from '../../test/mockApi';
import { LOCATION_TEST_ID, renderWithRoute, TEST_AUTH_STATES } from '../../test/renderWithRoute';
import { stubWorldCupApi } from '../../test/worldCupApi';

/*
 * TC 시나리오 없음: ROC-271·ROC-297 — 소비자는 만든 쪽에 따른 구분 없이 한 목록에서 월드컵을 골라 8강으로 대결하고,
 * 결승까지 마치면 우승 결과 1건만 보내며 우승 결과 화면에서 우승 랭킹을 본다(공통 ADR-070).
 */

const FIRST_CUP_TITLE = '상품 월드컵 8강';
const FIRST_CUP_ID = 'a2f4c7d0-3b1e-4f6a-9c85-7e0d1b2c3a01';
const FIRST_CUP_PATH = `/worldcup/${FIRST_CUP_ID}`;
const RESULT_TITLE = '이번 우승은 이 상품이에요';
const SERVER_ERROR = new ApiError({ status: 500, code: 'INTERNAL_ERROR', message: '서버 오류' });
/** 다시 보내도 소용없는 오류. 재시도 대기 없이 바로 버려진다. */
const BAD_REQUEST = new ApiError({ status: 400, code: 'INVALID_INPUT', message: '잘못된 요청' });

/** 난수 0 고정: 대진 순서가 항상 같다. */
const FIXED_RANDOM = () => 0;

let server: ReturnType<typeof mockApi> | undefined;

beforeEach(() => {
  // 월드컵 화면은 HTTP를 부르지 않는다. 어떤 요청이든 오면 기록해 두고 테스트가 확인한다.
  server = mockApi(() => ({ status: 500, data: errorBody('UNEXPECTED', '부르면 안 되는 요청') }));
});

afterEach(() => {
  server?.restore();
  server = undefined;
  vi.restoreAllMocks();
});

function pathname() {
  return screen.getByTestId(LOCATION_TEST_ID).textContent;
}

function cupTitles() {
  return screen.getAllByRole('heading', { level: 2 }).map((heading) => heading.textContent);
}

/** 지금 경기의 첫째 후보를 고른다. */
function pickFirst() {
  const [firstPick] = screen.getAllByRole('button', { name: /이 상품 선택$/ });
  fireEvent.click(firstPick);
}

function playUntilResult() {
  for (let match = 0; match < 7; match += 1) pickFirst();
}

describe('상품 월드컵 목록(ROC-271)', () => {
  it('ROC-297: 소비자는 /worldcup에서 월드컵 3개를 한 목록으로 본다. 탭도, 만든 쪽(운영진·기업) 표시도 없다', async () => {
    stubWorldCupApi();
    renderWithRoute('/worldcup', TEST_AUTH_STATES.consumerComplete);

    await screen.findByRole('heading', { level: 2, name: FIRST_CUP_TITLE });
    expect(screen.getByRole('heading', { level: 1, name: '상품 월드컵' })).toBeInTheDocument();
    expect(cupTitles()).toEqual([FIRST_CUP_TITLE, '겨울 간식 8강', '면 요리 8강']);
    expect(screen.queryByRole('button', { name: /운영진 제작|기업 등록/ })).not.toBeInTheDocument();
    expect(screen.queryByText(/운영진|기업 등록|기업이 등록/)).not.toBeInTheDocument();
    // 집계 API가 없어 참여 수는 보이지 않는다.
    expect(screen.queryByText(/참여 \d/)).not.toBeInTheDocument();
  });

  it('ROC-324: 목록 카드마다 대표 상품 이미지 2개(alt는 상품명)와 VS를 서버 순서대로 보인다', async () => {
    stubWorldCupApi();
    renderWithRoute('/worldcup', TEST_AUTH_STATES.consumerComplete);

    await screen.findByRole('heading', { level: 2, name: FIRST_CUP_TITLE });
    const firstCard = screen
      .getByRole('heading', { level: 2, name: FIRST_CUP_TITLE })
      .closest('li');
    expect(firstCard).not.toBeNull();
    expect(
      within(firstCard as HTMLElement)
        .getAllByRole('img')
        .map((image) => image.getAttribute('alt')),
    ).toEqual(['떡갈비 냉동 김밥', '불향 마라 비빔면']);
    expect(screen.getAllByText('VS')).toHaveLength(3);
    // 대표 상품에는 가격·단위·브랜드를 보이지 않는다(상품명만).
    expect(within(firstCard as HTMLElement).queryByText(/원|230g/)).not.toBeInTheDocument();
  });

  it('ROC-297: 카드 제목·소개는 2줄에서 말줄임한다', async () => {
    stubWorldCupApi({
      getWorldCups: () =>
        Promise.resolve([
          {
            id: 'w1',
            title: '아주 긴 제목'.repeat(10),
            description: '아주 긴 소개'.repeat(10),
            roundSize: 8,
            coverProducts: [],
          },
        ]),
    });
    renderWithRoute('/worldcup', TEST_AUTH_STATES.consumerComplete);

    const title = await screen.findByRole('heading', { level: 2 });
    expect(title).toHaveClass('line-clamp-2');
    expect(screen.getByText('아주 긴 소개'.repeat(10))).toHaveClass('line-clamp-2');
  });

  it('참여하기를 누르면 그 월드컵의 첫 대결(8강 1 / 4)로 간다', async () => {
    stubWorldCupApi();
    renderWithRoute('/worldcup', TEST_AUTH_STATES.consumerComplete);

    fireEvent.click(await screen.findByRole('link', { name: `${FIRST_CUP_TITLE} 참여하기` }));

    expect(pathname()).toBe(FIRST_CUP_PATH);
    expect(
      await screen.findByRole('heading', { level: 1, name: '둘 중 더 나왔으면 하는 상품은?' }),
    ).toBeInTheDocument();
    expect(screen.getByText('8강 · 1 / 4')).toBeInTheDocument();
  });

  it('목록을 받는 동안 불러오는 중 안내를 보인다', async () => {
    stubWorldCupApi({ getWorldCups: () => new Promise(() => undefined) });
    renderWithRoute('/worldcup', TEST_AUTH_STATES.consumerComplete);

    expect(
      (await screen.findByText('월드컵 목록을 불러오는 중')).closest('[role="status"]'),
    ).not.toBeNull();
    expect(screen.queryByRole('link', { name: /참여하기/ })).not.toBeInTheDocument();
  });

  it('목록 조회가 실패하면 오류와 다시 시도를 보이고, 다시 시도하면 목록이 나온다', async () => {
    const getWorldCups = vi.fn().mockRejectedValueOnce(SERVER_ERROR);
    const stubs = stubWorldCupApi({ getWorldCups });
    renderWithRoute('/worldcup', TEST_AUTH_STATES.consumerComplete);

    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent('월드컵을 불러오지 못했어요');

    stubs.getWorldCups.mockImplementation(() =>
      Promise.resolve([
        {
          id: 'w1',
          title: '다시 받은 월드컵',
          description: '설명',
          roundSize: 8,
          coverProducts: [],
        },
      ]),
    );
    fireEvent.click(within(alert).getByRole('button', { name: '다시 시도' }));

    expect(
      await screen.findByRole('heading', { level: 2, name: '다시 받은 월드컵' }),
    ).toBeInTheDocument();
  });

  it('참여할 월드컵이 없으면 안내와 장보기로 가는 링크를 보인다(요구사항 §8)', async () => {
    stubWorldCupApi({ getWorldCups: () => Promise.resolve([]) });
    renderWithRoute('/worldcup', TEST_AUTH_STATES.consumerComplete);

    expect(
      await screen.findByRole('heading', { name: '지금 참여할 수 있는 월드컵이 없어요.' }),
    ).toBeInTheDocument();
    expect(screen.getByRole('link', { name: '장보기로 가기' })).toHaveAttribute('href', '/shop');
  });
});

describe('상품 월드컵 진행(ROC-271)', () => {
  it('8강 4경기 → 4강 2경기 → 결승을 거쳐 우승 결과에 이른다', async () => {
    stubWorldCupApi({}, FIXED_RANDOM);
    renderWithRoute(FIRST_CUP_PATH, TEST_AUTH_STATES.consumerComplete);

    expect(await screen.findByText('8강 · 1 / 4')).toBeInTheDocument();
    expect(screen.getAllByRole('button', { name: /이 상품 선택$/ })).toHaveLength(2);
    expect(screen.getByRole('progressbar', { name: '라운드 진행' })).toHaveAttribute(
      'aria-valuenow',
      '1',
    );

    pickFirst();
    expect(screen.getByText('8강 · 2 / 4')).toBeInTheDocument();
    pickFirst();
    pickFirst();
    pickFirst();
    expect(screen.getByText('4강 · 1 / 2')).toBeInTheDocument();
    pickFirst();
    expect(screen.getByText('4강 · 2 / 2')).toBeInTheDocument();
    pickFirst();
    expect(screen.getByText('결승 · 1 / 1')).toBeInTheDocument();
    pickFirst();

    expect(screen.getByRole('heading', { level: 1, name: RESULT_TITLE })).toBeInTheDocument();
    expect(screen.getByRole('region', { name: '우승 상품' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /이 상품 선택$/ })).not.toBeInTheDocument();
  });

  it('대결 화면에는 월드컵을 만든 쪽(운영진·기업)을 표시하지 않는다', async () => {
    stubWorldCupApi({}, FIXED_RANDOM);
    renderWithRoute(FIRST_CUP_PATH, TEST_AUTH_STATES.consumerComplete);

    await screen.findByText('8강 · 1 / 4');

    expect(screen.queryByText(/운영진|기업 등록/)).not.toBeInTheDocument();
    expect(screen.getByText(FIRST_CUP_TITLE)).toBeInTheDocument();
  });

  it('대결 화면은 두 후보의 이름과 규격·가격을 보인다', async () => {
    stubWorldCupApi({}, FIXED_RANDOM);
    renderWithRoute(FIRST_CUP_PATH, TEST_AUTH_STATES.consumerComplete);
    await screen.findByText('8강 · 1 / 4');

    expect(screen.getAllByRole('heading', { level: 2 })).toHaveLength(2);
    expect(screen.getAllByText(/원$/)).toHaveLength(2);
  });

  it('ROC-297: 대결마다 보내지 않는다. 결승 전까지 6번 고르는 동안 결과 제출은 없다', async () => {
    const stubs = stubWorldCupApi({}, FIXED_RANDOM);
    renderWithRoute(FIRST_CUP_PATH, TEST_AUTH_STATES.consumerComplete);
    await screen.findByText('8강 · 1 / 4');

    for (let match = 0; match < 6; match += 1) pickFirst();

    expect(screen.getByText('결승 · 1 / 1')).toBeInTheDocument();
    expect(stubs.submitResult).not.toHaveBeenCalled();
  });

  it('ROC-297: 결승까지 마치면 우승 상품 1건을 {id, winnerProductId, occurredAt}로 한 번만 제출한다', async () => {
    const stubs = stubWorldCupApi({}, FIXED_RANDOM);
    renderWithRoute(FIRST_CUP_PATH, TEST_AUTH_STATES.consumerComplete);
    await screen.findByText('8강 · 1 / 4');
    playUntilResult();

    await waitFor(() => expect(stubs.submitResult).toHaveBeenCalledTimes(1));
    const [worldCupId, result] = stubs.submitResult.mock.calls[0];
    expect(worldCupId).toBe(FIRST_CUP_ID);
    expect(Object.keys(result).sort()).toEqual(['id', 'occurredAt', 'winnerProductId']);
    expect(result.id).toMatch(
      /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/,
    );
    expect(new Date(result.occurredAt).toISOString()).toBe(result.occurredAt);
    // 제출한 우승 상품은 화면의 우승 상품과 같다(상품 상세 링크의 id).
    expect(screen.getByRole('link', { name: '상품 보러 가기' })).toHaveAttribute(
      'href',
      `/shop/products/${result.winnerProductId}`,
    );
  });

  it('같은 경기에서 카드를 빠르게 두 번 눌러도 한 경기만 넘어가고, 결승에서 두 번 눌러도 결과는 한 번만 제출한다', async () => {
    const stubs = stubWorldCupApi({}, FIXED_RANDOM);
    renderWithRoute(FIRST_CUP_PATH, TEST_AUTH_STATES.consumerComplete);
    await screen.findByText('8강 · 1 / 4');

    const [firstPick] = screen.getAllByRole('button', { name: /이 상품 선택$/ });
    // 다시 그리기 전에 두 번째 클릭이 들어오는 경우(느린 기기의 연타). act로 묶어 두 클릭 사이에 화면을 다시 그리지 않는다.
    act(() => {
      firstPick.click();
      firstPick.click();
    });
    expect(screen.getByText('8강 · 2 / 4')).toBeInTheDocument();

    for (let match = 0; match < 5; match += 1) pickFirst();
    const [finalPick] = screen.getAllByRole('button', { name: /이 상품 선택$/ });
    act(() => {
      finalPick.click();
      finalPick.click();
    });

    await waitFor(() => expect(stubs.submitResult).toHaveBeenCalledTimes(1));
    expect(screen.getByRole('heading', { level: 1, name: RESULT_TITLE })).toBeInTheDocument();
  });

  it('ROC-297: 중간에 그만두면(나가기) 결과를 보내지 않는다', async () => {
    const stubs = stubWorldCupApi({}, FIXED_RANDOM);
    renderWithRoute(FIRST_CUP_PATH, TEST_AUTH_STATES.consumerComplete);
    await screen.findByText('8강 · 1 / 4');
    pickFirst();
    pickFirst();

    fireEvent.click(screen.getByRole('link', { name: '나가기' }));

    expect(pathname()).toBe('/worldcup');
    expect(stubs.submitResult).not.toHaveBeenCalled();
  });

  it('월드컵 화면에서는 어떤 HTTP 요청도 보내지 않는다(impression·선택 이벤트 없음)', async () => {
    stubWorldCupApi({}, FIXED_RANDOM);
    renderWithRoute('/worldcup', TEST_AUTH_STATES.consumerComplete);
    fireEvent.click(await screen.findByRole('link', { name: `${FIRST_CUP_TITLE} 참여하기` }));
    await screen.findByText('8강 · 1 / 4');
    playUntilResult();

    expect(screen.getByRole('heading', { level: 1, name: RESULT_TITLE })).toBeInTheDocument();
    expect(server?.calls).toEqual([]);
  });

  it('ROC-297: 결과 제출이 실패해도 우승 결과 화면과 랭킹은 멈추지 않고 그대로 보인다', async () => {
    stubWorldCupApi({ submitResult: () => Promise.reject(BAD_REQUEST) }, FIXED_RANDOM);
    renderWithRoute(FIRST_CUP_PATH, TEST_AUTH_STATES.consumerComplete);
    await screen.findByText('8강 · 1 / 4');

    playUntilResult();

    expect(screen.getByRole('heading', { level: 1, name: RESULT_TITLE })).toBeInTheDocument();
    expect(await screen.findByText('24판 중 우승 횟수 순이에요')).toBeInTheDocument();
  });

  it('우승 결과에서 상품 보러 가기는 우승 상품 상세로, 다른 월드컵은 목록으로 간다', async () => {
    stubWorldCupApi({}, FIXED_RANDOM);
    renderWithRoute(FIRST_CUP_PATH, TEST_AUTH_STATES.consumerComplete);
    await screen.findByText('8강 · 1 / 4');
    playUntilResult();

    const productLink = screen.getByRole('link', { name: '상품 보러 가기' });
    expect(productLink.getAttribute('href')).toMatch(/^\/shop\/products\/[0-9a-f-]{36}$/);
    expect(
      within(screen.getByRole('region', { name: '우승 상품' })).getByRole('heading', { level: 2 }),
    ).toBeInTheDocument();
    expect(screen.getByText('상품 상세에서 가상 구매도 할 수 있어요.')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('link', { name: '다른 월드컵' }));

    expect(pathname()).toBe('/worldcup');
  });

  it('다시 하기를 누르면 새 대진을 받아 8강 1 / 4부터 다시 한다(중복 참여 허용)', async () => {
    const stubs = stubWorldCupApi({}, FIXED_RANDOM);
    renderWithRoute(FIRST_CUP_PATH, TEST_AUTH_STATES.consumerComplete);
    await screen.findByText('8강 · 1 / 4');
    playUntilResult();

    fireEvent.click(screen.getByRole('button', { name: '다시 하기' }));

    expect(await screen.findByText('8강 · 1 / 4')).toBeInTheDocument();
    expect(stubs.getWorldCup).toHaveBeenCalledTimes(2);
    expect(pathname()).toBe(FIRST_CUP_PATH);
  });

  it('ROC-297: 다시 하기로 새 판을 끝내면 그 판의 결과를 따로(다른 id로) 한 번 더 제출한다', async () => {
    const stubs = stubWorldCupApi({}, FIXED_RANDOM);
    renderWithRoute(FIRST_CUP_PATH, TEST_AUTH_STATES.consumerComplete);
    await screen.findByText('8강 · 1 / 4');
    playUntilResult();
    await waitFor(() => expect(stubs.submitResult).toHaveBeenCalledTimes(1));

    fireEvent.click(screen.getByRole('button', { name: '다시 하기' }));
    await screen.findByText('8강 · 1 / 4');
    playUntilResult();

    await waitFor(() => expect(stubs.submitResult).toHaveBeenCalledTimes(2));
    const [first, second] = stubs.submitResult.mock.calls.map(([, result]) => result.id);
    expect(first).not.toBe(second);
  });

  it('나가기는 목록으로 돌아간다', async () => {
    stubWorldCupApi({}, FIXED_RANDOM);
    renderWithRoute(FIRST_CUP_PATH, TEST_AUTH_STATES.consumerComplete);
    await screen.findByText('8강 · 1 / 4');

    fireEvent.click(screen.getByRole('link', { name: '나가기' }));

    expect(pathname()).toBe('/worldcup');
  });

  it('대진을 받는 동안 불러오는 중 안내를 보인다', async () => {
    stubWorldCupApi({ getWorldCup: () => new Promise(() => undefined) });
    renderWithRoute(FIRST_CUP_PATH, TEST_AUTH_STATES.consumerComplete);

    expect(
      (await screen.findByText('월드컵을 불러오는 중')).closest('[role="status"]'),
    ).not.toBeNull();
  });

  it('조회가 실패하면 오류와 다시 시도를 보이고, 다시 시도하면 대결이 시작된다', async () => {
    const getWorldCup = vi.fn().mockRejectedValueOnce(SERVER_ERROR);
    const stubs = stubWorldCupApi({ getWorldCup }, FIXED_RANDOM);
    renderWithRoute(FIRST_CUP_PATH, TEST_AUTH_STATES.consumerComplete);

    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent('월드컵을 불러오지 못했어요');
    stubs.getWorldCup.mockImplementation(
      createFakeWorldCupApi({ latencyMs: 0, random: FIXED_RANDOM }).getWorldCup,
    );
    fireEvent.click(within(alert).getByRole('button', { name: '다시 시도' }));

    expect(await screen.findByText('8강 · 1 / 4')).toBeInTheDocument();
  });

  it('없는 월드컵은 목록으로 돌아가는 안내를 보인다', async () => {
    stubWorldCupApi();
    renderWithRoute('/worldcup/없는-월드컵', TEST_AUTH_STATES.consumerComplete);

    expect(
      await screen.findByRole('heading', { name: '참여할 수 없는 월드컵이에요.' }),
    ).toBeInTheDocument();
    fireEvent.click(screen.getByRole('link', { name: '월드컵 목록으로' }));
    expect(pathname()).toBe('/worldcup');
  });

  it('ROC-297: 후보가 8개가 아닌 월드컵은 4개(2의 거듭제곱)여도 참여할 수 없다는 안내를 보인다', async () => {
    stubWorldCupApi({
      getWorldCup: (worldCupId) =>
        Promise.resolve({
          id: worldCupId,
          title: '후보 4개',
          description: '',
          roundSize: 4,
          candidates: Array.from({ length: 4 }, (_, index) => ({
            id: `p${index}`,
            name: `상품 ${index}`,
            price: 1000,
            unitLabel: '1개',
            imageUrl: '',
          })),
        }),
    });
    renderWithRoute(FIRST_CUP_PATH, TEST_AUTH_STATES.consumerComplete);

    expect(
      await screen.findByRole('heading', { name: '참여할 수 없는 월드컵이에요.' }),
    ).toBeInTheDocument();
  });

  it('후보 수가 2의 거듭제곱이 아닌 월드컵은 참여할 수 없다는 안내를 보인다', async () => {
    stubWorldCupApi({
      getWorldCup: (worldCupId) =>
        Promise.resolve({
          id: worldCupId,
          title: '후보 부족',
          description: '',
          roundSize: 6,
          candidates: Array.from({ length: 6 }, (_, index) => ({
            id: `p${index}`,
            name: `상품 ${index}`,
            price: 1000,
            unitLabel: '1개',
            imageUrl: '',
          })),
        }),
    });
    renderWithRoute(FIRST_CUP_PATH, TEST_AUTH_STATES.consumerComplete);

    expect(
      await screen.findByRole('heading', { name: '참여할 수 없는 월드컵이에요.' }),
    ).toBeInTheDocument();
  });
});

describe('우승 결과 화면의 우승 랭킹(ROC-297)', () => {
  async function playToResult() {
    renderWithRoute(FIRST_CUP_PATH, TEST_AUTH_STATES.consumerComplete);
    await screen.findByText('8강 · 1 / 4');
    playUntilResult();
  }

  function rankingPanel() {
    return screen.getByRole('region', { name: '우승 랭킹' });
  }

  it('우승 결과 아래에 이 월드컵의 우승 랭킹이 후보 8개(0회 포함) 우승 횟수 순으로 보이고, 방금 끝낸 판이 반영돼 있다', async () => {
    const stubs = stubWorldCupApi({}, FIXED_RANDOM);
    await playToResult();

    expect(
      await within(rankingPanel()).findByText('25판 중 우승 횟수 순이에요'),
    ).toBeInTheDocument();
    expect(stubs.getRanking).toHaveBeenCalledWith(FIRST_CUP_ID, expect.anything());
    const rows = within(rankingPanel()).getAllByRole('listitem');
    expect(rows).toHaveLength(8);
    expect(within(rows[0]).getByText('1')).toBeInTheDocument();
    expect(within(rows[0]).getByText('콜라향 제로 탄산수')).toBeInTheDocument();
    expect(within(rows[0]).getByText('우승 7회')).toBeInTheDocument();
    expect(within(rows[7]).getByText('우승 0회')).toBeInTheDocument();
    expect(within(rows[7]).getByText('0%')).toBeInTheDocument();
    const wins = rows.map((row) => Number(/우승 (\d+)회/.exec(row.textContent ?? '')?.[1]));
    expect(wins.reduce((sum, count) => sum + count, 0)).toBe(25);
    expect(wins).toEqual([...wins].sort((a, b) => b - a));
    // 랭킹 줄에는 만든 쪽·브랜드·상품 유형이 없다(BR-003).
    expect(within(rankingPanel()).queryByText(/운영진|기업|테스트|기존/)).not.toBeInTheDocument();
  });

  it('랭킹은 결과를 보내는 첫 요청이 끝난 뒤에 받는다', async () => {
    let finishSubmit: () => void = () => undefined;
    const stubs = stubWorldCupApi(
      {
        submitResult: () =>
          new Promise((resolve) => {
            finishSubmit = () => resolve({ saved: ['x'], duplicates: [] });
          }),
      },
      FIXED_RANDOM,
    );
    await playToResult();

    expect(await screen.findByText('우승 랭킹을 불러오는 중')).toBeInTheDocument();
    expect(stubs.getRanking).not.toHaveBeenCalled();
    await act(async () => finishSubmit());

    await waitFor(() => expect(stubs.getRanking).toHaveBeenCalledTimes(1));
    expect(await screen.findByText(/판 중 우승 횟수 순이에요/)).toBeInTheDocument();
  });

  it('랭킹을 받는 동안 자리표시를 보이고 우승 결과와 버튼은 그대로 쓸 수 있다', async () => {
    stubWorldCupApi({ getRanking: () => new Promise(() => undefined) }, FIXED_RANDOM);
    await playToResult();

    expect(await screen.findByText('우승 랭킹을 불러오는 중')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: '상품 보러 가기' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: '다시 하기' })).toBeInTheDocument();
    expect(within(rankingPanel()).queryByRole('listitem')).not.toBeInTheDocument();
  });

  it('랭킹 조회가 실패하면 그 영역에 오류와 다시 시도를 보이고, 다시 시도하면 랭킹이 나온다', async () => {
    const stubs = stubWorldCupApi({}, FIXED_RANDOM);
    const realGetRanking = stubs.getRanking.getMockImplementation();
    let attempts = 0;
    stubs.getRanking.mockImplementation((worldCupId, signal) => {
      attempts += 1;
      return attempts === 1 || !realGetRanking
        ? Promise.reject(SERVER_ERROR)
        : realGetRanking(worldCupId, signal);
    });
    await playToResult();

    const alert = await within(rankingPanel()).findByRole('alert');
    expect(alert).toHaveTextContent('우승 랭킹을 불러오지 못했어요');
    // 우승 결과와 버튼은 그대로다.
    expect(screen.getByRole('heading', { level: 1, name: RESULT_TITLE })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: '상품 보러 가기' })).toBeInTheDocument();

    fireEvent.click(within(alert).getByRole('button', { name: '다시 시도' }));

    expect(await within(rankingPanel()).findByText(/판 중 우승 횟수 순이에요/)).toBeInTheDocument();
  });

  it('다시 하기 뒤 새 판의 우승 결과 화면은 지난 랭킹이 아닌 새로 받은 랭킹을 보인다', async () => {
    const stubs = stubWorldCupApi({}, FIXED_RANDOM);
    await playToResult();
    expect(
      await within(rankingPanel()).findByText('25판 중 우승 횟수 순이에요'),
    ).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: '다시 하기' }));
    await screen.findByText('8강 · 1 / 4');
    playUntilResult();

    expect(
      await within(rankingPanel()).findByText('26판 중 우승 횟수 순이에요'),
    ).toBeInTheDocument();
    expect(stubs.getRanking).toHaveBeenCalledTimes(2);
  });
});

describe('임시 큐 다시 보내기(ROC-297)', () => {
  const OWNER = 'consumer-queue';
  const PENDING = {
    worldCupId: FIRST_CUP_ID,
    result: { id: 'r-queued', winnerProductId: 'p-1', occurredAt: '2026-11-12T01:00:00Z' },
  };

  beforeEach(() => {
    window.localStorage.clear();
    signIn({
      role: 'consumer',
      accessToken: makeAccessToken({ role: 'consumer', sub: OWNER }),
      profileComplete: true,
      consumer: { id: OWNER, nickname: '소비자', ageGroup: '20s', gender: 'female' },
    });
    createResultQueueStore().add(OWNER, PENDING);
  });

  afterEach(() => {
    clearSession({ role: 'consumer', reason: 'logout' });
    window.localStorage.clear();
  });

  it('월드컵 목록에 들어오면 큐에 남은 우승 결과를 다시 보내고 지운다', async () => {
    const stubs = stubWorldCupApi();
    renderWithRoute('/worldcup', TEST_AUTH_STATES.consumerComplete);

    await waitFor(() => expect(stubs.submitResult).toHaveBeenCalledTimes(1));
    expect(stubs.submitResult).toHaveBeenCalledWith(FIRST_CUP_ID, PENDING.result);
    await waitFor(() => expect(createResultQueueStore().read(OWNER)).toEqual([]));
  });

  it('대결 화면에 들어와도 큐에 남은 결과를 다시 보낸다', async () => {
    const stubs = stubWorldCupApi({}, FIXED_RANDOM);
    renderWithRoute(FIRST_CUP_PATH, TEST_AUTH_STATES.consumerComplete);

    await waitFor(() =>
      expect(stubs.submitResult).toHaveBeenCalledWith(FIRST_CUP_ID, PENDING.result),
    );
  });
});
