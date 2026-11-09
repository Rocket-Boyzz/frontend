import { QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createStaticAuthSource } from '../../auth/staticAuthSource';
import { errorBody } from '../../test/mockApi';
import { serveCompanyProductsApi } from '../../test/companyProductsApi';
import {
  createTestQueryClient,
  LOCATION_TEST_ID,
  renderWithRoute,
  renderWithRouteSource,
  TEST_AUTH_STATES,
} from '../../test/renderWithRoute';
import { COMPANY_PRODUCTS_QUERY_KEY } from '../dashboard/useCompanyProducts';
import { MOCK_COMPANY_PRODUCT_ROWS } from './companyProductMocks';
import { COMPANY_PRODUCT_ROWS_QUERY_KEY } from './companyProductQueries';
import { CompanyProductsContainer } from './CompanyProductsContainer';
import type { CompanyProductsSource } from './companyProductsSource';

const LISTED = MOCK_COMPANY_PRODUCT_ROWS[2];

function productTable() {
  return screen.getByRole('table', { name: '우리 회사 상품 목록' });
}

function countOf(label: string) {
  const cards = within(screen.getByRole('list', { name: '상태별 건수' }));
  return within(cards.getByText(label).closest('li')!).getAllByText(/^\d+$/)[0].textContent;
}

describe('ROC-48 기업 관리자 페이지의 상품·진열 요청 탭(API 연동)', () => {
  let server: ReturnType<typeof serveCompanyProductsApi> | undefined;

  afterEach(() => {
    server?.restore();
    server = undefined;
    vi.restoreAllMocks();
  });

  it('처음 탭에서 등록 건·자사 상품을 불러와 목록과 상태별 건수를 보인다', async () => {
    server = serveCompanyProductsApi();
    renderWithRoute('/biz/admin', TEST_AUTH_STATES.company);

    expect(await screen.findByRole('table', { name: '우리 회사 상품 목록' })).toBeInTheDocument();
    expect(countOf('승인 대기')).toBe('1');
    expect(countOf('진열 중')).toBe('2');
    expect(countOf('반려')).toBe('1');
    expect(countOf('요청 전')).toBe('1');
    const paths = server.calls.map((call) => call.url.split('?')[0]);
    expect(paths).toContain('/product-drafts');
    expect(paths).toContain('/company/products');
  });

  it('반려 사유는 등록 건 상세의 최신 심사에서 받아 반려 행에 보인다', async () => {
    server = serveCompanyProductsApi();
    renderWithRoute('/biz/admin', TEST_AUTH_STATES.company);
    const table = await screen.findByRole('table', { name: '우리 회사 상품 목록' });

    const row = within(within(table).getByText('저당 초코 그래놀라바').closest('tr')!);

    expect(row.getByText(/소개문에 실제 상표명이 포함돼 있어요\./)).toBeInTheDocument();
    // 반려·승인 대기 건(2건)만 상세를 불러온다.
    const detailCalls = server.calls.filter((call) => /^\/product-drafts\/[^/]+$/.test(call.url));
    expect(detailCalls).toHaveLength(2);
  });

  it('상태에서 허용된 행동만 행에 있다(요청 전 이어서 작성 · 대기 없음 · 반려 수정 · 진열 중 중단 · 중단됨 대시보드)', async () => {
    server = serveCompanyProductsApi();
    renderWithRoute('/biz/admin', TEST_AUTH_STATES.company);
    const table = within(await screen.findByRole('table', { name: '우리 회사 상품 목록' }));

    const rowOf = (name: string) => within(table.getByText(name).closest('tr')!);
    // 요청 전: 이어서 작성만
    expect(rowOf('흑임자 두유 라떼').queryAllByRole('button')).toHaveLength(0);
    expect(rowOf('흑임자 두유 라떼').getAllByRole('link')).toHaveLength(1);
    // 승인 대기: 상태 확인만(행동 없음)
    expect(rowOf('매콤 닭가슴살 컵밥').queryAllByRole('button')).toHaveLength(0);
    expect(rowOf('매콤 닭가슴살 컵밥').queryAllByRole('link')).toHaveLength(0);
    // 반려: 사유 확인·수정만
    expect(rowOf('저당 초코 그래놀라바').getAllByRole('link')).toHaveLength(1);
    expect(rowOf('저당 초코 그래놀라바').queryAllByRole('button')).toHaveLength(0);
    // 진열 중: 진열 중단 + 대시보드(수정 없음)
    expect(
      rowOf('버터풍미 오징어채').getByRole('button', { name: /진열 중단/ }),
    ).toBeInTheDocument();
    expect(
      rowOf('버터풍미 오징어채').queryByRole('link', { name: /수정/ }),
    ).not.toBeInTheDocument();
    // 진열 중단됨: 대시보드만(다시 진열하는 버튼 없음)
    expect(rowOf('바삭 김부각').queryAllByRole('button')).toHaveLength(0);
    expect(rowOf('바삭 김부각').getByRole('link', { name: /대시보드/ })).toBeInTheDocument();
  });

  it('반려 상품의 "사유 확인 · 수정"을 누르면 등록 건 id 주소의 재요청 화면(SCR-022)으로 이동한다', async () => {
    server = serveCompanyProductsApi();
    renderWithRoute('/biz/admin', TEST_AUTH_STATES.company);
    const table = await screen.findByRole('table', { name: '우리 회사 상품 목록' });

    fireEvent.click(
      within(table).getByRole('link', { name: '저당 초코 그래놀라바 사유 확인 · 수정' }),
    );

    expect(screen.getByTestId(LOCATION_TEST_ID)).toHaveTextContent(
      '/biz/products/a1000000-0000-4000-8000-000000000002/edit',
    );
    expect(
      await screen.findByRole('heading', { level: 1, name: '반려된 상품 수정 · 재요청' }),
    ).toBeInTheDocument();
    expect(await screen.findByRole('form', { name: '상품 정보 입력' })).toBeInTheDocument();
  });

  it('진열 중단을 확인하면 PATCH로 내리고, 그 상품이 진열 중단으로 바뀌고 건수·버튼이 맞춰진다', async () => {
    server = serveCompanyProductsApi();
    const queryClient = createTestQueryClient();
    queryClient.setQueryData(COMPANY_PRODUCTS_QUERY_KEY, []);
    renderWithRouteSource('/biz/admin', createStaticAuthSource(TEST_AUTH_STATES.company), {
      queryClient,
    });
    await screen.findByRole('table', { name: '우리 회사 상품 목록' });
    const opener = within(productTable()).getByRole('button', {
      name: `${LISTED.name} 진열 중단`,
    });
    opener.focus();
    fireEvent.click(opener);

    fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: '진열 중단' }));

    await waitFor(() => expect(countOf('진열 중')).toBe('1'));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    const patch = server.calls.find((call) => call.method === 'PATCH');
    expect(patch).toMatchObject({
      url: `/company/products/${LISTED.productId}`,
      body: { status: 'hidden' },
    });
    const row = within(within(productTable()).getByText(LISTED.name).closest('tr')!);
    expect(row.getByText('진열 중단')).toBeInTheDocument();
    // 내린 상품은 다시 진열하는 버튼이 없고 대시보드만 있다.
    expect(row.queryByRole('button')).not.toBeInTheDocument();
    expect(row.getByRole('link', { name: `${LISTED.name} 대시보드` })).toBeInTheDocument();
    // 누른 버튼이 사라졌으니 포커스는 목록 제목으로 간다.
    expect(screen.getByRole('heading', { name: '우리 회사 상품 · 진열 요청 현황' })).toHaveFocus();
    // 대시보드의 상품 목록도 다시 받도록 표시한다.
    expect(queryClient.getQueryState(COMPANY_PRODUCTS_QUERY_KEY)?.isInvalidated).toBe(true);
    expect(queryClient.getQueryState(COMPANY_PRODUCT_ROWS_QUERY_KEY)?.isInvalidated).toBe(false);
  });

  it('서버가 진열 중단을 거부하면 모달이 열린 채 서버 사유를 보이고 목록은 그대로다', async () => {
    server = serveCompanyProductsApi({
      override: (call) =>
        call.method === 'PATCH'
          ? {
              status: 403,
              data: errorBody('FORBIDDEN_COMPANY', '다른 기업의 상품은 내릴 수 없습니다.'),
            }
          : undefined,
    });
    renderWithRoute('/biz/admin', TEST_AUTH_STATES.company);
    await screen.findByRole('table', { name: '우리 회사 상품 목록' });
    fireEvent.click(
      within(productTable()).getByRole('button', { name: `${LISTED.name} 진열 중단` }),
    );

    fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: '진열 중단' }));

    expect(await screen.findByRole('alert')).toHaveTextContent(
      '다른 기업의 상품은 내릴 수 없습니다.',
    );
    expect(screen.getByRole('dialog')).toBeInTheDocument();
    expect(countOf('진열 중')).toBe('2');
    // 실패했으니 목록을 다시 받지 않는다(등록 건 목록은 처음 한 번만).
    expect(server.calls.filter((call) => call.url === '/product-drafts?size=100')).toHaveLength(1);
  });

  it('정지 기업(403 ACCOUNT_SUSPENDED)이면 오류 안내만 보이고 다시 시도 버튼은 없다', async () => {
    server = serveCompanyProductsApi({
      override: (call) =>
        call.url.startsWith('/company/products')
          ? { status: 403, data: errorBody('ACCOUNT_SUSPENDED', '정지된 계정입니다.') }
          : undefined,
    });
    renderWithRoute('/biz/admin', TEST_AUTH_STATES.company);

    expect(await screen.findByRole('alert')).toHaveTextContent('정지된 계정입니다.');
    expect(screen.queryByRole('button', { name: '다시 시도' })).not.toBeInTheDocument();
  });
});

describe('ROC-48 상품·진열 요청 탭의 조회 상태', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  function renderWithSource(source: CompanyProductsSource) {
    const queryClient = createTestQueryClient();
    return render(
      <QueryClientProvider client={queryClient}>
        <MemoryRouter>
          <CompanyProductsContainer source={source} />
        </MemoryRouter>
      </QueryClientProvider>,
    );
  }

  it('불러오는 동안 자리표시를 보이고, 끝나면 목록으로 바뀐다', async () => {
    let finish: (rows: typeof MOCK_COMPANY_PRODUCT_ROWS) => void = () => {};
    renderWithSource({
      load: () =>
        new Promise((resolve) => {
          finish = resolve;
        }),
      hide: () => Promise.resolve({ status: 'hidden' }),
    });

    expect(screen.getByRole('status')).toHaveTextContent('상품 목록을 불러오는 중');

    finish(MOCK_COMPANY_PRODUCT_ROWS);
    expect(await screen.findByRole('table', { name: '우리 회사 상품 목록' })).toBeInTheDocument();
  });

  it('조회가 실패하면 오류 안내를 보이고, 다시 시도하면 목록이 나온다', async () => {
    let attempt = 0;
    renderWithSource({
      load: () =>
        ++attempt === 1
          ? Promise.reject(new Error('network'))
          : Promise.resolve([...MOCK_COMPANY_PRODUCT_ROWS]),
      hide: () => Promise.resolve({ status: 'hidden' }),
    });

    expect(await screen.findByRole('alert')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: '다시 시도' }));

    expect(await screen.findByRole('table', { name: '우리 회사 상품 목록' })).toBeInTheDocument();
  });

  it('등록한 상품이 없으면 빈 상태를 보인다', async () => {
    renderWithSource({
      load: () => Promise.resolve([]),
      hide: () => Promise.resolve({ status: 'hidden' }),
    });

    expect(await screen.findByText('아직 등록한 상품이 없어요')).toBeInTheDocument();
  });

  it('진열 중단 뒤 목록을 다시 받는 데 실패해도 받아 둔 목록을 지우지 않고 작은 안내만 보인다', async () => {
    let attempt = 0;
    renderWithSource({
      load: () =>
        ++attempt === 1
          ? Promise.resolve([...MOCK_COMPANY_PRODUCT_ROWS])
          : Promise.reject(new Error('network')),
      hide: () => Promise.resolve({ status: 'hidden' }),
    });
    const table = await screen.findByRole('table', { name: '우리 회사 상품 목록' });
    fireEvent.click(within(table).getByRole('button', { name: `${LISTED.name} 진열 중단` }));

    fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: '진열 중단' }));

    expect(await screen.findByText(/목록을 새로 불러오지 못했어요/)).toBeInTheDocument();
    // 전체 오류 화면으로 바뀌지 않고 목록·건수가 그대로다.
    expect(screen.getByRole('table', { name: '우리 회사 상품 목록' })).toBeInTheDocument();
    expect(screen.getByRole('list', { name: '상태별 건수' })).toBeInTheDocument();
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  it('내리기가 거부되면 모달이 열린 채 서버 안내를 보이고 목록은 그대로다', async () => {
    const load = vi.fn(() => Promise.resolve([...MOCK_COMPANY_PRODUCT_ROWS]));
    renderWithSource({
      load,
      hide: () =>
        Promise.resolve({ status: 'failed', error: { message: '이 상품은 내릴 수 없어요.' } }),
    });
    const table = await screen.findByRole('table', { name: '우리 회사 상품 목록' });
    fireEvent.click(within(table).getByRole('button', { name: `${LISTED.name} 진열 중단` }));

    fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: '진열 중단' }));

    expect(await screen.findByRole('alert')).toHaveTextContent('이 상품은 내릴 수 없어요.');
    expect(screen.getByRole('dialog')).toBeInTheDocument();
    // 실패했으니 목록을 다시 받지 않는다.
    expect(load).toHaveBeenCalledTimes(1);
  });
});
