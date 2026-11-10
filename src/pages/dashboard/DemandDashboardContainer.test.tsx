import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { errorBody, type MockApiReply } from '../../test/mockApi';
import { renderDashboard } from '../../test/renderDashboard';
import {
  metricsWireBody,
  parseMetricsCall,
  serveDashboardMetrics,
} from '../../test/dashboardMetricsApi';
import { MOCK_COMPANY_PRODUCTS, MOCK_NO_DATA_PRODUCT } from './dashboardMocks';
import type { ProductMetrics, TrendUnit } from './dashboardTypes';

/*
 * ROC-58·ROC-56 대시보드 지표 연동. 상품 목록(GET /company/products)과 지표(GET /company/products/{id}/metrics)는
 * 가짜 서버가 서버 응답 모양(proposed 포함)으로 돌려준다. 상품 목록·기간 선택지는 DashboardProducts.test.tsx, 서버 판정 값은 DashboardProposed.test.tsx에서 본다.
 */

const [FIRST] = MOCK_COMPANY_PRODUCTS;
const ALL = { from: '2026-10-05', to: '2026-10-25' };

let server: ReturnType<typeof serveDashboardMetrics> | undefined;

afterEach(() => {
  server?.restore();
  server = undefined;
});

function firstMetrics(unit: TrendUnit = 'week'): ProductMetrics {
  const body = metricsWireBody(FIRST.id, ALL.from, ALL.to, unit);
  if (!body) throw new Error('목 지표 없음');
  return body;
}

/** 서버가 데이터 없음으로 답하는 본문(고른 기간 반응 없음 포함). segments는 서버처럼 빈 배열이다. */
function noDataMetrics(range: { from: string; to: string }, segments?: ProductMetrics['segments']) {
  return {
    ...firstMetrics(),
    range: { ...range, unit: 'week', timezone: 'Asia/Seoul' },
    core: { views: 0, purchases: 0, uniqueViewers: 0, uniqueBuyers: 0, smallSample: true },
    conversionRate: null,
    trend: [],
    segments: segments ?? { ageGroup: [], gender: [], ageGroupGender: [] },
  };
}

function serveWith(body: unknown) {
  server = serveDashboardMetrics(() => ({ status: 200, data: body }));
}

function serveError(status: number, code: string, message: string) {
  server = serveDashboardMetrics(() => ({ status, data: errorBody(code, message) }));
}

function metricsCalls() {
  return (server?.calls ?? []).flatMap((call) => {
    const request = parseMetricsCall(call);
    return request ? [request] : [];
  });
}

async function openDashboard() {
  renderDashboard();
  await screen.findByRole('heading', { name: FIRST.name });
}

describe('ROC-58 지표 API 연결', () => {
  it('ROC-58: 고른 상품·기간·단위로 지표를 조회한다(처음은 운영 기간 전체·주별)', async () => {
    server = serveDashboardMetrics();
    renderDashboard();

    await screen.findByRole('group', { name: '가상 구매 전환율' });

    expect(metricsCalls()).toEqual([{ productId: FIRST.id, ...ALL, unit: 'week' }]);
    // 상품 목록을 받은 다음 그 첫 상품의 지표를 부른다.
    expect(server.calls.map((call) => call.url)).toEqual([
      '/company/products?size=100',
      `/company/products/${FIRST.id}/metrics?from=2026-10-05&to=2026-10-25&unit=week`,
    ]);
  });

  it('ROC-58: 처음 불러오는 동안 대시보드 자리표시, 지표를 기다리는 동안 지표 자리표시를 보인다', async () => {
    server = serveDashboardMetrics(() => undefined);
    renderDashboard();
    expect(screen.getByText('대시보드를 불러오는 중')).toBeInTheDocument();

    expect(await screen.findByText('지표를 불러오는 중')).toBeInTheDocument();
    expect(screen.getByTestId('collection-basis-skeleton')).toBeInTheDocument();
    await screen.findByRole('group', { name: '가상 구매 전환율' });
    expect(screen.queryByText('지표를 불러오는 중')).not.toBeInTheDocument();
  });

  it('ROC-58: 수집 기준 캡션은 collection.basis와 collection.listedAt(Asia/Seoul 날짜)로 보인다', async () => {
    serveWith({
      ...firstMetrics(),
      collection: { listedAt: '2026-10-26T15:30:00Z', basis: '서버가 보낸 수집 기준' },
    });
    await openDashboard();

    await screen.findByRole('group', { name: '가상 구매 전환율' });

    // 10-26 15:30Z는 Asia/Seoul로 10-27이다
    expect(screen.getByText(/수집 기준: 서버가 보낸 수집 기준/)).toHaveTextContent(
      '수집 기준: 서버가 보낸 수집 기준 · 2026-10-27 진열부터 수집',
    );
  });

  it('ROC-58: core.smallSample이 true면 조회자 수와 관계없이 표본 보류 안내를 먼저 쓴다(ADR-039)', async () => {
    const body = firstMetrics();
    serveWith({ ...body, core: { ...body.core, uniqueViewers: 214, smallSample: true } });
    await openDashboard();

    expect(
      await screen.findByText(/표본 보류 · 고른 기간의 고유 조회자 214명/),
    ).toBeInTheDocument();
  });

  it('ROC-58: core.smallSample이 false면 조회자가 30명 미만으로 보여도 표본 보류 안내를 그리지 않는다', async () => {
    const body = firstMetrics();
    serveWith({ ...body, core: { ...body.core, uniqueViewers: 12, smallSample: false } });
    await openDashboard();

    await screen.findByRole('group', { name: '가상 구매 전환율' });
    expect(screen.queryByText(/표본 보류/)).not.toBeInTheDocument();
  });

  it('ROC-58: core.smallSample이 없으면 조회자 30명 미만으로 판단한다', async () => {
    const body = firstMetrics();
    const core: Partial<ProductMetrics['core']> = { ...body.core, uniqueViewers: 23 };
    delete core.smallSample;
    serveWith({ ...body, core });
    await openDashboard();

    expect(await screen.findByText(/표본 보류 · 고른 기간의 고유 조회자 23명/)).toBeInTheDocument();
  });

  it('ROC-58: 진열일부터 고른 기간에 core가 모두 0이면 수집 데이터 없음 안내를 보이고 카드·0.0%는 없다', async () => {
    serveWith(noDataMetrics(ALL));
    await openDashboard();

    expect(await screen.findByText('아직 수집된 반응이 없습니다.')).toBeInTheDocument();
    expect(screen.getByText(/진열 중 · 수집 시작 2026-10-05 · 조회자 0명/)).toBeInTheDocument();
    expect(screen.queryByRole('group', { name: '가상 구매 전환율' })).not.toBeInTheDocument();
    expect(screen.queryByText('0.0%')).not.toBeInTheDocument();
    expect(screen.queryByRole('group', { name: '기간별 추이' })).not.toBeInTheDocument();
  });

  it('ROC-181·58: 진열일 이후부터 고른 기간(range.from이 진열일 뒤)에만 반응이 없으면 고른 기간 기준으로 안내한다', async () => {
    serveWith(noDataMetrics({ from: '2026-10-19', to: '2026-10-25' }));
    await openDashboard();

    expect(await screen.findByText('고른 기간에 수집된 반응이 없습니다.')).toBeInTheDocument();
    expect(screen.getByText(/고른 기간 7일 · 조회자 0명/)).toBeInTheDocument();
    expect(screen.queryByText('아직 수집된 반응이 없습니다.')).not.toBeInTheDocument();
  });

  it('ROC-58: 고른 기간 안내의 전체 기간 보기를 누르면 운영 기간 전체로 다시 조회한다', async () => {
    server = serveDashboardMetrics((request) =>
      request.from === '2026-10-12'
        ? { status: 200, data: noDataMetrics({ from: '2026-10-12', to: '2026-10-25' }) }
        : undefined,
    );
    await openDashboard();
    await screen.findByRole('group', { name: '가상 구매 전환율' });

    fireEvent.change(screen.getByLabelText('기간'), { target: { value: 'last-2-weeks' } });
    fireEvent.click(await screen.findByRole('button', { name: '전체 기간 보기' }));

    await screen.findByRole('group', { name: '가상 구매 전환율' });
    expect(metricsCalls().at(-1)).toMatchObject(ALL);
    expect(screen.getByLabelText('기간')).toHaveFocus();
  });

  it('ROC-58: segments가 빈 배열이어도, 0명 칸으로 채워져 있어도 데이터 없음 화면은 같다', async () => {
    serveWith(noDataMetrics(ALL));
    const first = renderAndText();
    // 같은 화면을 다시 그린다
    await first.ready;
    const emptyArrays = first.text();
    first.unmount();
    server?.restore();

    const zeroFilled = firstMetrics();
    serveWith(
      noDataMetrics(ALL, {
        ageGroup: zeroFilled.segments.ageGroup.map((item) => ({
          ...item,
          uniqueViewers: 0,
          uniqueBuyers: 0,
          rate: null,
          smallSample: true,
        })),
        gender: zeroFilled.segments.gender.map((item) => ({
          ...item,
          uniqueViewers: 0,
          uniqueBuyers: 0,
          rate: null,
          smallSample: true,
        })),
        ageGroupGender: zeroFilled.segments.ageGroupGender.map((item) => ({
          ...item,
          uniqueViewers: 0,
          uniqueBuyers: 0,
          rate: null,
          smallSample: true,
        })),
      }),
    );
    const second = renderAndText();
    await second.ready;

    expect(second.text()).toBe(emptyArrays);
  });

  it('ROC-58: 수집 데이터 없음 상품은 그 상품 id로 조회해 데이터 없음 안내를 보인다', async () => {
    // 목 서버가 이 상품에 core 0·0명 칸으로 채운 segments로 답한다
    server = serveDashboardMetrics();
    await openDashboard();
    await screen.findByRole('group', { name: '가상 구매 전환율' });

    fireEvent.change(screen.getByLabelText('상품'), { target: { value: MOCK_NO_DATA_PRODUCT.id } });

    expect(await screen.findByText('아직 수집된 반응이 없습니다.')).toBeInTheDocument();
    expect(metricsCalls().at(-1)?.productId).toBe(MOCK_NO_DATA_PRODUCT.id);
  });
});

function renderAndText() {
  const view = renderDashboard();
  return {
    ready: screen.findByText('아직 수집된 반응이 없습니다.'),
    text: () => (view.container.textContent ?? '').replace(/\s+/g, ' '),
    unmount: view.unmount,
  };
}

describe('ROC-58 1을 넘는 비율', () => {
  // backend ConversionRate: 구매자가 조회 범위 밖에서 조회한 소비자일 수 있어 전환율이 1을 넘는 값(1.5, 10)도 정상이다.
  it('ROC-58: 전환율 1.5는 150.0%로, 고객군 rate 3은 300.0%로 그리고 고객군 축이 그 값까지 늘어난다', async () => {
    const body = firstMetrics();
    serveWith({
      ...body,
      core: { views: 9, purchases: 4, uniqueViewers: 2, uniqueBuyers: 3, smallSample: true },
      conversionRate: 1.5,
      segments: {
        ...body.segments,
        ageGroup: body.segments.ageGroup.map((item) =>
          item.group === '20대'
            ? { ...item, uniqueViewers: 1, uniqueBuyers: 3, rate: 3, smallSample: true }
            : item,
        ),
      },
    });
    await openDashboard();

    const conversion = within(await screen.findByRole('group', { name: '가상 구매 전환율' }));
    expect(conversion.getByText('150.0%')).toBeInTheDocument();
    const forest = within(screen.getByRole('group', { name: '고객군별 반응 · 연령대 · 성별' }));
    expect(forest.getByText('300.0% · 1명')).toBeInTheDocument();
    // 고객군 축은 가장 큰 값(300%)까지 눈금을 그린다
    expect(screen.getByTestId('forest-plot')).toHaveTextContent('300%');
  });
});

describe('ROC-58 지표 조회 오류', () => {
  const RETRY = '다시 시도';

  it.each([
    [403, 'FORBIDDEN', '접근 권한이 없습니다.'],
    [403, 'FORBIDDEN_COMPANY', '다른 기업의 데이터에는 접근할 수 없습니다.'],
  ])(
    'ROC-58: %i %s는 서버 문구로 접근 불가를 알리고 다시 시도 버튼은 두지 않는다',
    async (status, code, message) => {
      serveError(status, code, message);
      await openDashboard();

      expect(await screen.findByText(message)).toBeInTheDocument();
      expect(screen.getByText(/req_test/)).toBeInTheDocument();
      expect(screen.queryByRole('button', { name: RETRY })).not.toBeInTheDocument();
      expect(screen.queryByRole('group', { name: '가상 구매 전환율' })).not.toBeInTheDocument();
      // 상품·기간 선택은 남아 다른 조건을 고를 수 있다
      expect(screen.getByLabelText('상품')).toBeInTheDocument();
    },
  );

  it.each([
    [404, 'PRODUCT_NOT_FOUND', '상품을 찾을 수 없습니다.'],
    [400, 'INVALID_RANGE', '조회 기간이 올바르지 않습니다.'],
    [400, 'INVALID_INPUT', '입력 값을 확인해 주세요.'],
  ])(
    'ROC-58: %i %s는 서버 문구로 안내하고 다시 시도로 같은 조건을 다시 조회한다',
    async (status, code, message) => {
      let fails = true;
      server = serveDashboardMetrics(() => {
        if (!fails) return undefined;
        return { status, data: errorBody(code, message) };
      });
      await openDashboard();

      expect(await screen.findByText(message)).toBeInTheDocument();
      expect(metricsCalls()).toHaveLength(1);

      fails = false;
      fireEvent.click(screen.getByRole('button', { name: RETRY }));

      await screen.findByRole('group', { name: '가상 구매 전환율' });
      expect(metricsCalls()).toHaveLength(2);
      expect(metricsCalls()[1]).toEqual(metricsCalls()[0]);
      expect(screen.queryByText(message)).not.toBeInTheDocument();
    },
  );

  it.each<[string, MockApiReply]>([
    ['서버 오류 500', { status: 500, data: errorBody('INTERNAL_ERROR', 'NullPointerException') }],
    ['연결 실패', 'network-error'],
    ['형식이 다른 성공 응답', { status: 200, data: { productId: FIRST.id } }],
  ])(
    'ROC-58: %s는 서버 내부 문구 없이 잠시 후 다시 시도 문구와 다시 시도 버튼을 보인다',
    async (_, reply) => {
      server = serveDashboardMetrics(() => reply);
      await openDashboard();

      expect(
        await screen.findByText('서버와 연결하지 못했어요. 잠시 후 다시 시도해 주세요.'),
      ).toBeInTheDocument();
      expect(screen.queryByText(/NullPointerException/)).not.toBeInTheDocument();
      expect(screen.getByRole('button', { name: RETRY })).toBeInTheDocument();
    },
  );

  it('ROC-58: 다른 조건으로 바꾸면 앞선 오류는 사라지고 새 조건으로 조회한다', async () => {
    server = serveDashboardMetrics((request) =>
      request.unit === 'week'
        ? { status: 404, data: errorBody('PRODUCT_NOT_FOUND', '상품을 찾을 수 없습니다.') }
        : undefined,
    );
    await openDashboard();
    await screen.findByText('상품을 찾을 수 없습니다.');

    fireEvent.click(screen.getByRole('button', { name: '일별' }));

    await screen.findByRole('group', { name: '가상 구매 전환율' });
    expect(screen.queryByText('상품을 찾을 수 없습니다.')).not.toBeInTheDocument();
    await waitFor(() => expect(metricsCalls().at(-1)?.unit).toBe('day'));
  });
});
