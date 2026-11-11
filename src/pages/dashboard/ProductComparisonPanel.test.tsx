import { render, screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import {
  MOCK_COMPANY_PRODUCTS,
  MOCK_DASHBOARD_PERIODS,
  mockProductMetrics,
} from './dashboardMocks';
import type { ProductMetrics, ProposedDashboardMetrics } from './dashboardTypes';
import { ProductComparisonPanel } from './ProductComparisonPanel';

/*
 * ROC-59 SCR-023 상품 간 비교 · 같은 카테고리(Figma 117:2049 · 모바일 123:2494, FR-037·FR-038).
 * 막대 길이는 Figma 값(이 상품 33.2%가 트랙의 83%, 즉 0~40% 축)과 맞춘다.
 */

const [FIRST] = MOCK_COMPANY_PRODUCTS;
const [ALL] = MOCK_DASHBOARD_PERIODS;

type Baseline = NonNullable<ProposedDashboardMetrics['categoryBaseline']>;

function baseMetrics(): ProductMetrics {
  return mockProductMetrics(FIRST.id, ALL, 'week')!;
}

function withBaseline(change: Partial<Baseline> | null, core?: Partial<ProductMetrics['core']>) {
  const metrics = baseMetrics();
  const proposed: ProposedDashboardMetrics = { ...metrics.proposed };
  if (change === null) delete proposed.categoryBaseline;
  else proposed.categoryBaseline = { ...proposed.categoryBaseline!, ...change };
  return { ...metrics, core: { ...metrics.core, ...core }, proposed };
}

function panel() {
  return within(screen.getByRole('region', { name: /^상품 간 비교/ }));
}

function row(key: 'self' | 'test' | 'existing') {
  const element = screen
    .getByRole('region', { name: /^상품 간 비교/ })
    .querySelector(`[data-row="${key}"]`);
  if (!element) throw new Error(`${key} 줄 없음`);
  return within(element as HTMLElement);
}

function fillOf(key: 'self' | 'test' | 'existing') {
  return screen
    .getByRole('region', { name: /^상품 간 비교/ })
    .querySelector(`[data-row="${key}"] [data-testid="comparison-fill"]`) as HTMLElement | null;
}

describe('ROC-59 상품 간 비교 패널: 정상', () => {
  it('이 상품 / 다른 테스트 상품 평균 / 기존 상품 평균 세 줄을 순서대로 그린다', () => {
    render(<ProductComparisonPanel metrics={baseMetrics()} />);

    expect(screen.getAllByText('상품 간 비교 · 같은 카테고리').length).toBeGreaterThan(0);
    const labels = [...screen.getByRole('region').querySelectorAll('[data-row]')].map((item) =>
      item.getAttribute('data-row'),
    );
    expect(labels).toEqual(['self', 'test', 'existing']);
    expect(row('self').getByText('이 상품')).toBeInTheDocument();
    expect(row('test').getByText('다른 테스트 상품 평균')).toBeInTheDocument();
    expect(row('existing').getByText('기존 상품 평균')).toBeInTheDocument();
    expect(
      screen.getByText(
        '가상 구매 전환율(조회자 중 가상 구매자). 평균은 전체 구매자 ÷ 전체 조회자입니다.',
      ),
    ).toBeInTheDocument();
  });

  it('값은 서버 값 그대로: 전환율·조회자 수·세 줄 모두의 95% 구간(Figma 117:2058·117:2066·117:2073)', () => {
    render(<ProductComparisonPanel metrics={baseMetrics()} />);

    expect(row('self').getByText('33.2%')).toBeInTheDocument();
    expect(row('self').getByText('조회자 214명 · 27.2~39.7%')).toBeInTheDocument();
    expect(row('test').getByText('23.9%')).toBeInTheDocument();
    expect(row('test').getByText('조회자 402명 · 20.0~28.3%')).toBeInTheDocument();
    expect(row('existing').getByText('22.0%')).toBeInTheDocument();
    expect(row('existing').getByText('조회자 640명 · 19.0~25.4%')).toBeInTheDocument();
  });

  it('모바일 머리글에는 평균 구간을 그리지 않는다(Figma 123:2494는 "23.9% · 402명"까지다)', () => {
    render(<ProductComparisonPanel metrics={baseMetrics()} />);

    expect(row('test').getByText('23.9% · 402명')).toBeInTheDocument();
    expect(row('existing').getByText('22.0% · 640명')).toBeInTheDocument();
  });

  it('상품 개수 "(N개)"와 개수 대체 문구는 그리지 않는다(backend ADR·공통 ADR-050, frontend ADR 2026-11-05)', () => {
    render(<ProductComparisonPanel metrics={baseMetrics()} />);

    expect(screen.queryByText(/\d+개/)).not.toBeInTheDocument();
    expect(screen.queryByText(/상품 수|기업 수|N개/)).not.toBeInTheDocument();
  });

  it('모바일 머리글 값은 "33.2% · 214명"이고 다른 테스트 평균은 짧은 이름이다(Figma 123:2499·123:2502)', () => {
    render(<ProductComparisonPanel metrics={baseMetrics()} />);

    expect(row('self').getByText('33.2% · 214명')).toBeInTheDocument();
    expect(row('test').getByText('다른 테스트 평균')).toBeInTheDocument();
    expect(row('test').getByText('23.9% · 402명')).toBeInTheDocument();
    expect(row('existing').getByText('22.0% · 640명')).toBeInTheDocument();
  });

  it('막대 길이는 0~40% 축(Figma: 33.2%→83%, 23.9%→59.75%·22.0%→55%, 같은 축)이고 색은 이 상품 point·평균 primary다', () => {
    render(<ProductComparisonPanel metrics={baseMetrics()} />);

    expect(fillOf('self')).toHaveStyle({ width: '83%' });
    expect(fillOf('test')).toHaveStyle({ width: '59.75%' });
    expect(fillOf('existing')).toHaveStyle({ width: '55%' });
    expect(fillOf('self')).toHaveClass('bg-chart-highlight');
    expect(fillOf('test')).toHaveClass('bg-chart-main');
    expect(fillOf('existing')).toHaveClass('bg-chart-main');
  });
});

describe('ROC-59 상품 간 비교 패널: 값이 없거나 적은 상태', () => {
  it('categoryBaseline이 없으면(카테고리 없음·세부 카테고리 아님·기간이 운영 기간 밖) 패널을 그리지 않는다', () => {
    render(<ProductComparisonPanel metrics={withBaseline(null)} />);

    expect(screen.queryByRole('region')).not.toBeInTheDocument();
    expect(screen.queryByText(/상품 간 비교/)).not.toBeInTheDocument();
  });

  it('다른 기업이 적어 testProducts가 null이면 그 줄은 "-"·"비교 대상 없음"이고 막대 없이 빈 트랙이다(이유·기업 수는 밝히지 않는다)', () => {
    render(<ProductComparisonPanel metrics={withBaseline({ testProducts: null })} />);

    expect(row('test').getByText('-')).toBeInTheDocument();
    expect(row('test').getByText('비교 대상 없음')).toBeInTheDocument();
    expect(fillOf('test')).toBeNull();
    expect(row('existing').getByText('22.0%')).toBeInTheDocument();
    expect(screen.queryByText(/기업|2곳/)).not.toBeInTheDocument();
  });

  it('비교할 기존 상품이 없으면(평균 null, 조회자 0, 소표본) 기존 상품 평균 줄이 "-"·"비교 대상 없음"이고 이 상품 줄은 그대로다', () => {
    render(
      <ProductComparisonPanel
        metrics={withBaseline({
          conversionRate: null,
          uniqueViewers: 0,
          smallSample: true,
          ratio: null,
          judgement: { code: 'insufficient', tone: 'neutral', label: '판정 보류' },
          testProducts: null,
        })}
      />,
    );

    expect(row('existing').getByText('-')).toBeInTheDocument();
    expect(row('existing').getByText('비교 대상 없음')).toBeInTheDocument();
    expect(row('existing').getByText('- · 비교 대상 없음')).toBeInTheDocument();
    expect(fillOf('existing')).toBeNull();
    expect(row('self').getByText('33.2%')).toBeInTheDocument();
    expect(fillOf('self')).toHaveStyle({ width: '83%' });
    expect(screen.queryByText(/NaN|Infinity/)).not.toBeInTheDocument();
  });

  it('기존 상품 조회자가 30명 미만(소표본)이면 값은 그대로 보이고 "표본 적음"을 붙이며 막대를 흐리게 둔다(FR-038)', () => {
    render(
      <ProductComparisonPanel
        metrics={withBaseline({ conversionRate: 0.5, uniqueViewers: 12, smallSample: true })}
      />,
    );

    expect(row('existing').getByText('50.0%')).toBeInTheDocument();
    expect(row('existing').getByText('조회자 12명 · 19.0~25.4% · 표본 적음')).toBeInTheDocument();
    expect(row('existing').getByText('50.0% · 12명 · 표본 적음')).toBeInTheDocument();
    expect(fillOf('existing')).toHaveClass('bg-chart-muted');
    expect(fillOf('self')).toHaveClass('bg-chart-highlight');
  });

  it('이 상품 조회자가 30명 미만이면 이 상품 줄에 "표본 적음"을 붙이고 구간 대신 보인다', () => {
    render(
      <ProductComparisonPanel
        metrics={withBaseline({}, { uniqueViewers: 23, smallSample: true })}
      />,
    );

    expect(row('self').getByText('조회자 23명 · 표본 적음')).toBeInTheDocument();
    expect(fillOf('self')).toHaveClass('bg-chart-muted');
    expect(panel().queryByText(/27\.2~39\.7%/)).not.toBeInTheDocument();
  });

  it('다른 테스트 상품 평균이 소표본이어도 값과 표본 적음을 보인다', () => {
    render(
      <ProductComparisonPanel
        metrics={withBaseline({
          testProducts: { conversionRate: 0.3, uniqueViewers: 8, smallSample: true },
        })}
      />,
    );

    expect(row('test').getByText('조회자 8명 · 표본 적음')).toBeInTheDocument();
  });
});

describe('ROC-59 상품 간 비교 패널: 평균 줄 95% 구간(ROC-205)', () => {
  it('평균 구간이 없으면(null·키 없음) 구간만 빼고 전환율·조회자 수·막대는 그대로 그린다(값을 추측해 채우지 않는다)', () => {
    const { testProducts } = baseMetrics().proposed!.categoryBaseline!;
    render(
      <ProductComparisonPanel
        metrics={withBaseline({
          conversionInterval: undefined,
          testProducts: { ...testProducts!, conversionInterval: undefined },
        })}
      />,
    );

    expect(row('test').getByText('23.9%')).toBeInTheDocument();
    expect(row('test').getByText('조회자 402명')).toBeInTheDocument();
    expect(row('existing').getByText('22.0%')).toBeInTheDocument();
    expect(row('existing').getByText('조회자 640명')).toBeInTheDocument();
    expect(fillOf('test')).toHaveStyle({ width: '59.75%' });
    expect(fillOf('existing')).toHaveStyle({ width: '55%' });
    // 이 상품 줄 구간은 그대로다.
    expect(row('self').getByText('조회자 214명 · 27.2~39.7%')).toBeInTheDocument();
    expect(row('test').queryByText(/~/)).not.toBeInTheDocument();
    expect(row('existing').queryByText(/~/)).not.toBeInTheDocument();
  });

  it('두 평균 중 한쪽 구간만 없어도 있는 줄은 구간을 그린다', () => {
    const { testProducts } = baseMetrics().proposed!.categoryBaseline!;
    render(
      <ProductComparisonPanel
        metrics={withBaseline({
          testProducts: { ...testProducts!, conversionInterval: undefined },
        })}
      />,
    );

    expect(row('test').getByText('조회자 402명')).toBeInTheDocument();
    expect(row('existing').getByText('조회자 640명 · 19.0~25.4%')).toBeInTheDocument();
  });

  it('평균이 소표본이어도 서버가 준 구간을 보이고 "표본 적음"을 뒤에 붙인다(사용자 결정 2026-11-05, 이 상품 줄은 그대로 구간 대신 표본 적음)', () => {
    render(
      <ProductComparisonPanel
        metrics={withBaseline({
          conversionRate: 0.5,
          uniqueViewers: 12,
          smallSample: true,
          conversionInterval: { lower: 0.25, upper: 0.75 },
          testProducts: {
            conversionRate: 0.3,
            uniqueViewers: 8,
            smallSample: true,
            conversionInterval: { lower: 0.1, upper: 0.6 },
          },
        })}
      />,
    );

    expect(row('existing').getByText('조회자 12명 · 25.0~75.0% · 표본 적음')).toBeInTheDocument();
    expect(row('test').getByText('조회자 8명 · 10.0~60.0% · 표본 적음')).toBeInTheDocument();
    // 모바일 머리글은 Figma에 구간이 없어 그대로다.
    expect(row('existing').getByText('50.0% · 12명 · 표본 적음')).toBeInTheDocument();
    expect(fillOf('existing')).toHaveClass('bg-chart-muted');
    expect(fillOf('test')).toHaveClass('bg-chart-muted');
  });

  it('소표본 평균 줄의 구간이 없으면(null) 구간만 빠진 "조회자 8명 · 표본 적음"이다', () => {
    render(
      <ProductComparisonPanel
        metrics={withBaseline({
          testProducts: { conversionRate: 0.3, uniqueViewers: 8, smallSample: true },
        })}
      />,
    );

    expect(row('test').getByText('조회자 8명 · 표본 적음')).toBeInTheDocument();
  });

  it('이 상품 줄은 소표본이면 구간이 와도 구간 대신 "표본 적음"이다(평균 줄만 규칙이 다르다)', () => {
    render(
      <ProductComparisonPanel
        metrics={withBaseline({}, { uniqueViewers: 23, smallSample: true })}
      />,
    );

    expect(row('self').getByText('조회자 23명 · 표본 적음')).toBeInTheDocument();
    expect(row('self').queryByText(/~/)).not.toBeInTheDocument();
  });

  it('비교할 값이 없는 줄(평균 null)은 구간이 있어도 "비교 대상 없음"만 그린다', () => {
    render(<ProductComparisonPanel metrics={withBaseline({ testProducts: null })} />);

    expect(row('test').getByText('비교 대상 없음')).toBeInTheDocument();
    expect(row('test').queryByText(/~/)).not.toBeInTheDocument();
  });
});

describe('ROC-59 상품 간 비교 패널: 전환율이 1(100%)을 넘을 때', () => {
  it('평균이 150%여도 축을 0~1로 고정하지 않고 막대가 트랙을 넘지 않는다', () => {
    render(
      <ProductComparisonPanel
        metrics={withBaseline({
          conversionRate: 1.5,
          testProducts: { conversionRate: 2, uniqueViewers: 40, smallSample: false },
        })}
      />,
    );

    expect(row('existing').getByText('150.0%')).toBeInTheDocument();
    expect(row('test').getByText('200.0%')).toBeInTheDocument();
    // 축 끝은 200%(0.5 단위로 올림)
    expect(fillOf('test')).toHaveStyle({ width: '100%' });
    expect(fillOf('existing')).toHaveStyle({ width: '75%' });
    expect(fillOf('self')).toHaveStyle({ width: '16.6%' });
  });
});

describe('ROC-59 상품 간 비교 패널: 글자 줄 처리·굵기·색 일관성(reviewer 지적)', () => {
  it('데스크톱 값은 줄바꿈 없이 한 줄이고(whitespace-nowrap, flex-wrap 없음) 세 줄이 같은 열을 나눠 쓴다', () => {
    render(<ProductComparisonPanel metrics={baseMetrics()} />);

    const value = row('self').getByText('조회자 214명 · 27.2~39.7%').parentElement as HTMLElement;
    expect(value).toHaveClass('whitespace-nowrap');
    expect(value).not.toHaveClass('flex-wrap');
    const list = screen.getByRole('list');
    expect(list).toHaveClass('xl:grid-cols-[150px_minmax(0,1fr)_auto]');
    for (const key of ['self', 'test', 'existing'] as const) {
      expect(
        row(key)
          .getByText(/^조회자 /)
          .closest('li'),
      ).toHaveClass('xl:grid-cols-subgrid');
    }
  });

  it('"표본 적음"·"비교 대상 없음"이 붙은 값도 줄바꿈 없는 한 줄이다', () => {
    render(
      <ProductComparisonPanel
        metrics={withBaseline(
          { smallSample: true, uniqueViewers: 12, testProducts: null },
          { uniqueViewers: 23, smallSample: true },
        )}
      />,
    );

    for (const text of [
      '조회자 23명 · 표본 적음',
      '비교 대상 없음',
      '조회자 12명 · 19.0~25.4% · 표본 적음',
    ]) {
      expect(screen.getByText(text).parentElement).toHaveClass('whitespace-nowrap');
    }
  });

  it('"이 상품" 레이블은 모바일 Regular, xl 이상에서만 Bold이고 평균 레이블은 늘 Regular다(Figma 123:2498)', () => {
    render(<ProductComparisonPanel metrics={baseMetrics()} />);

    const self = row('self').getByText('이 상품');
    expect(self).toHaveClass('text-body-sm', 'xl:text-body-sm-strong');
    expect(self).not.toHaveClass('text-body-sm-strong');
    expect(row('existing').getByText('기존 상품 평균')).not.toHaveClass('xl:text-body-sm-strong');
  });

  it('모바일 머리글 값 래퍼도 13px(text-body-sm)라 줄 높이가 19.5px다(Figma 123:2498~2499)', () => {
    render(<ProductComparisonPanel metrics={baseMetrics()} />);

    const mobileValue = row('self').getByText('33.2% · 214명');
    expect(mobileValue).toHaveClass('text-body-sm-strong');
    expect(mobileValue.parentElement).toHaveClass('text-body-sm');
  });

  it('ROC-276: 막대는 트랙과 채움 모두 끝이 둥근 알약(rounded-full)이다(Figma 117:2029 트랙 999·채움 5px, 123:2457 트랙 8px)', () => {
    render(<ProductComparisonPanel metrics={baseMetrics()} />);

    expect(fillOf('self')).toHaveClass('rounded-full');
    expect(fillOf('self')).not.toHaveClass('rounded-bar');
    expect(fillOf('self')?.parentElement).toHaveClass('rounded-full');
  });

  it('값이 없는 "비교 대상 없음" 줄은 소표본 표시(smallSample true)와 상관없이 같은 글자색이고, 흐림은 값이 있는 소표본 줄에만 준다', () => {
    const { unmount } = render(
      <ProductComparisonPanel
        metrics={withBaseline({
          conversionRate: null,
          uniqueViewers: 0,
          smallSample: true,
          ratio: null,
          testProducts: null,
        })}
      />,
    );
    const rowOf = (key: string) =>
      screen.getByRole('region').querySelector(`[data-row="${key}"]`) as HTMLElement;
    // 기존 평균(null, smallSample true)과 다른 테스트 평균(null)이 같은 스타일이다.
    expect(rowOf('existing')).toHaveClass('text-fg');
    expect(rowOf('test')).toHaveClass('text-fg');
    expect(rowOf('existing')).not.toHaveClass('text-cap');
    unmount();

    render(
      <ProductComparisonPanel
        metrics={withBaseline({ conversionRate: 0.5, uniqueViewers: 12, smallSample: true })}
      />,
    );
    expect(rowOf('existing')).toHaveClass('text-cap');
    expect(rowOf('self')).toHaveClass('text-fg');
  });
});
