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
    expect(plot().getByText('테스트 100g당 942원 (+8.3%)')).toBeInTheDocument();
    expect(plot().getByText('중앙값 870원')).toBeInTheDocument();
    expect(plot().getByText('25% 760원')).toBeInTheDocument();
    expect(plot().getByText('75% 1,010원')).toBeInTheDocument();
    expect(screen.getByText('테스트 가격은 25~75% 구간 안이에요.')).toBeInTheDocument();
  });

  it('점·세로선은 Figma 위치(점 가운데 357.02px, 세로선 239.52px, 띠 60px부터 408px)에 놓인다', () => {
    render(<PricePositionPanel metrics={withPosition({})} />);

    expect(leftPx('price-dot')).toBeCloseTo(357.02, 1);
    expect(leftPx('price-median')).toBeCloseTo(239.52, 1);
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
    expect(plot().getByText('테스트 942원 (+8.3%)')).toBeInTheDocument();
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
        metrics={withPosition({ diffRate: -0.46, unitPrice: 470, medianPrice: 870 })}
      />,
    );

    expect(plot().getByText('테스트 100g당 470원 (−46.0%) · 25% 값 미만')).toBeInTheDocument();
    expect(leftPx('price-dot')).toBeGreaterThanOrEqual(0);
    expect(leftPx('price-dot')).toBeLessThan(60);
    expect(screen.getByText('테스트 가격은 25% 값보다 낮아요.')).toBeInTheDocument();
  });

  it('75% 값 초과면 점이 그림 안에 머물고 글에 "75% 값 초과"가 붙는다', () => {
    render(
      <PricePositionPanel
        metrics={withPosition({ diffRate: 2, unitPrice: 2610, medianPrice: 870 })}
      />,
    );

    expect(plot().getByText('테스트 100g당 2,610원 (+200.0%) · 75% 값 초과')).toBeInTheDocument();
    expect(leftPx('price-dot')).toBeLessThanOrEqual(526);
    expect(leftPx('price-dot')).toBeGreaterThan(468);
    expect(screen.getByText('테스트 가격은 75% 값보다 높아요.')).toBeInTheDocument();
  });

  it('25%와 75% 값이 같아도 깨지지 않는다', () => {
    render(
      <PricePositionPanel
        metrics={withPosition({
          p25Price: 870,
          p75Price: 870,
          medianPrice: 870,
          unitPrice: 870,
          diffRate: 0,
        })}
      />,
    );
    expect(plot().getByText('테스트 100g당 870원 (±0.0%)')).toBeInTheDocument();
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

// TC 시나리오 없음: ROC-274 — 좁은 화면(320)에서 테스트 가격 글이 그림 밖으로 잘리지 않게 xl 미만에서만 폭 제한·줄바꿈·밀어 맞추기를 한다
describe('ROC-274 가격 위치 패널: 좁은 화면에서 글이 그림 안에 머문다', () => {
  const LABEL = '테스트 100g당 942원 (+8.3%)';

  it('xl 미만은 글 폭을 그림 안으로 제한해 줄바꿈을 허용하고, xl 이상은 Figma처럼 한 줄·가운데 맞춤 그대로다', () => {
    render(<PricePositionPanel metrics={withPosition({})} />);
    const label = plot().getByText(LABEL);

    expect(label).toHaveClass('whitespace-nowrap', 'xl:-translate-x-1/2');
    expect(label).toHaveClass('max-xl:w-max', 'max-xl:max-w-full', 'max-xl:whitespace-normal');
    // 아래 끝 고정이라 두 줄이 되면 위로 자란다(그림 위쪽은 넘쳐 보이게 둔다).
    expect(label).toHaveClass('max-xl:bottom-20', 'max-xl:top-auto');
    expect(screen.getByTestId('price-plot')).toHaveClass(
      'overflow-clip',
      'max-xl:overflow-y-visible',
    );
  });

  it('가운데 맞춤 글은 점 위치(0~1)만큼 왼쪽으로 밀어 가장자리 안에 둔다', () => {
    render(<PricePositionPanel metrics={withPosition({})} />);
    const label = plot().getByText(LABEL);

    expect(label.className).toContain('max-xl:-translate-x-[calc(var(--label-slide)*100%)]');
    // Figma 값: 띠 위치 (942−760)/(1010−760)=0.728 → 그림 위치 357.02/526(위 점 위치 테스트와 같은 값)
    expect(Number.parseFloat(label.style.getPropertyValue('--label-slide'))).toBeCloseTo(
      357.02 / 526,
      3,
    );
  });

  it('가장자리 맞춤(start·end)은 밀지 않고 그 쪽 끝에 붙인다', () => {
    render(
      <PricePositionPanel
        metrics={withPosition({ diffRate: 2, unitPrice: 2610, medianPrice: 870 })}
      />,
    );
    const label = plot().getByText('테스트 100g당 2,610원 (+200.0%) · 75% 값 초과');

    expect(label).toHaveClass('right-0');
    expect(label.className).not.toContain('--label-slide');
  });
});
