import { act, fireEvent, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { errorBody, mockApi } from '../../test/mockApi';
import { LOCATION_TEST_ID, renderWithRoute, TEST_AUTH_STATES } from '../../test/renderWithRoute';
import { WORLD_CUP_COMING_SOON_MESSAGE } from './homeMessages';
import { HOME_SECTION_DEFINITIONS } from './homeSections';

type FetchHomeSectionProducts = typeof import('./homeProducts').fetchHomeSectionProducts;

const source = vi.hoisted(() => ({ fetch: vi.fn() }));

vi.mock('./homeProducts', async (importOriginal) => {
  const actual = await importOriginal<typeof import('./homeProducts')>();
  return { ...actual, fetchHomeSectionProducts: source.fetch };
});

let actualFetch: FetchHomeSectionProducts;
let server: ReturnType<typeof mockApi> | undefined;

beforeEach(async () => {
  const actual = await vi.importActual<typeof import('./homeProducts')>('./homeProducts');
  actualFetch = actual.fetchHomeSectionProducts;
  source.fetch.mockReset();
  source.fetch.mockImplementation(actualFetch);
  // 홈은 이벤트·API를 부르지 않는다(ROC-76·192 전). 요청이 생기면 아래 calls 확인에서 드러난다.
  server = mockApi(() => ({ status: 500, data: errorBody('UNEXPECTED', '부르면 안 되는 요청') }));
});

afterEach(() => {
  server?.restore();
  server = undefined;
  vi.useRealTimers();
});

function renderHome() {
  return renderWithRoute('/home', TEST_AUTH_STATES.consumerComplete);
}

const FIRST_TITLE = HOME_SECTION_DEFINITIONS[0].title;

describe('ConsumerHomeContainer(SCR-005) (ROC-191)', () => {
  it('ROC-191: 불러오는 동안 자리표시를 보인 뒤 분류별 섹션과 배너를 그린다', async () => {
    renderHome();

    expect(screen.getByText('홈 상품을 불러오는 중')).toBeInTheDocument();
    for (const { title } of HOME_SECTION_DEFINITIONS) {
      const section = await screen.findByRole('region', { name: title });
      expect(within(section).getAllByRole('listitem')).toHaveLength(4);
    }
    expect(screen.getAllByText('01 / 05').length).toBeGreaterThan(0);
    expect(server?.calls).toEqual([]);
  });

  it('ROC-191: 상품 카드를 누르면 상품 상세로 이동한다', async () => {
    renderHome();

    const section = await screen.findByRole('region', { name: FIRST_TITLE });
    const card = within(section).getAllByRole('link', { name: /원/ })[0];
    expect(card).toHaveAttribute(
      'href',
      expect.stringMatching(/^\/shop\/products\/[0-9a-f-]{36}$/),
    );
    fireEvent.click(card);

    expect(screen.getByTestId(LOCATION_TEST_ID)).toHaveTextContent(/^\/shop\/products\//);
  });

  it('ROC-191: 전체보기를 누르면 그 섹션의 분류로 장보기에 간다', async () => {
    renderHome();

    const { title, categoryId } = HOME_SECTION_DEFINITIONS[1];
    const link = await screen.findByRole('link', { name: `${title} 전체보기` });
    expect(link).toHaveAttribute('href', `/shop?categoryId=${categoryId}`);
    fireEvent.click(link);

    expect(screen.getByTestId(LOCATION_TEST_ID).textContent).toBe('/shop');
  });

  it('ROC-191: 배너의 둘러보기를 누르면 그 분류의 장보기로 간다', async () => {
    renderHome();

    await screen.findByRole('region', { name: FIRST_TITLE });
    const link = screen.getByRole('link', { name: '간편조리식품 둘러보기' });
    expect(link).toHaveAttribute('href', '/shop?categoryId=4');
    fireEvent.click(link);

    expect(screen.getByTestId(LOCATION_TEST_ID).textContent).toBe('/shop');
  });

  it('ROC-191: 월드컵 참여하기를 누르면 준비 중 안내만 띄우고 이동하지 않는다', async () => {
    renderHome();

    await screen.findByRole('region', { name: FIRST_TITLE });
    expect(screen.queryByText(WORLD_CUP_COMING_SOON_MESSAGE)).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: '참여하기' }));

    expect(screen.getByText(WORLD_CUP_COMING_SOON_MESSAGE)).toBeInTheDocument();
    expect(screen.getByTestId(LOCATION_TEST_ID).textContent).toBe('/home');
    expect(server?.calls).toEqual([]);
  });

  it('ROC-191: 월드컵 안내는 잠시 뒤 사라진다', async () => {
    renderHome();
    await screen.findByRole('region', { name: FIRST_TITLE });
    vi.useFakeTimers();

    fireEvent.click(screen.getByRole('button', { name: '참여하기' }));
    expect(screen.getByText(WORLD_CUP_COMING_SOON_MESSAGE)).toBeInTheDocument();
    act(() => {
      vi.advanceTimersByTime(5000);
    });

    expect(screen.queryByText(WORLD_CUP_COMING_SOON_MESSAGE)).not.toBeInTheDocument();
  });

  it('ROC-191: 진열된 상품이 없으면 빈 결과 안내를 보인다', async () => {
    source.fetch.mockResolvedValue([]);
    renderHome();

    expect(
      await screen.findByRole('heading', { name: '아직 진열된 상품이 없어요' }),
    ).toBeInTheDocument();
    expect(screen.queryByRole('region', { name: FIRST_TITLE })).not.toBeInTheDocument();
  });

  it('ROC-191: 조회가 실패하면 오류 안내를 보이고, 다시 시도하면 상품을 그린다', async () => {
    source.fetch.mockRejectedValue(new Error('network'));
    renderHome();

    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent('서버와 연결하지 못했어요.');

    source.fetch.mockImplementation(actualFetch);
    fireEvent.click(within(alert).getByRole('button'));

    await waitFor(() =>
      expect(screen.getByRole('region', { name: FIRST_TITLE })).toBeInTheDocument(),
    );
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  it('ROC-191: 한 섹션만 실패하면 받은 섹션은 그대로 보여 준다', async () => {
    source.fetch.mockImplementation((categoryId: number, size?: number) =>
      categoryId === HOME_SECTION_DEFINITIONS[1].categoryId
        ? Promise.reject(new Error('network'))
        : actualFetch(categoryId, size),
    );
    renderHome();

    expect(await screen.findByRole('region', { name: FIRST_TITLE })).toBeInTheDocument();
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });
});
