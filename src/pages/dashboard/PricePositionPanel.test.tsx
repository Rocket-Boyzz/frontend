import { render, screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import {
  MOCK_COMPANY_PRODUCTS,
  MOCK_DASHBOARD_PERIODS,
  mockProductMetrics,
} from './dashboardMocks';
import type { ProductMetrics, ProposedDashboardMetrics } from './dashboardTypes';
import { PRICE_POSITION_UNAVAILABLE, PricePositionPanel } from './PricePositionPanel';

/*
 * ROC-200 SCR-023 테스트 가격의 카테고리 안 위치(Figma 117:2189). 값은 모두 100g(ml)당 원이다.
 * TC 시나리오 없음: ROC-200 — 25~75% 띠·중앙값·테스트 가격을 100g당 글자로 보이고 띠 밖·값 없음을 깨지 않고 그린다
 */

const [FIRST] = MOCK_COMPANY_PRODUCTS;
const [ALL] = MOCK_DASHBOARD_PERIODS;

type Position = NonNullable<ProposedDashboardMetrics['pricePosition']>;

function withPosition(change: Partial<Position> | null): ProductMetrics {
  const metrics = mockProductMetrics(FIRST.id, ALL, 'week')!;
  const proposed: ProposedDashboardMetrics = { ...metrics.proposed };
  if (change === null) delete proposed.pricePosition;
  else proposed.pricePosition = { ...proposed.pricePosition!, ...change };
  return { ...metrics, proposed };
}

function plot() {
  return within(screen.getByTestId('price-plot'));
}

function leftPx(testId: string): number {
  const element = screen.getByTestId(testId);
  return (Number.parseFloat(element.style.left) / 100) * 526;
}

describe('ROC-200 가격 위치 패널: 정상', () => {
  it('Figma 값으로 제목·설명·테스트 가격·중앙값·25%·75%를 글자로 보인다', () => {
    render(<PricePositionPanel metrics={withPosition({})} />);

    expect(
      screen.getByRole('region', { name: '테스트 가격의 카테고리 안 위치' }),
    ).toBeInTheDocument();
    expect(
      screen.getByText(
        /띠는 비빔면 100g당 가격의 가운데 50% 구간입니다\. 왼쪽 끝은 25% 값, 오른쪽 끝은 75% 값, 세로선은 중앙값\. 적정가가 아니라 위치만 보여 줍니다\./,
      ),
    ).toBeInTheDocument();
    expect(plot().getByText('테스트 100g당 4,900원 (+9.4%)')).toBeInTheDocument();
    expect(plot().getByText('중앙값 4,480원')).toBeInTheDocument();
    expect(plot().getByText('25% 3,900원')).toBeInTheDocument();
    expect(plot().getByText('75% 5,200원')).toBeInTheDocument();
    expect(screen.getByText('테스트 가격은 25~75% 구간 안이에요.')).toBeInTheDocument();
  });

  it('점·세로선은 Figma 위치(점 가운데 373.85px, 세로선 242.03px, 띠 60px부터 408px)에 놓인다', () => {
    render(<PricePositionPanel metrics={withPosition({})} />);

    expect(leftPx('price-dot')).toBeCloseTo(373.85, 1);
    expect(leftPx('price-median')).toBeCloseTo(242.03, 1);
    expect(leftPx('price-range')).toBeCloseTo(60, 1);
    expect(
      (Number.parseFloat(screen.getByTestId('price-range').style.width) / 100) * 526,
    ).toBeCloseTo(408, 1);
  });

  it('ml 카테고리는 100ml당으로 보이고 중앙값보다 싼 음수 차이도 부호와 함께 보인다', () => {
    render(
      <PricePositionPanel
        metrics={withPosition({
          diffRate: -0.35,
          medianPrice: 12480,
          p25Price: 9900,
          p75Price: 15200,
          unitPrice: 8112,
          amountUnit: 'ml',
        })}
      />,
    );
    expect(plot().getByText('테스트 100ml당 8,112원 (−35.0%) · 25% 값 미만')).toBeInTheDocument();
    expect(screen.getByText(/띠는 비빔면 100ml당 가격의/)).toBeInTheDocument();
  });

  it('단위가 응답에 없으면 100g당을 붙이지 않는다', () => {
    const metrics = withPosition({});
    delete metrics.proposed!.pricePosition!.amountUnit;
    render(<PricePositionPanel metrics={metrics} />);
    expect(plot().getByText('테스트 4,900원 (+9.4%)')).toBeInTheDocument();
    expect(screen.getByText(/띠는 비빔면 가격의 가운데 50% 구간/)).toBeInTheDocument();
  });

  it('카테고리 이름이 없으면(categoryBaseline 없음) "같은 소분류"로 말한다', () => {
    const metrics = withPosition({});
    delete metrics.proposed!.categoryBaseline;
    render(<PricePositionPanel metrics={metrics} />);
    expect(screen.getByText(/띠는 같은 소분류 100g당 가격의 가운데 50% 구간/)).toBeInTheDocument();
  });
});

describe('ROC-200 가격 위치 패널: 띠 밖 테스트 가격', () => {
  it('25% 값 미만이면 점이 그림 안에 머물고 글에 "25% 값 미만"이 붙는다', () => {
    render(
      <PricePositionPanel
        metrics={withPosition({ diffRate: -0.46, unitPrice: 2400, medianPrice: 4480 })}
      />,
    );

    expect(plot().getByText('테스트 100g당 2,400원 (−46.0%) · 25% 값 미만')).toBeInTheDocument();
    expect(leftPx('price-dot')).toBeGreaterThanOrEqual(0);
    expect(leftPx('price-dot')).toBeLessThan(60);
    expect(screen.getByText('테스트 가격은 25% 값보다 낮아요.')).toBeInTheDocument();
  });

  it('75% 값 초과면 점이 그림 안에 머물고 글에 "75% 값 초과"가 붙는다', () => {
    render(
      <PricePositionPanel
        metrics={withPosition({ diffRate: 2, unitPrice: 13440, medianPrice: 4480 })}
      />,
    );

    expect(plot().getByText('테스트 100g당 13,440원 (+200.0%) · 75% 값 초과')).toBeInTheDocument();
    expect(leftPx('price-dot')).toBeLessThanOrEqual(526);
    expect(leftPx('price-dot')).toBeGreaterThan(468);
    expect(screen.getByText('테스트 가격은 75% 값보다 높아요.')).toBeInTheDocument();
  });

  it('25%와 75% 값이 같아도 깨지지 않는다', () => {
    render(
      <PricePositionPanel
        metrics={withPosition({
          p25Price: 4480,
          p75Price: 4480,
          medianPrice: 4480,
          unitPrice: 4480,
          diffRate: 0,
        })}
      />,
    );
    expect(plot().getByText('테스트 100g당 4,480원 (±0.0%)')).toBeInTheDocument();
    expect(Number.isFinite(leftPx('price-dot'))).toBe(true);
  });
});

describe('ROC-200 가격 위치 패널: 값이 없을 때', () => {
  it('pricePosition이 없으면 이유를 안내하고 그림은 그리지 않는다', () => {
    render(<PricePositionPanel metrics={withPosition(null)} />);

    expect(
      screen.getByRole('region', { name: '테스트 가격의 카테고리 안 위치' }),
    ).toBeInTheDocument();
    expect(screen.getByTestId('price-position-unavailable')).toHaveTextContent(
      PRICE_POSITION_UNAVAILABLE,
    );
    expect(PRICE_POSITION_UNAVAILABLE).toMatch(/중량/);
    expect(PRICE_POSITION_UNAVAILABLE).toMatch(/기존 상품이 적어/);
    expect(screen.queryByTestId('price-plot')).not.toBeInTheDocument();
  });
});
