import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, renderHook, screen, waitFor, within } from '@testing-library/react';
import type { ReactNode } from 'react';
import { MemoryRouter } from 'react-router';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { errorBody, type MockApiReply } from '../../test/mockApi';
import {
  metricsWireBody,
  parseMetricsCall,
  parseProductListCall,
  productListWireBody,
  serveDashboardMetrics,
} from '../../test/dashboardMetricsApi';
import { renderDashboard } from '../../test/renderDashboard';
import { createTestQueryClient } from '../../test/renderWithRoute';
import { DemandDashboardContainer } from './DemandDashboardContainer';
import { InsightsContainer } from '../insights/InsightsContainer';
import { MOCK_COMPANY_PRODUCTS } from './dashboardMocks';
import type { CompanyProduct } from './dashboardTypes';
import { useProductMetrics } from './useProductMetrics';

/*
 * ROC-54 상품 목록·기간 선택지 연동. 상품 목록(GET /company/products)과 지표는 가짜 서버가 서버 응답 모양으로 돌려준다.
 * 가짜 서버가 서버 시계를 MOCK_TODAY(2026-10-25)로 고정한다.
 */

const [FIRST, SECOND, HIDDEN] = MOCK_COMPANY_PRODUCTS;
const ALL = { from: '2026-10-05', to: '2026-10-25' };

let server: ReturnType<typeof serveDashboardMetrics> | undefined;

afterEach(() => {
  server?.restore();
  server = undefined;
});

function serveProducts(
  reply: (page: ReturnType<typeof parseProductListCall>) => MockApiReply | undefined,
) {
  server = serveDashboardMetrics(undefined, { products: (request) => reply(request) });
}

function listCalls() {
  return (server?.calls ?? []).flatMap((call) => {
    const request = parseProductListCall(call);
    return request ? [request] : [];
  });
}

function metricsCalls() {
  return (server?.calls ?? []).flatMap((call) => {
    const request = parseMetricsCall(call);
    return request ? [request] : [];
  });
}

function productOptions() {
  return within(screen.getByLabelText('상품'))
    .getAllByRole('option')
    .map((option) => option.textContent);
}

describe('ROC-54 대시보드 상품 목록 연동', () => {
  it('ROC-54: 상품 목록을 받는 동안 대시보드 자리표시를 보이고, 받으면 첫 상품(최근 진열)의 지표를 조회한다', async () => {
    serveProducts(() => ({ status: 200, data: productListWireBody(), delayMs: 30 }));
    renderDashboard();

    expect(screen.getByText('대시보드를 불러오는 중')).toBeInTheDocument();
    expect(metricsCalls()).toHaveLength(0);

    await screen.findByRole('group', { name: '가상 구매 전환율' });
    expect(screen.getByRole('heading', { name: FIRST.name })).toBeInTheDocument();
    expect(listCalls()).toEqual([{ cursor: null, size: '100' }]);
    expect(metricsCalls()).toEqual([{ productId: FIRST.id, ...ALL, unit: 'week' }]);
  });

  it('ROC-54: 선택 칸에 진열 중·내린 상품이 모두 있다', async () => {
    server = serveDashboardMetrics();
    renderDashboard();
    await screen.findByRole('group', { name: '가상 구매 전환율' });

    expect(productOptions()).toEqual(MOCK_COMPANY_PRODUCTS.map((product) => product.name));
    expect(productOptions()).toContain(HIDDEN.name);
  });

  it('ROC-54: 요약 줄에 썸네일·상품명·분류 경로·테스트 가격·진열 상태를 서버 값으로 채운다', async () => {
    const withImage: CompanyProduct = {
      ...FIRST,
      mainImageUrl: 'https://cdn.example.com/product-images/maratang.webp',
    };
    serveProducts(() => ({
      status: 200,
      data: { items: [withImage, SECOND], nextCursor: null },
    }));
    renderDashboard();
    await screen.findByRole('group', { name: '가상 구매 전환율' });

    expect(screen.getByRole('heading', { name: withImage.name })).toBeInTheDocument();
    expect(
      screen.getAllByText('가공식품 > 라면/면류 > 비빔면 · 테스트 가격 4,900원 · 진열 중').length,
    ).toBeGreaterThan(0);
    const thumbnail = document.querySelector('.aspect-square img');
    expect(thumbnail).toHaveAttribute(
      'src',
      'https://cdn.example.com/product-images/maratang.webp',
    );
  });

  it('ROC-54: 대표 이미지·분류 경로가 없는 상품은 이미지 바탕만 두고 분류 없이 가격·상태만 보인다', async () => {
    serveProducts(() => ({
      status: 200,
      data: { items: [{ ...FIRST, mainImageUrl: null, categoryPath: null }], nextCursor: null },
    }));
    renderDashboard();
    await screen.findByRole('group', { name: '가상 구매 전환율' });

    expect(document.querySelector('.aspect-square img')).toBeNull();
    expect(screen.getAllByText('테스트 가격 4,900원 · 진열 중').length).toBeGreaterThan(0);
  });

  it('ROC-54·FR-048: 내린 상품도 선택해 지표를 보고, 기간은 내린 날까지이며 진열 중단으로 표시한다', async () => {
    server = serveDashboardMetrics();
    renderDashboard();
    await screen.findByRole('group', { name: '가상 구매 전환율' });

    fireEvent.change(screen.getByLabelText('상품'), { target: { value: HIDDEN.id } });

    await screen.findByRole('heading', { name: HIDDEN.name });
    await screen.findByRole('group', { name: '가상 구매 전환율' });
    expect(screen.getAllByText(/테스트 가격 2,500원 · 진열 중단/).length).toBeGreaterThan(0);
    // 내린 날(Asia/Seoul 2026-10-20)까지가 운영 기간이다. 오늘(10-25)까지가 아니다.
    expect(metricsCalls().at(-1)).toEqual({
      productId: HIDDEN.id,
      from: '2026-10-05',
      to: '2026-10-20',
      unit: 'week',
    });
    const periods = within(screen.getByLabelText('기간'))
      .getAllByRole('option')
      .map((option) => option.textContent);
    expect(periods).toEqual([
      '2026-10-05 ~ 2026-10-20',
      '2026-10-07 ~ 2026-10-20',
      '2026-10-14 ~ 2026-10-20',
    ]);
  });

  it('ROC-54: 상품을 바꾸면 그 상품의 운영 기간 전체(기본값)로 돌아간다', async () => {
    server = serveDashboardMetrics();
    renderDashboard();
    await screen.findByRole('group', { name: '가상 구매 전환율' });
    fireEvent.change(screen.getByLabelText('기간'), { target: { value: 'last-week' } });
    await waitFor(() => expect(metricsCalls().at(-1)?.from).toBe('2026-10-19'));

    fireEvent.change(screen.getByLabelText('상품'), { target: { value: SECOND.id } });

    await waitFor(() => expect(metricsCalls().at(-1)?.productId).toBe(SECOND.id));
    // 10/12 진열 상품의 운영 기간 전체
    expect(metricsCalls().at(-1)).toMatchObject({ from: '2026-10-12', to: '2026-10-25' });
    expect(screen.getByLabelText('기간')).toHaveValue('all');
  });

  it('ROC-54: 상품이 없으면 "아직 진열된 상품이 없어요"를 보이고 지표는 조회하지 않는다', async () => {
    serveProducts(() => ({ status: 200, data: { items: [], nextCursor: null } }));
    renderDashboard();

    expect(await screen.findByText('아직 진열된 상품이 없어요')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: '상품 생성 도우미로 가기' })).toBeInTheDocument();
    // ROC-276: 대시보드 빈 상태는 Business 프레임(122:2427)대로 border/default(line) 테두리다.
    const emptyBox = screen.getByRole('region', { name: '아직 진열된 상품이 없어요' });
    expect(emptyBox).toHaveClass('border-line');
    expect(emptyBox).not.toHaveClass('border-line3');
    expect(metricsCalls()).toHaveLength(0);
    expect(
      screen.queryByText('대시보드를 불러오지 못했어요', { exact: false }),
    ).not.toBeInTheDocument();
  });

  it('ROC-54: 목록을 불러오지 못하면 "상품 없음" 대신 오류와 다시 시도를 보이고, 다시 시도하면 목록을 다시 받는다', async () => {
    let fails = true;
    serveProducts(() =>
      fails
        ? { status: 500, data: errorBody('INTERNAL_ERROR', 'NullPointerException') }
        : undefined,
    );
    renderDashboard();

    expect(
      await screen.findByText('서버와 연결하지 못했어요. 잠시 후 다시 시도해 주세요.'),
    ).toBeInTheDocument();
    expect(screen.queryByText(/NullPointerException/)).not.toBeInTheDocument();
    expect(screen.queryByText('아직 진열된 상품이 없어요')).not.toBeInTheDocument();
    expect(metricsCalls()).toHaveLength(0);

    fails = false;
    fireEvent.click(screen.getByRole('button', { name: '다시 시도' }));

    await screen.findByRole('group', { name: '가상 구매 전환율' });
    expect(listCalls()).toHaveLength(2);
    expect(screen.queryByText(/서버와 연결하지 못했어요/)).not.toBeInTheDocument();
  });

  it.each<[string, MockApiReply]>([
    ['연결 실패', 'network-error'],
    [
      '형식이 다른 성공 응답',
      { status: 200, data: { items: [{ id: FIRST.id }], nextCursor: null } },
    ],
  ])(
    'ROC-54: 목록 조회 %s는 잠시 후 다시 시도 안내와 다시 시도 버튼을 보인다',
    async (_, reply) => {
      serveProducts(() => reply);
      renderDashboard();

      expect(
        await screen.findByText('서버와 연결하지 못했어요. 잠시 후 다시 시도해 주세요.'),
      ).toBeInTheDocument();
      expect(screen.getByRole('button', { name: '다시 시도' })).toBeInTheDocument();
    },
  );

  it('ROC-54: 정지 기업(403 ACCOUNT_SUSPENDED)은 서버 문구를 보이고 다시 시도 버튼을 두지 않는다', async () => {
    serveProducts(() => ({
      status: 403,
      data: errorBody('ACCOUNT_SUSPENDED', '이용이 정지된 기업 계정이에요.'),
    }));
    renderDashboard();

    expect(await screen.findByText('이용이 정지된 기업 계정이에요.')).toBeInTheDocument();
    expect(screen.getByText(/req_test/)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: '다시 시도' })).not.toBeInTheDocument();
    expect(metricsCalls()).toHaveLength(0);
  });

  it('ROC-54: 상품이 100개를 넘어 여러 쪽이면 nextCursor를 이어 받아 선택 칸에 모두 담는다', async () => {
    const total = 230;
    const all: CompanyProduct[] = Array.from({ length: total }, (_, index) => ({
      ...FIRST,
      id: `2b6f0e10-0000-4000-8000-${String(index).padStart(12, '0')}`,
      name: `상품 ${index}`,
    }));
    server = serveDashboardMetrics(
      // 생성한 상품 id는 가짜 서버에 없어 첫 상품의 지표를 대신 돌려준다. 이 시나리오는 목록만 본다.
      () => ({ status: 200, data: metricsWireBody(FIRST.id, ALL.from, ALL.to, 'week') }),
      {
        products: (request) => {
          const start = Number(request?.cursor?.slice(1) ?? 0);
          const size = Number(request?.size);
          const next = start + size < total ? `c${start + size}` : null;
          return { status: 200, data: { items: all.slice(start, start + size), nextCursor: next } };
        },
      },
    );
    renderDashboard();
    await screen.findByRole('group', { name: '가상 구매 전환율' });

    expect(listCalls()).toEqual([
      { cursor: null, size: '100' },
      { cursor: 'c100', size: '100' },
      { cursor: 'c200', size: '100' },
    ]);
    expect(productOptions()).toHaveLength(total);
    // 선택은 첫 쪽 첫 상품이고 서버 순서(최근 진열 먼저)를 그대로 지킨다
    expect(productOptions()[0]).toBe('상품 0');
    expect(productOptions()[total - 1]).toBe('상품 229');
  });
});

describe('ROC-54 기간 선택지는 오늘(Asia/Seoul)과 진열일·내린 날 기준이다', () => {
  /** 어떤 기간이든 지표 본문을 돌려주는 서버. 기간 선택지만 본다. */
  function serveAnyPeriod() {
    server = serveDashboardMetrics(() => ({
      status: 200,
      data: metricsWireBody(FIRST.id, ALL.from, ALL.to, 'week'),
    }));
  }

  function periodTexts() {
    return within(screen.getByLabelText('기간'))
      .getAllByRole('option')
      .map((option) => option.textContent);
  }

  it('ROC-54: 진열 중 상품의 기간 끝은 오늘이다. 자정(Asia/Seoul)을 넘으면 다음 날이 된다', async () => {
    serveAnyPeriod();
    // 2026-10-25 23:59:59 Asia/Seoul
    vi.setSystemTime(new Date('2026-10-25T14:59:59Z'));
    const first = renderDashboard();
    await screen.findByRole('group', { name: '가상 구매 전환율' });
    expect(periodTexts()[0]).toBe('2026-10-05 ~ 2026-10-25');
    first.unmount();

    // 2026-10-26 00:00:00 Asia/Seoul
    vi.setSystemTime(new Date('2026-10-25T15:00:00Z'));
    renderDashboard();
    await screen.findByRole('group', { name: '가상 구매 전환율' });
    expect(periodTexts()).toEqual([
      '2026-10-05 ~ 2026-10-26',
      '2026-10-13 ~ 2026-10-26',
      '2026-10-20 ~ 2026-10-26',
    ]);
  });

  it('ROC-54: 진열일은 listedAt의 Asia/Seoul 날짜다(UTC 전날 15:00은 다음 날 0시)', async () => {
    server = serveDashboardMetrics(
      () => ({ status: 200, data: metricsWireBody(FIRST.id, ALL.from, ALL.to, 'week') }),
      {
        products: () => ({
          status: 200,
          data: { items: [{ ...FIRST, listedAt: '2026-10-24T14:59:59Z' }], nextCursor: null },
        }),
      },
    );
    renderDashboard();
    await screen.findByRole('group', { name: '가상 구매 전환율' });

    // 10-24 14:59:59Z는 Asia/Seoul 10-24 23:59:59, 시작일은 10-24다
    expect(periodTexts()).toEqual(['2026-10-24 ~ 2026-10-25']);
  });

  it('ROC-54: 오늘 진열한 상품은 하루짜리 전체 기간만 있다', async () => {
    server = serveDashboardMetrics(
      () => ({ status: 200, data: metricsWireBody(FIRST.id, ALL.from, ALL.to, 'week') }),
      {
        products: () => ({
          status: 200,
          data: { items: [{ ...FIRST, listedAt: '2026-10-24T16:00:00Z' }], nextCursor: null },
        }),
      },
    );
    renderDashboard();
    await screen.findByRole('group', { name: '가상 구매 전환율' });

    expect(periodTexts()).toEqual(['2026-10-25 ~ 2026-10-25']);
    expect(metricsCalls().at(-1)).toMatchObject({ from: '2026-10-25', to: '2026-10-25' });
  });

  it('ROC-54: 오늘 내린 상품의 기간 끝은 오늘이고, 며칠 뒤에도 내린 날에서 멈춘다', async () => {
    const hiddenToday = { ...HIDDEN, hiddenAt: '2026-10-25T01:00:00Z' };
    server = serveDashboardMetrics(
      () => ({ status: 200, data: metricsWireBody(FIRST.id, ALL.from, ALL.to, 'week') }),
      { products: () => ({ status: 200, data: { items: [hiddenToday], nextCursor: null } }) },
    );
    vi.setSystemTime(new Date('2026-10-29T03:00:00Z'));
    renderDashboard();
    await screen.findByRole('group', { name: '가상 구매 전환율' });

    expect(periodTexts()[0]).toBe('2026-10-05 ~ 2026-10-25');
  });
});

describe('ROC-54 받아 둔 목록은 다시 받기에 실패해도 남는다', () => {
  function wrapper(client: QueryClient) {
    return function Wrapper({ children }: { children: ReactNode }) {
      // 상품·기간 선택을 주소에 두므로(ROC-64) 라우터가 필요하다.
      return (
        <QueryClientProvider client={client}>
          <MemoryRouter>{children}</MemoryRouter>
        </QueryClientProvider>
      );
    };
  }

  it('ROC-54: 목록을 한 번 받은 뒤 다시 받기가 실패해도 목록·선택은 그대로이고 오류로 바꾸지 않는다', async () => {
    let fails = false;
    server = serveDashboardMetrics(undefined, {
      products: () =>
        fails ? { status: 500, data: errorBody('INTERNAL_ERROR', '서버 오류') } : undefined,
    });
    const client = createTestQueryClient();
    const { result } = renderHook(() => useProductMetrics('week'), { wrapper: wrapper(client) });
    await waitFor(() => expect(result.current.metrics).toBeDefined());
    expect(result.current.products).toHaveLength(MOCK_COMPANY_PRODUCTS.length);

    fails = true;
    await client.refetchQueries({ queryKey: ['company', 'products', 'list'] });

    await waitFor(() => expect(listCalls()).toHaveLength(2));
    expect(result.current.products).toHaveLength(MOCK_COMPANY_PRODUCTS.length);
    expect(result.current.error).toBeUndefined();
    expect(result.current.metrics).toBeDefined();
  });
});

describe('ROC-54 AI 인사이트 탭도 같은 상품 목록 조회를 쓴다', () => {
  function renderInsights(client = createTestQueryClient()) {
    return render(
      <QueryClientProvider client={client}>
        <MemoryRouter>
          <InsightsContainer />
        </MemoryRouter>
      </QueryClientProvider>,
    );
  }

  it('ROC-54: 상품 목록·내린 상품·기간 선택지를 같은 규칙으로 채우고 지표는 주별로 조회한다', async () => {
    server = serveDashboardMetrics();
    renderInsights();

    expect(screen.getByText('AI 인사이트를 불러오는 중')).toBeInTheDocument();
    await screen.findByRole('region', { name: 'AI 인사이트 리포트' });

    expect(productOptions()).toEqual(MOCK_COMPANY_PRODUCTS.map((product) => product.name));
    expect(listCalls()).toEqual([{ cursor: null, size: '100' }]);
    expect(metricsCalls()).toEqual([{ productId: FIRST.id, ...ALL, unit: 'week' }]);

    fireEvent.change(screen.getByLabelText('상품'), { target: { value: HIDDEN.id } });
    await waitFor(() =>
      expect(metricsCalls().at(-1)).toEqual({
        productId: HIDDEN.id,
        from: '2026-10-05',
        to: '2026-10-20',
        unit: 'week',
      }),
    );
  });

  it('ROC-54: 목록이 비면 "아직 진열된 상품이 없어요", 실패하면 오류를 보인다', async () => {
    serveProducts(() => ({ status: 200, data: { items: [], nextCursor: null } }));
    const empty = renderInsights();
    expect(await screen.findByText('아직 진열된 상품이 없어요')).toBeInTheDocument();
    empty.unmount();
    server?.restore();

    serveProducts(() => ({ status: 500, data: errorBody('INTERNAL_ERROR', 'x') }));
    renderInsights();
    expect(
      await screen.findByText('서버와 연결하지 못했어요. 잠시 후 다시 시도해 주세요.'),
    ).toBeInTheDocument();
    expect(screen.getByRole('button', { name: '다시 시도' })).toBeInTheDocument();
  });

  it('ROC-54: 대시보드에서 받은 목록을 인사이트 탭이 이어 써서 목록을 기다리는 자리표시 없이 바로 그린다', async () => {
    server = serveDashboardMetrics();
    const client = createTestQueryClient();
    const dashboard = render(
      <QueryClientProvider client={client}>
        <MemoryRouter>
          <DemandDashboardContainer />
        </MemoryRouter>
      </QueryClientProvider>,
    );
    await screen.findByRole('group', { name: '가상 구매 전환율' });
    dashboard.unmount();

    renderInsights(client);

    // 받아 둔 목록이 있어 목록 자리표시 없이 상품 선택 칸이 바로 보인다
    expect(screen.queryByText('AI 인사이트를 불러오는 중')).not.toBeInTheDocument();
    expect(screen.getByLabelText('상품')).toBeInTheDocument();
  });
});
