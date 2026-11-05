import { render, screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import {
  MOCK_COMPANY_PRODUCTS,
  MOCK_DASHBOARD_PERIODS,
  mockProductMetrics,
} from './dashboardMocks';
import type { ProductMetrics } from './dashboardTypes';
import { TrendPanel } from './TrendPanel';

const [PRODUCT] = MOCK_COMPANY_PRODUCTS;
const [ALL] = MOCK_DASHBOARD_PERIODS;
const weekly = () => mockProductMetrics(PRODUCT.id, ALL, 'week')!;
const daily = () => mockProductMetrics(PRODUCT.id, ALL, 'day')!;

function chart() {
  return within(screen.getByRole('group', { name: '기간별 추이' }));
}

function dataRow(name: RegExp) {
  return within(chart().getByRole('row', { name }));
}

describe('ROC-57(ROC-55 화면 수정) 추이 설명의 "조회자 합" 문장', () => {
  it('주별 칸이 1개면 "합은 … 전체 조회자보다 큽니다" 문장을 빼고 앞 설명은 그대로 둔다', () => {
    const metrics = weekly();
    render(<TrendPanel metrics={{ ...metrics, trend: metrics.trend.slice(0, 1) }} unit="week" />);
    expect(
      screen.getByText(
        '위는 주마다 따로 센 조회자·구매 전환자, 아래는 주별 전환율과 95% 구간입니다.',
      ),
    ).toBeInTheDocument();
    expect(screen.queryByText(/전체 조회자보다 큽니다/)).not.toBeInTheDocument();
  });

  it('주별 칸이 2개 이상이면 문장을 보인다', () => {
    const metrics = weekly();
    render(<TrendPanel metrics={{ ...metrics, trend: metrics.trend.slice(0, 2) }} unit="week" />);
    expect(
      screen.getByText(/주별 조회자의 합은 2주 전체 조회자보다 큽니다\.$/),
    ).toBeInTheDocument();
  });
});

describe('ROC-59 추이 카테고리 기준선', () => {
  it('기존 상품 평균이 없으면(비교할 기존 상품이 없는 응답, conversionRate null) 기준선 문구를 그리지 않는다', () => {
    const metrics = weekly();
    const baseline = metrics.proposed!.categoryBaseline!;
    render(
      <TrendPanel
        metrics={{
          ...metrics,
          proposed: {
            ...metrics.proposed,
            categoryBaseline: { ...baseline, conversionRate: null, ratio: null },
          },
        }}
        unit="week"
      />,
    );
    expect(chart().queryByText(/기존 \d+\.\d%/)).not.toBeInTheDocument();
    expect(chart().queryByText(/NaN|Infinity/)).not.toBeInTheDocument();
  });
});

describe('ROC-55 SCR-023 기간별 추이(FR-035)', () => {
  it('주별: Figma 116:2061의 머리말·설명·범례를 보인다', () => {
    render(<TrendPanel metrics={weekly()} unit="week" />);
    expect(screen.getByRole('heading', { name: '기간별 추이' })).toBeInTheDocument();
    expect(screen.getByText('주 단위 · 월요일 시작')).toBeInTheDocument();
    expect(
      screen.getByText(
        '위는 주마다 따로 센 조회자·구매 전환자, 아래는 주별 전환율과 95% 구간입니다. 주마다 따로 세기 때문에 주별 조회자의 합은 3주 전체 조회자보다 큽니다.',
      ),
    ).toBeInTheDocument();
    expect(screen.getByText('기존 상품 평균 전환율')).toBeInTheDocument();
    // 추이의 uniqueBuyers는 그 칸 첫 조회 후 7일 안에 산 조회자라 "구매 전환자"로 쓴다(사용자 결정, 지표 정의 3.4).
    expect(screen.getByText('구매 전환자', { selector: 'span' })).toBeInTheDocument();
    expect(screen.queryByText('가상 구매자')).not.toBeInTheDocument();
    expect(screen.getByRole('columnheader', { name: '구매 전환자' })).toBeInTheDocument();
    expect(screen.getByText('빈 원 = 조회자 30명 미만')).toBeInTheDocument();
  });

  it('주별: 주차·날짜·조회자 수·전환율·기준선을 그린다', () => {
    render(<TrendPanel metrics={weekly()} unit="week" />);
    expect(chart().getAllByText('1주차').length).toBeGreaterThan(0);
    expect(chart().getAllByText('10/05~10/11').length).toBeGreaterThan(0);
    expect(chart().getByText('96명', { selector: '[aria-hidden] *' })).toBeInTheDocument();
    expect(chart().getByText('32.3%', { selector: '[aria-hidden] *' })).toBeInTheDocument();
    expect(chart().getByText('기존 22.0%')).toBeInTheDocument();
    expect(chart().getByText('40%')).toBeInTheDocument();
    expect(chart().getByText('100')).toBeInTheDocument();
  });

  it('차트 수치를 표로도 확인할 수 있다(NFR-012)', () => {
    render(<TrendPanel metrics={weekly()} unit="week" />);
    expect(chart().getByRole('table', { name: '기간별 추이 수치' })).toBeInTheDocument();
    const first = dataRow(/1주차/);
    expect(first.getByText('96명')).toBeInTheDocument();
    expect(first.getByText('31명')).toBeInTheDocument();
    expect(first.getByText('32.3%')).toBeInTheDocument();
    expect(first.getByText('23.8~42.2%')).toBeInTheDocument();
  });

  it('그림 묶음은 할 일이 없어 Tab으로 멈추지 않는다(수치는 표로 읽는다)', () => {
    render(<TrendPanel metrics={weekly()} unit="week" />);
    expect(screen.getByRole('group', { name: '기간별 추이' })).not.toHaveAttribute('tabindex');
  });

  it('일별: 날짜 이름 "10/5", 조회자 30명 미만 칸은 빈 원과 "표본 적음"으로 구분한다(BR-009)', () => {
    render(<TrendPanel metrics={daily()} unit="day" />);
    expect(screen.getByText('일 단위 · Asia/Seoul 기준')).toBeInTheDocument();
    expect(chart().getAllByText('10/5').length).toBeGreaterThan(0);
    const points = chart().getByTestId('trend-plot').querySelectorAll('[data-point]');
    expect(points).toHaveLength(21);
    expect([...points].every((point) => point.getAttribute('data-small-sample') === 'true')).toBe(
      true,
    );
    expect(dataRow(/^10\/5/).getByText('표본 적음')).toBeInTheDocument();
  });

  it('조회자 0명 칸의 전환율은 "-"(조회자 없음)이고 점을 그리지 않는다', () => {
    const metrics = weekly();
    const trend = metrics.trend.map((point, index) =>
      index === 2 ? { ...point, uniqueViewers: 0, uniqueBuyers: 0, conversionRate: null } : point,
    );
    render(<TrendPanel metrics={{ ...metrics, trend }} unit="week" />);
    expect(dataRow(/3주차/).getByText('조회자 없음')).toBeInTheDocument();
    expect(chart().getByTestId('trend-plot').querySelectorAll('[data-point]')).toHaveLength(2);
  });

  it('모바일: 주별 가상 구매 전환율 막대 목록(Figma 123:2451)', () => {
    render(<TrendPanel metrics={weekly()} unit="week" />);
    const list = within(screen.getByRole('region', { name: '주별 가상 구매 전환율' }));
    expect(list.getByText('1주차 10/05~')).toBeInTheDocument();
    expect(list.getByText('32.3% · 23.8~42.2%')).toBeInTheDocument();
    expect(list.getByText('기존 상품 평균 22.0% · 막대는 0~45% 범위')).toBeInTheDocument();
  });

  it('모바일 일별 목록은 소표본 칸에 "표본 적음"과 조회자 수를 함께 보인다', () => {
    render(<TrendPanel metrics={daily()} unit="day" />);
    const list = within(screen.getByRole('region', { name: '일별 가상 구매 전환율' }));
    expect(list.getByText('17.6% · 표본 적음 17명')).toBeInTheDocument();
  });

  it('주별 최댓값이 74명이어도 축 끝을 올려 막대와 "74명"이 그림 안에 있다', () => {
    const metrics = weekly();
    const trend = metrics.trend.map((point, index) =>
      index === 0 ? { ...point, uniqueViewers: 74 } : { ...point, uniqueViewers: 40 },
    );
    render(<TrendPanel metrics={{ ...metrics, trend }} unit="week" />);
    const plot = within(chart().getByTestId('trend-plot'));
    expect(plot.getByText('100')).toBeInTheDocument();
    // 0명 y=160, 100명 y=30 → 74명 막대 위 y=63.8, 글자는 그 18px 위
    expect(parseFloat(plot.getByText('74명').style.top)).toBeCloseTo(160 - 74 * 1.3 - 18);
  });

  it('일별 칸이 많으면 x축 글자를 건너뛰어 겹치지 않게 한다(45일 → 하나 걸러)', () => {
    const metrics = daily();
    const start = Date.parse('2026-09-11T00:00:00Z');
    const trend = Array.from({ length: 45 }, (_, index) => ({
      ...metrics.trend[0],
      period: new Date(start + index * 86400000).toISOString().slice(0, 10),
    }));
    render(
      <TrendPanel
        metrics={{ ...metrics, trend, proposed: { ...metrics.proposed, trendIntervals: [] } }}
        unit="day"
      />,
    );
    const plot = within(chart().getByTestId('trend-plot'));
    expect(plot.getByText('9/11')).toBeInTheDocument();
    expect(plot.queryByText('9/12')).not.toBeInTheDocument();
    expect(plot.getByText('9/13')).toBeInTheDocument();
    // 수치 표에는 모든 날짜가 있다
    expect(chart().getAllByRole('row')).toHaveLength(46);
  });

  it('추이 칸이 없으면 패널을 그리지 않는다(빈 상태는 ROC-57)', () => {
    const empty: ProductMetrics = { ...weekly(), trend: [] };
    const { container } = render(<TrendPanel metrics={empty} unit="week" />);
    expect(container).toBeEmptyDOMElement();
  });
});
