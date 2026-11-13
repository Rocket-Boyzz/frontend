import { screen, waitFor, within } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { errorBody } from '../../test/mockApi';
import { metricsWireBody, serveDashboardMetrics } from '../../test/dashboardMetricsApi';
import { renderDashboard } from '../../test/renderDashboard';
import { MOCK_COMPANY_PRODUCTS } from './dashboardMocks';
import type { ProductMetrics, TrendUnit } from './dashboardTypes';

/*
 * ROC-201 SCR-023 대시보드 안의 가격 평가 분포 패널. 값은 지표 한 번의 조회(proposed.priceSurvey)가 채우고,
 * 로딩·오류·데이터 없음은 패널이 따로 갖지 않고 대시보드의 처리를 따른다.
 * 패널 자체의 표시 규칙은 PriceSurveyPanel.test.tsx, 응답 읽기는 api/productMetricsPriceSurvey.test.ts에서 본다.
 * TC 시나리오 없음: ROC-201 — 대시보드에 가격 평가 분포 패널이 가격 위치 옆에 보이고, 로딩·오류·데이터 없음에서는 그리지 않는다
 */

const [FIRST] = MOCK_COMPANY_PRODUCTS;
const ALL = { from: '2026-10-05', to: '2026-10-25' };
const PANEL = '가격 평가 분포';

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

function serveWith(body: unknown) {
  server = serveDashboardMetrics(() => ({ status: 200, data: body }));
}

describe('ROC-201 대시보드의 가격 평가 분포 패널', () => {
  it('서버가 준 priceSurvey로 가격 위치 패널 옆에 그린다(첫 상품은 Figma 52건)', async () => {
    server = serveDashboardMetrics();
    renderDashboard();

    const panel = await screen.findByRole('region', { name: PANEL });

    expect(within(panel).getByText('응답 52건')).toBeInTheDocument();
    expect(
      within(panel)
        .getAllByRole('listitem')
        .map((item) => item.textContent),
    ).toEqual(['비싸다 28.8% 15건', '적절하다 57.7% 30건', '싸다 13.5% 7건']);
    // 가격 위치 패널과 같은 행(2열 격자)에 있다.
    const position = screen.getByRole('region', { name: '테스트 가격의 카테고리 안 위치' });
    expect(position.parentElement).toBe(panel.parentElement);
    expect(position.nextElementSibling).toBe(panel);
  });

  it('설명의 테스트 가격은 고른 상품의 판매가다', async () => {
    server = serveDashboardMetrics();
    renderDashboard();

    const panel = await screen.findByRole('region', { name: PANEL });

    expect(within(panel).getByText(/테스트 가격 4,900원에 대한 응답/)).toBeInTheDocument();
  });

  it('응답이 0건이면 안내를 보인다(서버 모양: 수 0·비율 null·smallSample true)', async () => {
    const body = firstMetrics();
    serveWith({
      ...body,
      proposed: {
        ...body.proposed,
        priceSurvey: {
          responses: 0,
          expensiveCount: 0,
          fairCount: 0,
          cheapCount: 0,
          expensiveRate: null,
          fairRate: null,
          cheapRate: null,
          smallSample: true,
        },
      },
    });
    renderDashboard();

    const panel = await screen.findByRole('region', { name: PANEL });

    expect(within(panel).getByText('아직 가격 평가 응답이 없습니다.')).toBeInTheDocument();
    expect(within(panel).getByText('응답 0건')).toBeInTheDocument();
    // 같은 지표의 나머지 패널은 그대로다.
    expect(screen.getByRole('group', { name: '가상 구매 전환율' })).toBeInTheDocument();
  });

  it('응답이 30건 미만이면 비율과 함께 소표본을 밝힌다(고유 조회자는 충분해도 따로 판단한다)', async () => {
    const body = firstMetrics();
    expect(body.core.uniqueViewers).toBeGreaterThanOrEqual(100);
    serveWith({
      ...body,
      proposed: {
        ...body.proposed,
        priceSurvey: {
          responses: 8,
          expensiveCount: 4,
          fairCount: 3,
          cheapCount: 1,
          expensiveRate: 0.5,
          fairRate: 0.375,
          cheapRate: 0.125,
          smallSample: true,
        },
      },
    });
    renderDashboard();

    const panel = await screen.findByRole('region', { name: PANEL });

    expect(within(panel).getByText('응답 8건 · 표본 적음')).toBeInTheDocument();
    expect(within(panel).getByText('비싸다 50.0%')).toBeInTheDocument();
    // 대시보드 위쪽의 고유 조회자 기준 표본 보류 안내는 나타나지 않는다.
    expect(screen.queryByText(/표본 보류 · 고른 기간의 고유 조회자/)).not.toBeInTheDocument();
  });

  it('priceSurvey가 없는 응답(옛 서버)이면 패널만 빠지고 가격 위치는 그대로다', async () => {
    const body = firstMetrics();
    const { priceSurvey, ...rest } = body.proposed ?? {};
    expect(priceSurvey).toBeDefined();
    serveWith({ ...body, proposed: rest });
    renderDashboard();

    await screen.findByRole('region', { name: '테스트 가격의 카테고리 안 위치' });

    expect(screen.queryByRole('region', { name: PANEL })).not.toBeInTheDocument();
  });

  it('모양이 틀린 priceSurvey는 이 블록만 비운다(대시보드는 그대로)', async () => {
    const body = firstMetrics();
    serveWith({ ...body, proposed: { ...body.proposed, priceSurvey: { responses: '52' } } });
    renderDashboard();

    await screen.findByRole('group', { name: '가상 구매 전환율' });

    expect(screen.queryByRole('region', { name: PANEL })).not.toBeInTheDocument();
    expect(screen.getByRole('region', { name: '테스트 가격의 카테고리 안 위치' })).toBeVisible();
  });

  it('수집된 반응이 없으면(core 모두 0) 다른 패널처럼 안내만 보이고 패널은 없다', async () => {
    const body = firstMetrics();
    serveWith({
      ...body,
      core: { views: 0, purchases: 0, uniqueViewers: 0, uniqueBuyers: 0, smallSample: true },
      conversionRate: null,
      trend: [],
      segments: { ageGroup: [], gender: [], ageGroupGender: [] },
    });
    renderDashboard();

    await screen.findByText(/수집된 반응이 없습니다/);

    expect(screen.queryByRole('region', { name: PANEL })).not.toBeInTheDocument();
  });

  it('지표를 기다리는 동안에는 패널 없이 자리표시만 보이고, 도착하면 패널이 나타난다', async () => {
    server = serveDashboardMetrics(() => undefined);
    renderDashboard();

    expect(await screen.findByText('지표를 불러오는 중')).toBeInTheDocument();
    expect(screen.queryByRole('region', { name: PANEL })).not.toBeInTheDocument();

    await screen.findByRole('region', { name: PANEL });
    expect(screen.queryByText('지표를 불러오는 중')).not.toBeInTheDocument();
  });

  it('지표 조회가 실패하면 오류만 보이고 패널은 없다', async () => {
    server = serveDashboardMetrics(() => ({
      status: 500,
      data: errorBody('INTERNAL_ERROR', '서버 오류'),
    }));
    renderDashboard();

    await waitFor(() => expect(screen.getByRole('button', { name: /다시 시도/ })).toBeVisible());

    expect(screen.queryByRole('region', { name: PANEL })).not.toBeInTheDocument();
  });
});
