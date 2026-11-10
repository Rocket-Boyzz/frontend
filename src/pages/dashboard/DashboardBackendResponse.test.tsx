import { QueryClientProvider } from '@tanstack/react-query';
import { render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { afterEach, describe, expect, it } from 'vitest';
import categoryLowerCheckPrice from '../../test/backendResponses/categoryLowerCheckPrice.json';
import categoryNoBaselineProducts from '../../test/backendResponses/categoryNoBaselineProducts.json';
import categoryNull from '../../test/backendResponses/categoryNull.json';
import { serveDashboardMetrics } from '../../test/dashboardMetricsApi';
import { renderDashboard } from '../../test/renderDashboard';
import { createTestQueryClient } from '../../test/renderWithRoute';
import { InsightsContainer } from '../insights/InsightsContainer';

/*
 * ROC-60 backend가 실제로 보낸 지표 응답(src/test/backendResponses, 파서 테스트와 같은 본문)을 화면에 넣어
 * 상품 간 비교 패널(ProductComparisonPanel)·기존 평균 대비 카드·추이 기준선(TrendPanel)·카테고리 판정 카드가 그려지는지 본다.
 * 가짜 서버가 응답 본문을 손대지 않고 그대로 돌려준다.
 */

let server: ReturnType<typeof serveDashboardMetrics> | undefined;

afterEach(() => {
  server?.restore();
  server = undefined;
});

async function openDashboardWith(body: unknown) {
  server = serveDashboardMetrics(() => ({ status: 200, data: body }));
  renderDashboard();
  await screen.findByRole('group', { name: '가상 구매 전환율' });
}

describe('ROC-60 실제 backend 응답으로 카테고리 비교 화면을 그린다', () => {
  it('ROC-60: 낮음 판정 응답에서 비교 패널의 세 줄(이 상품·다른 테스트 상품 평균 없음·기존 상품 평균)과 표본 수를 그린다', async () => {
    await openDashboardWith(categoryLowerCheckPrice);

    const panel = within(screen.getByRole('region', { name: /^상품 간 비교/ }));
    const row = (key: string) =>
      within(document.querySelector<HTMLElement>(`[data-row="${key}"]`) as HTMLElement);

    // FR-037: 상품별 조회자 수가 비교값과 함께 보인다. 이 상품 구간은 상품 전체 구간(proposed.conversionInterval)이다.
    expect(row('self').getAllByText('10.0%').length).toBeGreaterThan(0);
    expect(panel.getByText('조회자 120명 · 5.8~16.7%')).toBeInTheDocument();
    // 기존 평균과 구간은 서버가 준 값 그대로다.
    expect(row('existing').getAllByText('50.0%').length).toBeGreaterThan(0);
    expect(panel.getByText('조회자 60명 · 37.7~62.3%')).toBeInTheDocument();
    // 다른 기업 테스트 상품 평균이 null이면 이유(기업 수)를 밝히지 않고 "비교 대상 없음"이다. 개수 "(N개)"는 없다.
    expect(row('test').getAllByText('비교 대상 없음').length).toBeGreaterThan(0);
    expect(row('test').getAllByText('-').length).toBeGreaterThan(0);
    expect(screen.queryByText(/\d+개\)/)).not.toBeInTheDocument();
  });

  it('ROC-60: 기존 평균 대비 카드는 서버 ratio·평균·판정을 그대로 보인다(0.20배, 기존 50.0%, 낮음은 caution 색)', async () => {
    await openDashboardWith(categoryLowerCheckPrice);

    const card = within(screen.getByRole('group', { name: '기존 햄버거 평균 대비' }));
    expect(card.getByText('0.20배')).toBeInTheDocument();
    expect(card.getByText('기존 평균 50.0%')).toBeInTheDocument();
    expect(card.getByText('낮음')).toHaveClass('text-point-ink');
  });

  it('ROC-60: 추이 그래프는 기존 평균 50.0%를 기준선으로 그린다', async () => {
    await openDashboardWith(categoryLowerCheckPrice);

    expect(screen.getAllByText('기존 50.0%').length).toBeGreaterThan(0);
  });

  it('ROC-60: 비교할 기존 상품이 없으면 카드는 "-"와 판정 보류(neutral)이고 추이 기준선·NaN은 없다', async () => {
    await openDashboardWith(categoryNoBaselineProducts);

    const card = within(screen.getByRole('group', { name: '기존 핫도그 평균 대비' }));
    expect(card.getByText('-')).toBeInTheDocument();
    expect(card.getByText('기존 평균 -')).toBeInTheDocument();
    expect(card.getByText('판정 보류')).toHaveClass('text-fg2');
    expect(screen.queryByText(/기존 \d+\.\d%/)).not.toBeInTheDocument();
    expect(screen.queryByText(/NaN|Infinity/)).not.toBeInTheDocument();
    // 비교 패널은 그리되 평균 두 줄은 "비교 대상 없음"이다.
    const panel = within(screen.getByRole('region', { name: /^상품 간 비교/ }));
    expect(panel.getAllByText('비교 대상 없음')).toHaveLength(2);
    // 이 상품 조회자가 10명이라 소표본이다: 구간 대신 "표본 적음"이고, 조회자 수는 함께 보인다(FR-037·FR-038).
    expect(panel.getByText('조회자 10명 · 표본 적음')).toBeInTheDocument();
  });

  it('ROC-60: categoryBaseline이 null이면(세부 카테고리 아님) 비교 패널·기존 평균 대비 카드·기준선을 그리지 않고 지표는 그린다', async () => {
    await openDashboardWith(categoryNull);

    expect(screen.queryByRole('region', { name: /^상품 간 비교/ })).not.toBeInTheDocument();
    expect(screen.queryByRole('group', { name: /평균 대비/ })).not.toBeInTheDocument();
    expect(screen.queryByText(/기존 \d+\.\d%/)).not.toBeInTheDocument();
    // 빈 상태 문구도 두지 않는다(ROC-54: 값이 없는 블록은 그리지 않는다).
    expect(screen.queryByText(/비교 대상 없음/)).not.toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: /상품 간 비교/ })).not.toBeInTheDocument();
    expect(screen.getByRole('group', { name: '가상 구매 전환율' })).toBeInTheDocument();
  });
});

describe('ROC-60 실제 backend 응답의 판정 카드(AI 인사이트 탭)', () => {
  function renderInsights() {
    return render(
      <QueryClientProvider client={createTestQueryClient()}>
        <MemoryRouter>
          <InsightsContainer />
        </MemoryRouter>
      </QueryClientProvider>,
    );
  }

  it('ROC-60: 카테고리 대비 반응·가격 검토 방향 카드를 서버 판정·문구 그대로 그린다', async () => {
    server = serveDashboardMetrics(() => ({ status: 200, data: categoryLowerCheckPrice }));
    renderInsights();

    const list = await screen.findByRole('list', { name: '서버 판정' });
    const cards = within(list).getAllByRole('listitem');
    const byName = (name: string) =>
      within(cards.find((item) => item.querySelector('p')?.textContent === name) as HTMLElement);

    expect(byName('카테고리 대비 반응').getByText('낮음')).toHaveClass('text-point-ink');
    expect(
      byName('카테고리 대비 반응').getByText(/기존 상품 평균\(50\.0%\)보다 낮습니다/),
    ).toBeInTheDocument();
    expect(byName('가격 검토 방향').getByText('가격 먼저 점검')).toHaveClass('text-point-ink');
  });

  it('ROC-60: categoryBaseline이 null이어도 서버는 판정 카드 5장을 주므로 category 카드는 서버 값(판정 보류) 그대로 그린다', async () => {
    server = serveDashboardMetrics(() => ({ status: 200, data: categoryNull }));
    renderInsights();

    const list = await screen.findByRole('list', { name: '서버 판정' });
    const cards = within(list).getAllByRole('listitem');
    const category = within(
      cards.find(
        (item) => item.querySelector('p')?.textContent === '카테고리 대비 반응',
      ) as HTMLElement,
    );
    expect(cards).toHaveLength(5);
    expect(category.getByText('판정 보류')).toHaveClass('text-fg2');
    expect(category.getByText(/기존 상품 평균을 낼 수 없어 판정하지 않습니다/)).toBeInTheDocument();
  });
});
