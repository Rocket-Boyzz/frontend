import { fireEvent, screen, within } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { renderInRouter } from '../../test/renderInRouter';
import { DEFAULT_PERIOD_ID, periodOptions } from './dashboardPeriods';
import {
  MOCK_COMPANY_PRODUCTS,
  MOCK_HELD_PRODUCT,
  MOCK_NO_DATA_PRODUCT,
  MOCK_TODAY,
  mockEmptyPeriodMetrics,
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
      screen.getByText(
        '소비자가 장보기에서 상품을 보고 상세를 열면 지표가 쌓이기 시작해요. 조회자 30명부터 ‘표본 적음’으로 참고 판정, 100명부터 판정할 수 있어요.',
      ),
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

describe('ROC-181 고른 기간 반응 없음(Figma 399:4055)', () => {
  /** 10/05 진열 상품에서 최근 1주(10/19~10/25)만 골랐는데 그 기간 반응이 0이다 */
  function partialProps(onPeriodChange: (periodId: string) => void = () => {}) {
    const props = propsFor(MOCK_COMPANY_PRODUCTS[0]);
    const lastWeek = props.periods[props.periods.length - 1];
    return {
      ...props,
      selectedPeriodId: lastWeek.id,
      onPeriodChange,
      metrics: mockEmptyPeriodMetrics(MOCK_COMPANY_PRODUCTS[0].id, lastWeek, 'week'),
    };
  }

  it('진열일 이후부터 고른 기간에 반응이 없으면 고른 기간 기준 안내·일수·조회자 수를 보인다', () => {
    renderInRouter(<DemandDashboard {...partialProps()} />);

    expect(
      screen.getByRole('heading', { name: '고른 기간에 수집된 반응이 없습니다.' }),
    ).toBeInTheDocument();
    expect(screen.getByText('고른 기간 7일 · 조회자 0명')).toBeInTheDocument();
    expect(screen.queryByText('아직 수집된 반응이 없습니다.')).not.toBeInTheDocument();
    expect(screen.queryByText(/수집 시작/)).not.toBeInTheDocument();
    expect(screen.queryByRole('link', { name: '상품·진열 요청 보기' })).not.toBeInTheDocument();
    expect(screen.queryByRole('group', { name: '가상 구매 전환율' })).not.toBeInTheDocument();
  });

  it('"전체 기간 보기"를 누르면 기간 선택을 운영 기간 전체로 되돌린다', () => {
    const onPeriodChange = vi.fn();
    renderInRouter(<DemandDashboard {...partialProps(onPeriodChange)} />);

    fireEvent.click(screen.getByRole('button', { name: '전체 기간 보기' }));
    expect(onPeriodChange).toHaveBeenCalledWith(DEFAULT_PERIOD_ID);
  });

  it('"전체 기간 보기"를 누르면 빈 상태 박스가 사라져도 포커스가 기간 선택으로 간다', () => {
    renderInRouter(<DemandDashboard {...partialProps()} />);

    fireEvent.click(screen.getByRole('button', { name: '전체 기간 보기' }));
    expect(screen.getByLabelText('기간')).toHaveFocus();
  });

  it('진열일부터 고른 기간이면 지금 안내("아직 수집된 반응이 없습니다.")를 그대로 보인다', () => {
    renderInRouter(<DemandDashboard {...propsFor(MOCK_NO_DATA_PRODUCT)} />);
    expect(
      screen.getByRole('heading', { name: '아직 수집된 반응이 없습니다.' }),
    ).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: '전체 기간 보기' })).not.toBeInTheDocument();
  });
});

describe('ROC-57 표본 부족·판정 보류(Figma 122:2433)', () => {
  it('고유 조회자 30명 미만이면 판정 보류 안내를 카드 위에 보인다', () => {
    renderInRouter(<DemandDashboard {...propsFor(MOCK_HELD_PRODUCT)} />);
    expect(
      screen.getByText(
        '표본 보류 · 고른 기간의 고유 조회자 23명(30명 미만). 결과는 참고만 하고, AI 인사이트는 표본이 적다는 표시와 함께 만들어요.',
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

  it('운영 기간 일부(진열일 이후)를 고르면 비교 줄 자리에 "고른 기간 N일"을 보인다', () => {
    const props = propsFor(MOCK_HELD_PRODUCT);
    const metrics = props.metrics!;
    renderInRouter(
      <DemandDashboard
        {...props}
        metrics={{ ...metrics, range: { ...metrics.range, from: '2026-10-22', to: '2026-10-25' } }}
      />,
    );
    expect(card('가상 구매자').getByText('고른 기간 4일')).toBeInTheDocument();
    expect(card('가상 구매자').queryByText(/수집 \d+일째/)).not.toBeInTheDocument();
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
    expect(screen.getByText(/^표본 보류 · 고른 기간의 고유 조회자 214명/)).toBeInTheDocument();
  });

  it('표본이 충분하면 안내가 없고 비교 줄을 그대로 보인다', () => {
    renderInRouter(<DemandDashboard {...propsFor(MOCK_COMPANY_PRODUCTS[0])} />);
    expect(screen.queryByText(/^표본 보류/)).not.toBeInTheDocument();
    expect(card('가상 구매자').getByText('−8명')).toBeInTheDocument();
    expect(card('가상 구매자').queryByText(/수집 \d+일째/)).not.toBeInTheDocument();
  });
});

describe('ROC-57 수집 기준 캡션(FR-038, Figma 378:3893~378:3903)', () => {
  const CAPTION = (date: string) =>
    `수집 기준: 로그인한 소비자의 상세 조회·가상 구매 · ${date} 진열부터 수집`;
  /** 캡션 문단. 진열일 부분이 따로 묶여 있어 문단 전체 글자로 찾는다. */
  const captionOf = (text: string) =>
    screen.getByText((_, element) => element?.tagName === 'P' && element.textContent === text);

  it.each([
    ['정상', MOCK_COMPANY_PRODUCTS[0], '2026-10-05'],
    ['판정 보류', MOCK_HELD_PRODUCT, '2026-10-20'],
    ['수집 데이터 없음', MOCK_NO_DATA_PRODUCT, '2026-10-24'],
  ])('%s 상태에서 상품·기간 선택 줄 바로 아래에 보인다', (_state, product, date) => {
    renderInRouter(<DemandDashboard {...propsFor(product)} />);
    const caption = captionOf(CAPTION(date));
    expect(caption).toHaveClass('text-caption', 'text-cap');
    // 상품·기간 선택 줄과 한 묶음(간격 8)이다
    expect(caption.parentElement).toHaveClass('gap-2');
    expect(caption.parentElement).toContainElement(screen.getByLabelText('기간'));
  });

  it('일별에서도 보인다', () => {
    const props = propsFor(MOCK_COMPANY_PRODUCTS[0]);
    renderInRouter(
      <DemandDashboard
        {...props}
        unit="day"
        metrics={mockProductMetrics(MOCK_COMPANY_PRODUCTS[0].id, props.periods[0], 'day')}
      />,
    );
    expect(captionOf(CAPTION('2026-10-05'))).toBeInTheDocument();
  });

  it('진열일 부분은 끊기지 않아, 좁은 화면에서는 "… 가상 구매 ·" 뒤에서 줄이 바뀐다(Figma 378:3901)', () => {
    renderInRouter(<DemandDashboard {...propsFor(MOCK_COMPANY_PRODUCTS[0])} />);
    expect(screen.getByText('2026-10-05 진열부터 수집')).toHaveClass('whitespace-nowrap');
  });

  it('처음 불러오는 중에는 캡션 자리 자리표시가 있다(Figma 378:3903)', () => {
    renderInRouter(
      <DemandDashboard {...propsFor(MOCK_COMPANY_PRODUCTS[0])} metrics={undefined} isLoading />,
    );
    expect(screen.getByTestId('collection-basis-skeleton')).toBeInTheDocument();
  });
});
