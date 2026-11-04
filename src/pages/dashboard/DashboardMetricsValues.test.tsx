import { fireEvent, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import {
  metricsWireBody,
  parseMetricsCall,
  serveDashboardMetrics,
} from '../../test/dashboardMetricsApi';
import { renderDashboard } from '../../test/renderDashboard';
import { MOCK_COMPANY_PRODUCTS } from './dashboardMocks';
import type { ProductMetrics, TrendUnit } from './dashboardTypes';

/*
 * ROC-56 핵심 지표 카드·추이 차트·고객군 차트가 실제 지표 응답(GET /company/products/{id}/metrics)의 값으로 그려지는지 확인한다.
 * 상품 목록은 아직 목(ROC-54)이고, 가짜 서버가 서버 응답 모양(proposed 없음)을 돌려준다.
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

function serveWith(body: unknown) {
  server = serveDashboardMetrics(() => ({ status: 200, data: body }));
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

const card = (name: string) => within(screen.getByRole('group', { name }));

describe('ROC-56 핵심 지표·추이·고객군 수치 연동', () => {
  it('ROC-56: 핵심 지표 카드는 응답의 core·conversionRate를 그대로 보인다', async () => {
    const body = firstMetrics();
    serveWith({
      ...body,
      core: {
        views: 1234,
        purchases: 80,
        uniqueViewers: 214,
        uniqueBuyers: 71,
        smallSample: false,
      },
      conversionRate: 0.332,
    });
    await openDashboard();

    await screen.findByRole('group', { name: '가상 구매 전환율' });
    expect(card('가상 구매 전환율').getByText('33.2%')).toBeInTheDocument();
    expect(card('가상 구매자').getByText('71명')).toBeInTheDocument();
    expect(card('가상 구매자').getByText('가상 구매 80건')).toBeInTheDocument();
    expect(card('조회한 사람 (표본 수)').getByText('214명')).toBeInTheDocument();
  });

  it.each([
    [0.123, '12.3%'],
    [0.15, '15.0%'],
    [0.667, '66.7%'],
    [0.063, '6.3%'],
  ])('ROC-56: 전환율 %f는 다시 반올림하지 않고 %s로 보인다', async (rate, shown) => {
    serveWith({ ...firstMetrics(), conversionRate: rate });
    await openDashboard();

    await screen.findByRole('group', { name: '가상 구매 전환율' });
    expect(card('가상 구매 전환율').getByText(shown)).toBeInTheDocument();
  });

  it('ROC-56: 전환율이 null이면 0.0%가 아니라 "-"(조회자 없음)로 보인다', async () => {
    serveWith({ ...firstMetrics(), conversionRate: null });
    await openDashboard();

    await screen.findByRole('group', { name: '가상 구매 전환율' });
    expect(card('가상 구매 전환율').getByText('조회자 없음')).toHaveClass('sr-only');
    expect(card('가상 구매 전환율').queryByText('0.0%')).not.toBeInTheDocument();
  });

  it('ROC-56: 서버에 없는 proposed 카드(노출 대비 조회율·기존 평균 대비·가격 위치)와 한 줄 요약·변화량 줄은 그리지 않는다', async () => {
    serveWith(firstMetrics());
    await openDashboard();

    await screen.findByRole('group', { name: '가상 구매 전환율' });
    expect(screen.queryByRole('group', { name: '노출 대비 조회율' })).not.toBeInTheDocument();
    expect(screen.queryByRole('group', { name: /평균 대비/ })).not.toBeInTheDocument();
    expect(screen.queryByRole('group', { name: /가격 위치/ })).not.toBeInTheDocument();
    expect(card('가상 구매 전환율').queryByText(/%p/)).not.toBeInTheDocument();
    expect(card('가상 구매 전환율').queryByText(/95% 구간/)).not.toBeInTheDocument();
    // 핵심 지표 카드 3장은 서버 값만으로 그린다
    expect(screen.getAllByRole('group', { name: /^(가상 구매|조회한 사람)/ }).length).toBe(3);
  });

  it('ROC-56: 추이 차트는 trend의 칸을 기간 순서대로 그리고 조회자 0명 칸의 전환율은 "-"다', async () => {
    const body = firstMetrics();
    serveWith({
      ...body,
      trend: [
        {
          period: '2026-10-05',
          days: 7,
          views: 100,
          purchases: 30,
          uniqueViewers: 90,
          uniqueBuyers: 27,
          conversionRate: 0.3,
          smallSample: false,
        },
        {
          period: '2026-10-12',
          days: 7,
          views: 0,
          purchases: 0,
          uniqueViewers: 0,
          uniqueBuyers: 0,
          conversionRate: null,
          smallSample: true,
        },
      ],
    });
    await openDashboard();

    const chart = within(await screen.findByRole('group', { name: '기간별 추이' }));
    expect(chart.getAllByText('1주차').length).toBeGreaterThan(0);
    expect(chart.getAllByText('2주차').length).toBeGreaterThan(0);
    expect(chart.getAllByText('조회자 없음').length).toBeGreaterThan(0);
  });

  it('ROC-56: 고객군 차트는 segments의 값을 그대로 보인다(비율 다시 반올림 없음)', async () => {
    const body = firstMetrics();
    serveWith({
      ...body,
      segments: {
        ...body.segments,
        ageGroup: body.segments.ageGroup.map((item) =>
          item.group === '20대'
            ? { ...item, uniqueViewers: 82, uniqueBuyers: 37, rate: 0.451, smallSample: false }
            : item,
        ),
      },
    });
    await openDashboard();

    const forest = within(
      await screen.findByRole('group', { name: '고객군별 반응 · 연령대 · 성별' }),
    );
    expect(forest.getByText('45.1% · 82명')).toBeInTheDocument();
  });

  it('ROC-56: 추이 단위·기간을 바꾸면 그 조건으로 다시 조회해 차트와 고객군을 다시 그린다', async () => {
    server = serveDashboardMetrics();
    await openDashboard();
    const chart = async () => within(await screen.findByRole('group', { name: '기간별 추이' }));
    expect((await chart()).getAllByText('1주차').length).toBeGreaterThan(0);

    fireEvent.click(screen.getByRole('button', { name: '일별' }));
    await screen.findByText('지표를 불러오는 중');
    expect((await chart()).getAllByText('10/5').length).toBeGreaterThan(0);
    expect(screen.getByText('일 단위 · Asia/Seoul 기준')).toBeInTheDocument();
    expect(metricsCalls().at(-1)).toEqual({ productId: FIRST.id, ...ALL, unit: 'day' });

    fireEvent.change(screen.getByLabelText('기간'), { target: { value: 'last-week' } });
    await screen.findByText('지표를 불러오는 중');
    expect((await chart()).queryAllByText('10/5')).toHaveLength(0);
    expect((await chart()).getAllByText('10/19').length).toBeGreaterThan(0);
    expect(metricsCalls().at(-1)).toEqual({
      productId: FIRST.id,
      from: '2026-10-19',
      to: '2026-10-25',
      unit: 'day',
    });
    expect(
      within(screen.getByRole('group', { name: '고객군별 반응 · 연령대 · 성별' })).getByText(
        '48.1% · 27명',
      ),
    ).toBeInTheDocument();
  });
});

describe('ROC-56 서버 칸 규칙', () => {
  it('ROC-56: 진열일이 주 중간이면 첫 주 칸의 period는 진열일 앞 월요일이고 days가 7 미만이어도 1주차로 그린다', async () => {
    const body = firstMetrics();
    // 진열일 2026-10-05(월)가 아니라 수요일 10-07에 진열했다면 첫 칸 period는 월요일 10-05, days는 5다
    serveWith({
      ...body,
      collection: { ...body.collection, listedAt: '2026-10-06T15:00:00Z' },
      range: { ...body.range, from: '2026-10-07' },
      trend: [{ ...body.trend[0], period: '2026-10-05', days: 5 }, ...body.trend.slice(1)],
    });
    await openDashboard();

    const chart = within(await screen.findByRole('group', { name: '기간별 추이' }));
    expect(chart.getAllByText('1주차').length).toBeGreaterThan(0);
    expect(chart.getAllByText('2주차').length).toBeGreaterThan(0);
  });

  it('ROC-56: 일별 추이는 서버가 채워 준 조회자 0명 칸(전환율 null)까지 칸마다 그린다', async () => {
    const body = firstMetrics('day');
    const empty = {
      views: 0,
      purchases: 0,
      uniqueViewers: 0,
      uniqueBuyers: 0,
      conversionRate: null,
      days: 1,
      smallSample: true,
    };
    serveWith({
      ...body,
      range: { ...body.range, unit: 'day' },
      trend: [
        { ...empty, period: '2026-10-05' },
        {
          ...empty,
          period: '2026-10-06',
          views: 40,
          purchases: 6,
          uniqueViewers: 33,
          uniqueBuyers: 5,
          conversionRate: 0.152,
          smallSample: false,
        },
      ],
    });
    await openDashboard();
    fireEvent.click(screen.getByRole('button', { name: '일별' }));

    const chart = within(await screen.findByRole('group', { name: '기간별 추이' }));
    expect(chart.getAllByText('10/5').length).toBeGreaterThan(0);
    expect(chart.getAllByText('10/6').length).toBeGreaterThan(0);
    expect(chart.getAllByText('조회자 없음').length).toBeGreaterThan(0);
  });
});
