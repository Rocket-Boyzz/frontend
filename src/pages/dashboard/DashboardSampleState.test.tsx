import { screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { renderInRouter } from '../../test/renderInRouter';
import { periodOptions } from './dashboardPeriods';
import {
  MOCK_COMPANY_PRODUCTS,
  MOCK_HELD_PRODUCT,
  MOCK_NO_DATA_PRODUCT,
  MOCK_TODAY,
  mockProductMetrics,
} from './dashboardMocks';
import { DemandDashboard, type DemandDashboardProps } from './DemandDashboard';
import type { CompanyProduct } from './dashboardTypes';

function propsFor(product: CompanyProduct): DemandDashboardProps {
  const periods = periodOptions(product.listedAt, MOCK_TODAY);
  return {
    products: MOCK_COMPANY_PRODUCTS,
    selectedProductId: product.id,
    onProductChange: () => {},
    periods,
    selectedPeriodId: periods[0].id,
    onPeriodChange: () => {},
    unit: 'week',
    onUnitChange: () => {},
    metrics: mockProductMetrics(product.id, periods[0], 'week'),
  };
}

function card(label: string) {
  return within(screen.getByRole('group', { name: label }));
}

describe('ROC-57 수집 데이터 없음(Figma 122:2114)', () => {
  it('core가 모두 0이면 카드·추이 대신 안내·진열 상태·수집 시작일·조회자 수를 보인다', () => {
    renderInRouter(<DemandDashboard {...propsFor(MOCK_NO_DATA_PRODUCT)} />);

    expect(
      screen.getByRole('heading', { name: '아직 수집된 반응이 없습니다.' }),
    ).toBeInTheDocument();
    expect(screen.getByText('진열 중 · 수집 시작 2026-10-24 · 조회자 0명')).toBeInTheDocument();
    expect(
      screen.getByText(/조회자 30명부터 예비 판정, 100명부터 판정할 수 있어요/),
    ).toBeInTheDocument();
    expect(screen.getByRole('link', { name: '상품·진열 요청 보기' })).toHaveAttribute(
      'href',
      '/biz/admin',
    );
    expect(screen.queryByRole('group', { name: '가상 구매 전환율' })).not.toBeInTheDocument();
    expect(screen.queryByRole('region', { name: '기간별 추이' })).not.toBeInTheDocument();
    expect(screen.queryByText('0.0%')).not.toBeInTheDocument();
  });

  it('진열을 내린 상품이면 진열 상태를 "진열 중단"으로 보인다', () => {
    const hidden = { ...MOCK_NO_DATA_PRODUCT, status: 'hidden' as const };
    const props = propsFor(MOCK_NO_DATA_PRODUCT);
    renderInRouter(
      <DemandDashboard
        {...props}
        products={MOCK_COMPANY_PRODUCTS.map((item) => (item.id === hidden.id ? hidden : item))}
      />,
    );
    expect(screen.getByText(/^진열 중단 · 수집 시작 2026-10-24/)).toBeInTheDocument();
  });
});

describe('ROC-57 표본 부족·판정 보류(Figma 122:2433)', () => {
  it('고유 조회자 30명 미만이면 판정 보류 안내를 카드 위에 보인다', () => {
    renderInRouter(<DemandDashboard {...propsFor(MOCK_HELD_PRODUCT)} />);
    expect(
      screen.getByText(
        '표본 보류 · 고유 조회자 23명(30명 미만). 전환율·고객군·비교 지표는 표시하지만 ‘높음/낮음’ 판정과 AI 인사이트 생성은 멈춥니다.',
      ),
    ).toBeInTheDocument();
  });

  it('수치는 보이되 비교 줄 대신 수집 일수를 보이고, 표본 수 카드는 "표본 보류"다', () => {
    renderInRouter(<DemandDashboard {...propsFor(MOCK_HELD_PRODUCT)} />);
    expect(card('가상 구매 전환율').getByText('21.7%')).toBeInTheDocument();
    expect(card('가상 구매 전환율').getByText('95% 구간 9.7% ~ 41.9%')).toBeInTheDocument();
    for (const label of [
      '가상 구매 전환율',
      '가상 구매자',
      '조회한 사람 (표본 수)',
      '노출 대비 조회율',
    ]) {
      expect(card(label).getByText('수집 6일째')).toBeInTheDocument();
      expect(card(label).queryByText(/직전 주/)).not.toBeInTheDocument();
    }
    expect(card('조회한 사람 (표본 수)').getByText('23명')).toBeInTheDocument();
    expect(card('조회한 사람 (표본 수)').getByText('표본 보류 (30명 미만)')).toBeInTheDocument();
    expect(card('기존 막국수 평균 대비').getByText('판정 보류')).toBeInTheDocument();
  });

  it('응답의 core.smallSample을 화면 판단(30명 미만)보다 먼저 쓴다', () => {
    const props = propsFor(MOCK_COMPANY_PRODUCTS[0]);
    const metrics = props.metrics!;
    renderInRouter(
      <DemandDashboard
        {...props}
        metrics={{ ...metrics, core: { ...metrics.core, smallSample: true } }}
      />,
    );
    expect(screen.getByText(/^표본 보류 · 고유 조회자 214명/)).toBeInTheDocument();
  });

  it('표본이 충분하면 안내가 없고 비교 줄을 그대로 보인다', () => {
    renderInRouter(<DemandDashboard {...propsFor(MOCK_COMPANY_PRODUCTS[0])} />);
    expect(screen.queryByText(/^표본 보류/)).not.toBeInTheDocument();
    expect(card('가상 구매자').getByText('−8명')).toBeInTheDocument();
    expect(card('가상 구매자').queryByText(/수집 \d+일째/)).not.toBeInTheDocument();
  });
});
