import { act, fireEvent, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiError } from '../../api/apiError';
import { createMockWorldCupApi } from '../../api/worldCupMock';
import { errorBody, mockApi } from '../../test/mockApi';
import { LOCATION_TEST_ID, renderWithRoute, TEST_AUTH_STATES } from '../../test/renderWithRoute';
import { stubWorldCupApi } from '../../test/worldCupApi';

const FIRST_CUP_TITLE = '나왔으면 좋겠는 신상 월드컵 8강';
const FIRST_CUP_PATH = '/worldcup/a2f4c7d0-3b1e-4f6a-9c85-7e0d1b2c3a01';
const COMPANY_CUP_PATH = '/worldcup/a2f4c7d0-3b1e-4f6a-9c85-7e0d1b2c3a03';
const RESULT_TITLE = '이번 우승은 이 상품이에요';
const SERVER_ERROR = new ApiError({ status: 500, code: 'INTERNAL_ERROR', message: '서버 오류' });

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

describe('신상 월드컵 목록(ROC-271)', () => {
  it('소비자는 /worldcup에서 운영진 제작 탭의 월드컵 2개를 본다', async () => {
    stubWorldCupApi();
    renderWithRoute('/worldcup', TEST_AUTH_STATES.consumerComplete);

    await screen.findByRole('heading', { level: 2, name: FIRST_CUP_TITLE });
    expect(screen.getByRole('heading', { level: 1, name: '신상 월드컵' })).toBeInTheDocument();
    expect(cupTitles()).toEqual([FIRST_CUP_TITLE, '겨울 간식 8강']);
    expect(screen.getByRole('button', { name: '운영진 제작 2' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    expect(screen.getByRole('button', { name: '기업 등록 1' })).toHaveAttribute(
      'aria-pressed',
      'false',
    );
    // 집계 API가 없어 참여 수는 보이지 않는다.
    expect(screen.queryByText(/참여 \d/)).not.toBeInTheDocument();
  });

  it('기업 등록 탭을 누르면 기업 등록 월드컵만 보인다', async () => {
    stubWorldCupApi();
    renderWithRoute('/worldcup', TEST_AUTH_STATES.consumerComplete);
    await screen.findByRole('heading', { level: 2, name: FIRST_CUP_TITLE });

    fireEvent.click(screen.getByRole('button', { name: '기업 등록 1' }));

    expect(cupTitles()).toEqual(['면 요리 신상 8강']);
    expect(screen.getByRole('link', { name: '면 요리 신상 8강 참여하기' })).toHaveAttribute(
      'href',
      COMPANY_CUP_PATH,
    );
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
          organizer: 'operator' as const,
          roundSize: 8,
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
    expect(screen.queryByRole('button', { name: /운영진 제작/ })).not.toBeInTheDocument();
  });
});

describe('신상 월드컵 진행(ROC-271)', () => {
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

  it('대결 화면은 두 후보의 이름과 규격·가격을 보이고, 선택은 제출 함수로 넘긴다', async () => {
    const stubs = stubWorldCupApi({}, FIXED_RANDOM);
    renderWithRoute(FIRST_CUP_PATH, TEST_AUTH_STATES.consumerComplete);
    await screen.findByText('8강 · 1 / 4');

    expect(screen.getAllByRole('heading', { level: 2 })).toHaveLength(2);
    expect(screen.getAllByText(/원$/)).toHaveLength(2);
    pickFirst();

    await waitFor(() => expect(stubs.submitPick).toHaveBeenCalledTimes(1));
    expect(stubs.submitPick.mock.calls[0][0]).toMatchObject({
      worldCupId: 'a2f4c7d0-3b1e-4f6a-9c85-7e0d1b2c3a01',
      roundSize: 8,
      matchNumber: 1,
    });
  });

  it('같은 경기에서 카드를 빠르게 두 번 눌러도 선택은 한 번만 제출하고 한 경기만 넘어간다', async () => {
    const stubs = stubWorldCupApi({}, FIXED_RANDOM);
    renderWithRoute(FIRST_CUP_PATH, TEST_AUTH_STATES.consumerComplete);
    await screen.findByText('8강 · 1 / 4');

    const [firstPick] = screen.getAllByRole('button', { name: /이 상품 선택$/ });
    // 다시 그리기 전에 두 번째 클릭이 들어오는 경우(느린 기기의 연타). act로 묶어 두 클릭 사이에 화면을 다시 그리지 않는다.
    act(() => {
      firstPick.click();
      firstPick.click();
    });

    await waitFor(() => expect(stubs.submitPick).toHaveBeenCalledTimes(1));
    expect(screen.getByText('8강 · 2 / 4')).toBeInTheDocument();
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

  it('선택 제출이 실패해도 진행은 멈추지 않는다', async () => {
    stubWorldCupApi({ submitPick: () => Promise.reject(SERVER_ERROR) }, FIXED_RANDOM);
    renderWithRoute(FIRST_CUP_PATH, TEST_AUTH_STATES.consumerComplete);
    await screen.findByText('8강 · 1 / 4');

    playUntilResult();

    expect(screen.getByRole('heading', { level: 1, name: RESULT_TITLE })).toBeInTheDocument();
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
      createMockWorldCupApi({ latencyMs: 0, random: FIXED_RANDOM }).getWorldCup,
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

  it('후보 수가 2의 거듭제곱이 아닌 월드컵은 참여할 수 없다는 안내를 보인다', async () => {
    stubWorldCupApi({
      getWorldCup: (worldCupId) =>
        Promise.resolve({
          id: worldCupId,
          title: '후보 부족',
          description: '',
          organizer: 'operator',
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
