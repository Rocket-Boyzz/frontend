import { act, fireEvent, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiError } from '../../api/apiError';
import { FAKE_EXISTING_CANDIDATES, FAKE_OWN_CANDIDATES } from '../../test/companyWorldCupFakeData';
import { errorBody, mockApi } from '../../test/mockApi';
import { renderWithRoute, TEST_AUTH_STATES } from '../../test/renderWithRoute';
import { stubCompanyWorldCupApi } from '../../test/companyWorldCupApi';

/*
 * TC 시나리오 없음: ROC-285·ROC-297 — 기업이 후보 8개를 고르고 제목을 넣어 월드컵을 등록하면 "진행 중"으로 목록에 추가되고,
 * 내리기로 내림이 되며, 월드컵마다 우승 랭킹을 볼 수 있다. 후보 8개가 아니거나 제목이 없으면 등록할 수 없고, 제목 30자·소개 40자를
 * 넘게 쓸 수 없다(공통 ADR-070). 화면 테스트용 가짜 API(src/test/companyWorldCupFake.ts)다.
 */

const SERVER_ERROR = new ApiError({ status: 500, code: 'INTERNAL_ERROR', message: '서버 오류' });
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

function renderScreen() {
  return renderWithRoute('/biz/worldcup', TEST_AUTH_STATES.company);
}

async function renderLoaded() {
  renderScreen();
  await screen.findByRole('button', { name: '불향 마라 비빔면' });
}

function createPanel() {
  return screen.getByRole('region', { name: '우리 회사 월드컵 만들기' });
}

function listPanel() {
  return screen.getByRole('region', { name: '우리 회사 월드컵' });
}

function chip(name: string) {
  return within(createPanel()).getByRole('button', { name });
}

function pick(...names: string[]) {
  for (const name of names) fireEvent.click(chip(name));
}

const OWN = FAKE_OWN_CANDIDATES.map(({ name }) => name);
const EXISTING = FAKE_EXISTING_CANDIDATES.map(({ name }) => name);
/** Figma 174:4933의 선택: 우리 회사 2 + 기존 6 = 8강. */
const FIGMA_PICKS = [...OWN.slice(0, 2), ...EXISTING.slice(0, 6)];

function typeTitle(value: string) {
  fireEvent.change(within(createPanel()).getByRole('textbox', { name: /^제목/ }), {
    target: { value },
  });
}

function submitButton() {
  return within(createPanel()).getByRole('button', { name: '등록하기' });
}

describe('상품 월드컵 만들기 화면(ROC-285)', () => {
  it('기업은 /biz/worldcup에서 만들기 폼과 등록한 월드컵을 본다', async () => {
    stubCompanyWorldCupApi();
    await renderLoaded();

    expect(screen.getByRole('heading', { level: 1, name: '상품 월드컵' })).toBeInTheDocument();
    const panel = createPanel();
    expect(within(panel).getByRole('textbox', { name: /^제목/ })).toBeRequired();
    expect(within(panel).getByRole('textbox', { name: '소개 (선택)' })).not.toBeRequired();
    expect(within(panel).getByText('우리 회사 상품 (진열 중)')).toBeInTheDocument();
    expect(within(panel).getByText('기존 상품')).toBeInTheDocument();
    for (const name of [...OWN, ...EXISTING])
      expect(chip(name)).toHaveAttribute('aria-pressed', 'false');

    const list = listPanel();
    expect(within(list).getByText('가온식품 라면 8강')).toBeInTheDocument();
    expect(within(list).getByText('10.25 등록 · 8강 · 완료 96판')).toBeInTheDocument();
    expect(within(list).getByText('진행 중')).toBeInTheDocument();
    expect(
      within(list).getByRole('button', { name: '가온식품 라면 8강 랭킹 보기' }),
    ).toHaveAttribute('aria-expanded', 'false');
    expect(
      within(list).getByRole('button', { name: '가온식품 라면 8강 내리기' }),
    ).toBeInTheDocument();
    expect(within(list).getByText(/내린 월드컵은 소비자 화면에서 바로 빠지고/)).toBeInTheDocument();
  });

  it('ROC-297: 만들기 안내는 후보 8개 고정으로 바뀌고 "첫 판은 우리 회사 상품과 기존 상품을 맞붙여요"는 없다', async () => {
    stubCompanyWorldCupApi();
    await renderLoaded();

    const panel = createPanel();
    expect(
      within(panel).getByText('후보는 8개예요. 진열 중인 우리 회사 상품만 넣을 수 있어요.'),
    ).toBeInTheDocument();
    expect(within(panel).queryByText(/맞붙여요/)).not.toBeInTheDocument();
    expect(within(panel).queryByText(/8개 이상/)).not.toBeInTheDocument();
  });

  it('후보를 고를 때마다 선택 수를 우리 회사·기존으로 나눠 보이고, 8개가 아니면 "후보를 8개 선택하세요."를 보이고 등록할 수 없다', async () => {
    stubCompanyWorldCupApi();
    await renderLoaded();

    pick(OWN[0], EXISTING[0], EXISTING[1]);

    expect(chip(OWN[0])).toHaveAttribute('aria-pressed', 'true');
    const summary = within(createPanel()).getByRole('status');
    expect(summary).toHaveTextContent('선택 3개 (우리 회사 1 · 기존 2)');
    expect(summary).toHaveTextContent('후보를 8개 선택하세요.');
    expect(within(createPanel()).getByText('1개 선택')).toBeInTheDocument();
    expect(within(createPanel()).getByText('2개 선택')).toBeInTheDocument();
    expect(submitButton()).toHaveAttribute('aria-disabled', 'true');
  });

  it('후보 7개에서 8개가 되면 안내가 8강 대진 생성으로 바뀐다. 제목이 없으면 제목 안내와 함께 등록할 수 없다', async () => {
    stubCompanyWorldCupApi();
    await renderLoaded();

    pick(...FIGMA_PICKS.slice(0, 7));
    expect(within(createPanel()).getByRole('status')).toHaveTextContent('후보를 8개 선택하세요.');
    pick(FIGMA_PICKS[7]);

    const summary = within(createPanel()).getByRole('status');
    expect(summary).toHaveTextContent('선택 8개 (우리 회사 2 · 기존 6)');
    expect(summary).toHaveTextContent('제목을 입력하세요.');
    expect(summary).not.toHaveTextContent('8강 대진 생성');
    expect(submitButton()).toHaveAttribute('aria-disabled', 'true');

    typeTitle('가온식품 면 요리 8강');

    expect(within(createPanel()).getByRole('status')).toHaveTextContent('8강 대진 생성');
    expect(submitButton()).not.toHaveAttribute('aria-disabled');
  });

  it('제목이 공백뿐이면 등록할 수 없다', async () => {
    stubCompanyWorldCupApi();
    await renderLoaded();
    pick(...FIGMA_PICKS);

    typeTitle('   ');

    expect(submitButton()).toHaveAttribute('aria-disabled', 'true');
  });

  it('우리 회사 상품 없이 기존 상품만 8개 고르면 우리 회사 상품을 고르라고 안내한다', async () => {
    stubCompanyWorldCupApi();
    await renderLoaded();

    pick(...EXISTING.slice(0, 8));
    typeTitle('제목');

    expect(within(createPanel()).getByRole('status')).toHaveTextContent(
      '우리 회사 상품을 1개 이상 선택하세요.',
    );
    expect(submitButton()).toHaveAttribute('aria-disabled', 'true');
  });

  it('ROC-297: 후보는 8개까지만 고를 수 있다. 8개를 고르면 나머지 후보는 비활성이고, 하나를 빼면 다시 고를 수 있다', async () => {
    stubCompanyWorldCupApi();
    await renderLoaded();

    pick(...FIGMA_PICKS);

    expect(chip(OWN[2])).toBeDisabled();
    expect(chip(EXISTING[6])).toBeDisabled();
    expect(within(createPanel()).getByRole('status')).toHaveTextContent('선택 8개');
    expect(within(createPanel()).queryByText(/최대 \d+개/)).not.toBeInTheDocument();
    fireEvent.click(chip(OWN[0]));
    expect(chip(OWN[2])).toBeEnabled();
    expect(within(createPanel()).getByRole('status')).toHaveTextContent('후보를 8개 선택하세요.');
  });

  it('ROC-297: 제목·소개 입력칸 아래에 글자 수를 "n / 30자"·"n / 40자"로 보인다(앞뒤 공백 제외, 이모지는 한 글자)', async () => {
    stubCompanyWorldCupApi();
    await renderLoaded();
    const panel = within(createPanel());
    expect(panel.getByText('0 / 30자')).toBeInTheDocument();
    expect(panel.getByText('0 / 40자')).toBeInTheDocument();

    typeTitle('  가온식품 면 요리 8강  ');
    fireEvent.change(panel.getByRole('textbox', { name: '소개 (선택)' }), {
      target: { value: '🍜🍜라면' },
    });

    expect(panel.getByText('12 / 30자')).toBeInTheDocument();
    expect(panel.getByText('4 / 40자')).toBeInTheDocument();
  });

  it('ROC-297: 제목이 30자를 넘으면 입력은 자르지 않고 오류 상태와 "카드에 2줄까지 보여요. n자를 줄여 주세요."를 보이며 등록을 막는다', async () => {
    stubCompanyWorldCupApi();
    await renderLoaded();
    pick(...FIGMA_PICKS);
    const title = within(createPanel()).getByRole('textbox', { name: /^제목/ });

    typeTitle('가'.repeat(35));

    // 한글 조합 중에도 입력이 끊기지 않도록 값을 그대로 둔다.
    expect(title).toHaveValue('가'.repeat(35));
    expect(title).toHaveAttribute('aria-invalid', 'true');
    const message = within(createPanel()).getByText(
      '카드에 2줄까지 보여요. 5자를 줄여 주세요. (35 / 30자)',
    );
    expect(message).toBeInTheDocument();
    expect(title.getAttribute('aria-describedby')).toContain(message.id);
    expect(submitButton()).toHaveAttribute('aria-disabled', 'true');
    // 막은 이유는 요약 줄에 보이고 등록하기 버튼이 그 요약을 설명으로 연결한다.
    const summary = within(createPanel()).getByRole('status');
    expect(summary).toHaveTextContent('제목·소개가 카드에 2줄을 넘어요.');
    expect(submitButton().getAttribute('aria-describedby')).toBe(summary.id);

    typeTitle('가'.repeat(30));

    expect(title).not.toHaveAttribute('aria-invalid');
    expect(within(createPanel()).getByText('30 / 30자')).toBeInTheDocument();
    expect(submitButton()).not.toHaveAttribute('aria-disabled');
  });

  it('ROC-297: 소개가 40자를 넘어도 같다. 40자까지는 등록할 수 있고 41자부터 막는다', async () => {
    const api = stubCompanyWorldCupApi();
    await renderLoaded();
    pick(...FIGMA_PICKS);
    typeTitle('제목');
    const description = within(createPanel()).getByRole('textbox', { name: '소개 (선택)' });

    fireEvent.change(description, { target: { value: '나'.repeat(41) } });

    expect(description).toHaveValue('나'.repeat(41));
    expect(description).toHaveAttribute('aria-invalid', 'true');
    expect(
      within(createPanel()).getByText('카드에 2줄까지 보여요. 1자를 줄여 주세요. (41 / 40자)'),
    ).toBeInTheDocument();
    fireEvent.click(submitButton());
    expect(api.createWorldCup).not.toHaveBeenCalled();

    fireEvent.change(description, { target: { value: '나'.repeat(40) } });
    fireEvent.click(submitButton());

    await waitFor(() => expect(api.createWorldCup).toHaveBeenCalledTimes(1));
  });

  it('ROC-297: 상단 설명은 "등록하면 소비자 ‘상품 월드컵’ 목록에 보여요."이고 없어진 기업 등록 탭을 말하지 않는다', async () => {
    stubCompanyWorldCupApi();
    await renderLoaded();

    expect(screen.getByText(/등록하면 소비자 ‘상품 월드컵’ 목록에 보여요\./)).toBeInTheDocument();
    expect(screen.queryByText(/기업 등록 탭/)).not.toBeInTheDocument();
  });

  it('등록하면 진행 중으로 목록 맨 위에 추가되고 폼은 비워지며 등록했다고 알린다', async () => {
    const api = stubCompanyWorldCupApi();
    await renderLoaded();
    pick(...FIGMA_PICKS);
    typeTitle('가온식품 면 요리 8강');
    fireEvent.change(within(createPanel()).getByRole('textbox', { name: '소개 (선택)' }), {
      target: { value: '신상 면 요리와 인기 라면이 맞붙어요.' },
    });

    fireEvent.click(submitButton());

    await waitFor(() =>
      expect(within(listPanel()).getByText('가온식품 면 요리 8강')).toBeInTheDocument(),
    );
    expect(api.createWorldCup).toHaveBeenCalledWith({
      title: '가온식품 면 요리 8강',
      description: '신상 면 요리와 인기 라면이 맞붙어요.',
      candidateIds: [
        ...FAKE_OWN_CANDIDATES.slice(0, 2),
        ...FAKE_EXISTING_CANDIDATES.slice(0, 6),
      ].map(({ id }) => id),
    });
    const items = within(listPanel()).getAllByRole('listitem');
    expect(items).toHaveLength(2);
    expect(within(items[0]).getByText('가온식품 면 요리 8강')).toBeInTheDocument();
    expect(within(items[0]).getByText('11.11 등록 · 8강 · 완료 0판')).toBeInTheDocument();
    expect(within(items[0]).getByText('진행 중')).toBeInTheDocument();
    expect(within(items[1]).getByText('가온식품 라면 8강')).toBeInTheDocument();
    expect(within(createPanel()).getByRole('textbox', { name: /^제목/ })).toHaveValue('');
    expect(chip(OWN[0])).toHaveAttribute('aria-pressed', 'false');
    expect(screen.getByText('‘가온식품 면 요리 8강’을 등록했어요.')).toBeInTheDocument();
  });

  it('등록에 실패하면 서버 문구를 폼 안에 보이고 고른 후보와 제목은 그대로 둔다', async () => {
    stubCompanyWorldCupApi(
      {},
      {
        createWorldCup: () =>
          Promise.reject(
            new ApiError({
              status: 400,
              code: 'INVALID_INPUT',
              message: '월드컵을 만들 수 없어요.',
            }),
          ),
      },
    );
    await renderLoaded();
    pick(...FIGMA_PICKS);
    typeTitle('제목');

    fireEvent.click(submitButton());

    expect(await within(createPanel()).findByRole('alert')).toHaveTextContent(
      '월드컵을 만들 수 없어요.',
    );
    expect(chip(OWN[0])).toHaveAttribute('aria-pressed', 'true');
    expect(within(createPanel()).getByRole('textbox', { name: /^제목/ })).toHaveValue('제목');
    expect(within(listPanel()).getAllByRole('listitem')).toHaveLength(1);
  });

  it('등록하는 중에는 버튼이 비활성이라 한 번 더 눌러도 한 번만 등록한다', async () => {
    let finish: () => void = () => undefined;
    const api = stubCompanyWorldCupApi(
      {},
      {
        createWorldCup: (input) =>
          new Promise((resolve) => {
            finish = () =>
              resolve({
                id: 'x',
                title: input.title,
                description: '',
                roundSize: 8,
                status: 'open',
                createdAt: '2026-11-11T03:00:00Z',
                closedAt: null,
                completedCount: 0,
              });
          }),
      },
    );
    await renderLoaded();
    pick(...FIGMA_PICKS);
    typeTitle('제목');

    fireEvent.click(submitButton());
    fireEvent.click(await within(createPanel()).findByRole('button', { name: '등록하는 중…' }));

    expect(api.createWorldCup).toHaveBeenCalledTimes(1);
    await act(async () => finish());
  });
});

describe('등록한 월드컵 내리기(ROC-285)', () => {
  it('내리기를 확인하면 목록에 "내림"으로 남고 내리기 버튼이 사라진다', async () => {
    const api = stubCompanyWorldCupApi();
    await renderLoaded();

    fireEvent.click(screen.getByRole('button', { name: '가온식품 라면 8강 내리기' }));
    const dialog = await screen.findByRole('dialog', {
      name: '‘가온식품 라면 8강’을 내릴까요?',
    });
    expect(api.closeWorldCup).not.toHaveBeenCalled();
    fireEvent.click(within(dialog).getByRole('button', { name: '내리기' }));

    await waitFor(() => expect(within(listPanel()).getByText('내림')).toBeInTheDocument());
    expect(api.closeWorldCup).toHaveBeenCalledWith('d4000000-0000-4000-8000-000000000001');
    expect(within(listPanel()).queryByText('진행 중')).not.toBeInTheDocument();
    expect(within(listPanel()).queryByRole('button', { name: /내리기/ })).not.toBeInTheDocument();
    // 내린 월드컵도 랭킹은 볼 수 있다.
    expect(
      within(listPanel()).getByRole('button', { name: '가온식품 라면 8강 랭킹 보기' }),
    ).toBeInTheDocument();
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('내리기를 확정해 창이 닫히면 포커스가 사라진 내리기 버튼 대신 목록 패널 제목으로 옮겨 간다(WCAG 2.4.3)', async () => {
    stubCompanyWorldCupApi();
    await renderLoaded();

    fireEvent.click(screen.getByRole('button', { name: '가온식품 라면 8강 내리기' }));
    const dialog = await screen.findByRole('dialog');
    fireEvent.click(within(dialog).getByRole('button', { name: '내리기' }));

    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    const heading = within(listPanel()).getByRole('heading', {
      level: 2,
      name: '우리 회사 월드컵',
    });
    expect(heading).toHaveAttribute('tabindex', '-1');
    expect(document.activeElement).toBe(heading);
  });

  it('취소 버튼으로 닫으면 포커스가 열었던 내리기 버튼으로 돌아간다', async () => {
    stubCompanyWorldCupApi();
    await renderLoaded();
    const openButton = screen.getByRole('button', { name: '가온식품 라면 8강 내리기' });
    openButton.focus();

    fireEvent.click(openButton);
    fireEvent.click(await screen.findByRole('button', { name: '취소' }));

    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    expect(document.activeElement).toBe(openButton);
  });

  it('Esc로 닫아도 포커스가 열었던 내리기 버튼으로 돌아간다', async () => {
    stubCompanyWorldCupApi();
    await renderLoaded();
    const openButton = screen.getByRole('button', { name: '가온식품 라면 8강 내리기' });
    openButton.focus();

    fireEvent.click(openButton);
    fireEvent.keyDown(await screen.findByRole('dialog'), { key: 'Escape' });

    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    expect(document.activeElement).toBe(openButton);
  });

  it('확인 창에서 취소하면 내리지 않는다', async () => {
    const api = stubCompanyWorldCupApi();
    await renderLoaded();

    fireEvent.click(screen.getByRole('button', { name: '가온식품 라면 8강 내리기' }));
    fireEvent.click(await screen.findByRole('button', { name: '취소' }));

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(api.closeWorldCup).not.toHaveBeenCalled();
    expect(within(listPanel()).getByText('진행 중')).toBeInTheDocument();
  });

  it('내리기에 실패하면 확인 창에 오류를 보이고 월드컵은 진행 중으로 남는다', async () => {
    stubCompanyWorldCupApi({}, { closeWorldCup: () => Promise.reject(SERVER_ERROR) });
    await renderLoaded();

    fireEvent.click(screen.getByRole('button', { name: '가온식품 라면 8강 내리기' }));
    const dialog = await screen.findByRole('dialog');
    fireEvent.click(within(dialog).getByRole('button', { name: '내리기' }));

    expect(await within(dialog).findByRole('alert')).toBeInTheDocument();
    expect(within(listPanel()).getByText('진행 중')).toBeInTheDocument();
  });
});

describe('상품 월드컵 만들기 화면의 상태(ROC-285)', () => {
  it('후보와 목록을 불러오는 동안 자리표시와 불러오는 중 안내를 보인다', () => {
    stubCompanyWorldCupApi(
      {},
      {
        getCandidates: () => new Promise(() => undefined),
        getMyWorldCups: () => new Promise(() => undefined),
      },
    );
    renderScreen();

    expect(screen.getByRole('heading', { level: 1, name: '상품 월드컵' })).toBeInTheDocument();
    expect(screen.getByText('후보 상품을 불러오는 중')).toBeInTheDocument();
    expect(screen.getByText('등록한 월드컵을 불러오는 중')).toBeInTheDocument();
    expect(screen.queryByRole('textbox')).not.toBeInTheDocument();
  });

  it('후보를 불러오지 못하면 오류와 다시 시도를 보이고, 다시 시도하면 폼이 나온다', async () => {
    let attempts = 0;
    const real = stubCompanyWorldCupApi();
    real.getCandidates.mockImplementation((signal) => {
      attempts += 1;
      if (attempts === 1) return Promise.reject(SERVER_ERROR);
      return Promise.resolve(
        FAKE_OWN_CANDIDATES.concat(FAKE_EXISTING_CANDIDATES).map((candidate) => ({ ...candidate })),
      ).then((candidates) => (signal?.aborted ? [] : candidates));
    });
    renderScreen();

    const alert = await within(createPanel()).findByRole('alert');
    expect(alert).toHaveTextContent('후보 상품을 불러오지 못했어요');
    // 목록은 후보와 따로 불러와 그대로 보인다.
    expect(await within(listPanel()).findByText('가온식품 라면 8강')).toBeInTheDocument();

    fireEvent.click(within(alert).getByRole('button', { name: '다시 시도' }));

    expect(await within(createPanel()).findByRole('button', { name: OWN[0] })).toBeInTheDocument();
  });

  it('등록한 월드컵을 불러오지 못하면 오류와 다시 시도를 보인다', async () => {
    stubCompanyWorldCupApi({}, { getMyWorldCups: () => Promise.reject(SERVER_ERROR) });
    renderScreen();

    const alert = await within(listPanel()).findByRole('alert');
    expect(alert).toHaveTextContent('등록한 월드컵을 불러오지 못했어요');
    expect(within(alert).getByRole('button', { name: '다시 시도' })).toBeInTheDocument();
    // 만들기 폼은 목록과 상관없이 쓸 수 있다.
    expect(await within(createPanel()).findByRole('button', { name: OWN[0] })).toBeInTheDocument();
  });

  it('등록한 월드컵이 없으면 안내를 보이고 만들기 폼은 그대로 쓸 수 있다', async () => {
    stubCompanyWorldCupApi({ initialSeeds: [] });
    await renderLoaded();

    expect(await within(listPanel()).findByText(/^등록한 월드컵이 없어요./)).toBeInTheDocument();
    expect(within(listPanel()).queryByRole('listitem')).not.toBeInTheDocument();
  });

  it('진열 중인 우리 회사 상품이 없으면 안내하고 기존 상품만으로는 등록할 수 없다', async () => {
    stubCompanyWorldCupApi({ ownCandidates: [] });
    renderScreen();
    await screen.findByRole('button', { name: EXISTING[0] });

    expect(
      within(createPanel()).getByText(/진열 중인 우리 회사 상품이 없어요/),
    ).toBeInTheDocument();
    pick(...EXISTING.slice(0, 8));
    typeTitle('제목');
    expect(submitButton()).toHaveAttribute('aria-disabled', 'true');
    expect(within(createPanel()).getByRole('status')).toHaveTextContent(
      '우리 회사 상품을 1개 이상 선택하세요.',
    );
  });

  it('화면은 실제 /api/v1을 부르지 않는다', async () => {
    stubCompanyWorldCupApi();
    await renderLoaded();

    expect(server?.calls ?? []).toHaveLength(0);
  });
});

describe('월드컵별 우승 랭킹 보기(ROC-297)', () => {
  const RANKING_BUTTON = '가온식품 라면 8강 랭킹 보기';

  it('랭킹 보기를 누르면 그 월드컵 행 아래에 후보 8개의 우승 랭킹이 우승 횟수 순으로 펼쳐진다', async () => {
    const api = stubCompanyWorldCupApi();
    await renderLoaded();
    expect(api.getRanking).not.toHaveBeenCalled();

    fireEvent.click(within(listPanel()).getByRole('button', { name: RANKING_BUTTON }));

    expect(await within(listPanel()).findByText('96판 중 우승 횟수 순이에요')).toBeInTheDocument();
    expect(api.getRanking).toHaveBeenCalledWith(
      'd4000000-0000-4000-8000-000000000001',
      expect.anything(),
    );
    const rows = within(listPanel()).getAllByRole('listitem').slice(1);
    expect(rows).toHaveLength(8);
    expect(within(rows[0]).getByText('불향 마라 비빔면')).toBeInTheDocument();
    expect(within(rows[0]).getByText('우승 24회')).toBeInTheDocument();
    expect(within(rows[0]).getByText('25%')).toBeInTheDocument();
    expect(within(rows[7]).getByText('매콤 우동 컵')).toBeInTheDocument();
    expect(within(rows[7]).getByText('우승 0회')).toBeInTheDocument();
    // 눌렀던 버튼은 접기로 바뀐다.
    expect(
      within(listPanel()).getByRole('button', { name: '가온식품 라면 8강 랭킹 접기' }),
    ).toHaveAttribute('aria-expanded', 'true');
  });

  it('랭킹 접기를 누르면 랭킹이 닫힌다', async () => {
    stubCompanyWorldCupApi();
    await renderLoaded();
    fireEvent.click(within(listPanel()).getByRole('button', { name: RANKING_BUTTON }));
    await within(listPanel()).findByText('96판 중 우승 횟수 순이에요');

    fireEvent.click(
      within(listPanel()).getByRole('button', { name: '가온식품 라면 8강 랭킹 접기' }),
    );

    expect(within(listPanel()).queryByText('우승 랭킹')).not.toBeInTheDocument();
    expect(within(listPanel()).getByRole('button', { name: RANKING_BUTTON })).toBeInTheDocument();
  });

  it('랭킹을 받는 동안 자리표시와 불러오는 중 안내를 보인다', async () => {
    stubCompanyWorldCupApi({}, { getRanking: () => new Promise(() => undefined) });
    await renderLoaded();

    fireEvent.click(within(listPanel()).getByRole('button', { name: RANKING_BUTTON }));

    expect(await within(listPanel()).findByText('우승 랭킹을 불러오는 중')).toBeInTheDocument();
    expect(
      within(listPanel()).getByRole('heading', { level: 3, name: '우승 랭킹' }),
    ).toBeInTheDocument();
  });

  it('랭킹 조회가 실패하면 오류와 다시 시도를 그 행 아래에 보이고, 다시 시도하면 랭킹이 나온다', async () => {
    const stubs = stubCompanyWorldCupApi();
    const realGetRanking = stubs.getRanking.getMockImplementation();
    let attempts = 0;
    stubs.getRanking.mockImplementation((worldCupId, signal) => {
      attempts += 1;
      return attempts === 1 || !realGetRanking
        ? Promise.reject(SERVER_ERROR)
        : realGetRanking(worldCupId, signal);
    });
    await renderLoaded();

    fireEvent.click(within(listPanel()).getByRole('button', { name: RANKING_BUTTON }));

    const alert = await within(listPanel()).findByRole('alert');
    expect(alert).toHaveTextContent('우승 랭킹을 불러오지 못했어요');
    // 목록과 내리기는 그대로다.
    expect(
      within(listPanel()).getByRole('button', { name: '가온식품 라면 8강 내리기' }),
    ).toBeInTheDocument();

    fireEvent.click(within(alert).getByRole('button', { name: '다시 시도' }));

    expect(await within(listPanel()).findByText('96판 중 우승 횟수 순이에요')).toBeInTheDocument();
  });

  it('내린 월드컵도 랭킹을 볼 수 있다', async () => {
    stubCompanyWorldCupApi();
    await renderLoaded();
    fireEvent.click(screen.getByRole('button', { name: '가온식품 라면 8강 내리기' }));
    const dialog = await screen.findByRole('dialog');
    fireEvent.click(within(dialog).getByRole('button', { name: '내리기' }));
    await waitFor(() => expect(within(listPanel()).getByText('내림')).toBeInTheDocument());

    fireEvent.click(within(listPanel()).getByRole('button', { name: RANKING_BUTTON }));

    expect(await within(listPanel()).findByText('96판 중 우승 횟수 순이에요')).toBeInTheDocument();
  });
});
