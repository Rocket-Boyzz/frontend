import { render, screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import {
  MOCK_COMPANY_PRODUCTS,
  MOCK_DASHBOARD_PERIODS,
  mockProductMetrics,
} from './dashboardMocks';
import type { ProductMetrics } from './dashboardTypes';
import { SegmentPanels } from './SegmentPanels';

const [PRODUCT] = MOCK_COMPANY_PRODUCTS;
const [ALL] = MOCK_DASHBOARD_PERIODS;
const metrics = () => mockProductMetrics(PRODUCT.id, ALL, 'week')!;

function forest() {
  return within(screen.getByRole('group', { name: '고객군별 반응 · 연령대 · 성별' }));
}

function heatmap() {
  return within(screen.getByRole('table', { name: '누가 샀나 · 연령대 × 성별 구매 전환' }));
}

describe('ROC-55 SCR-023 고객군별 반응(FR-036)', () => {
  it('연령대 5구간·성별 2를 고정 순서로 그리고 전체 전환율 기준선을 보인다(Figma 117:2075)', () => {
    render(<SegmentPanels metrics={metrics()} />);
    expect(
      screen.getByText(
        '점은 전환율, 선은 95% 구간, 세로 점선은 전체 전환율. 회색은 조회자 30명 미만(표본 적음)입니다.',
      ),
    ).toBeInTheDocument();
    const plot = within(forest().getByTestId('forest-plot'));
    expect(plot.getByText('전체 33.2%')).toBeInTheDocument();
    expect(
      plot.getAllByText(/^(10대|20대|30대|40대|50대\+|여성|남성)$/).map((node) => node.textContent),
    ).toEqual(['10대', '20대', '30대', '40대', '50대+', '여성', '남성']);
    expect(plot.getByText('45.1% · 82명')).toBeInTheDocument();
    expect(plot.getByText('37.3% · 118명')).toBeInTheDocument();
    expect(plot.getByText('60%')).toBeInTheDocument();
  });

  it('소표본(조회자 30명 미만)은 회색, 핵심 타깃 후보는 강조색이다(BR-009·지표 정의 5.2)', () => {
    render(<SegmentPanels metrics={metrics()} />);
    const plot = forest().getByTestId('forest-plot');
    expect(plot.querySelector('[data-group="10대"]')).toHaveAttribute('data-tone', 'small');
    expect(plot.querySelector('[data-group="20대"]')).toHaveAttribute('data-tone', 'key');
    expect(plot.querySelector('[data-group="30대"]')).toHaveAttribute('data-tone', 'normal');
  });

  it('ROC-54: rate가 1을 넘는 칸은 95% 구간(0~1로 잘림)이 있어도 축이 점까지 늘어나고 점이 축 안에 놓인다', () => {
    // 조회 범위 밖에서 조회한 구매자가 있어 20대는 조회자 1명·구매자 3명(rate 3)이다. 서버 구간은 [0, 1]로 잘려 온다.
    const base = metrics();
    const ageGroup = base.segments.ageGroup.map((item) =>
      item.group === '20대'
        ? { ...item, uniqueViewers: 1, uniqueBuyers: 3, rate: 3, smallSample: true }
        : item,
    );
    const proposed = {
      ...base.proposed,
      segmentIntervals: [
        ...(base.proposed?.segmentIntervals ?? []).filter((item) => item.group !== '20대'),
        { group: '20대', lower: 0.2, upper: 1 },
      ],
    };
    render(
      <SegmentPanels metrics={{ ...base, segments: { ...base.segments, ageGroup }, proposed }} />,
    );

    const plot = forest().getByTestId('forest-plot');
    // 구간 위끝(100%)만 보면 축이 120% 안팎에서 끝나 점(300%)이 축 밖에 놓인다. 점까지 눈금이 있어야 한다.
    expect(within(plot).getByText('300%')).toBeInTheDocument();
    const dot = plot.querySelector('[data-group="20대"] span.rounded-full') as HTMLElement;
    const left = Number.parseFloat(dot.style.left);
    expect(left).toBeGreaterThan(0);
    expect(left).toBeLessThanOrEqual(100);
  });

  it('소표본 고객군은 핵심 타깃 후보로 와도 강조하지 않는다', () => {
    const base = metrics();
    render(
      <SegmentPanels
        metrics={{ ...base, proposed: { ...base.proposed, keyTargetGroups: ['10대', '10대·여'] } }}
      />,
    );
    const plot = forest().getByTestId('forest-plot');
    expect(plot.querySelector('[data-group="10대"]')).toHaveAttribute('data-tone', 'small');
    expect(heatmap().getByRole('cell', { name: /10대·여/ })).not.toHaveAttribute('data-key-target');
  });

  it('고객군 수치를 표로도 확인할 수 있다(NFR-012)', () => {
    render(<SegmentPanels metrics={metrics()} />);
    const row = within(forest().getByRole('row', { name: /^20대/ }));
    expect(row.getByText('45.1%')).toBeInTheDocument();
    expect(row.getByText('34.8~55.9%')).toBeInTheDocument();
    expect(row.getByText('82명')).toBeInTheDocument();
    expect(row.getByText('핵심 타깃 후보')).toBeInTheDocument();
    expect(
      within(forest().getByRole('row', { name: /^10대/ })).getByText('표본 적음'),
    ).toBeInTheDocument();
    // 그림 묶음은 Tab으로 멈추지 않는다. 가로 스크롤 표는 스크롤하려고 포커스를 받는다.
    expect(
      screen.getByRole('group', { name: '고객군별 반응 · 연령대 · 성별' }),
    ).not.toHaveAttribute('tabindex');
    expect(
      screen.getByRole('group', { name: '누가 샀나 · 연령대 × 성별 구매 전환' }),
    ).toHaveAttribute('tabindex', '0');
  });

  it('연령대×성별 표: n=조회자 수, 소표본은 "표본 적음", 핵심 타깃 후보 칸을 알린다(Figma 117:2123)', () => {
    render(<SegmentPanels metrics={metrics()} />);
    expect(
      heatmap()
        .getAllByRole('columnheader')
        .map((th) => th.textContent),
    ).toEqual(['연령대', '여성', '남성']);
    const key = heatmap().getByRole('cell', { name: /20대·여/ });
    expect(key).toHaveAttribute('data-key-target');
    expect(within(key).getByText('54.2%')).toBeInTheDocument();
    expect(within(key).getByText('n=48')).toBeInTheDocument();
    const small = heatmap().getByRole('cell', { name: /10대·여/ });
    expect(within(small).getByText('n=10 · 표본 적음')).toBeInTheDocument();
    expect(
      within(heatmap().getByRole('cell', { name: /30대·여/ })).getByText('n=30'),
    ).toBeInTheDocument();
  });

  it('조회자 0명 고객군도 빠지지 않고 "-"(조회자 없음)·0명으로 보인다(지표 정의 4절)', () => {
    const base = metrics();
    const empty = { uniqueViewers: 0, uniqueBuyers: 0, rate: null, smallSample: true };
    render(
      <SegmentPanels
        metrics={{
          ...base,
          segments: {
            ageGroup: base.segments.ageGroup.map((item) =>
              item.group === '50대+' ? { ...item, ...empty } : item,
            ),
            gender: base.segments.gender,
            ageGroupGender: base.segments.ageGroupGender.map((item) =>
              item.group === '50대+·남' ? { ...item, ...empty } : item,
            ),
          },
        }}
      />,
    );
    expect(
      within(forest().getByRole('row', { name: /^50대\+/ })).getByText('조회자 없음'),
    ).toBeInTheDocument();
    const cell = heatmap().getByRole('cell', { name: /50대\+·남/ });
    expect(within(cell).getByText('n=0 · 표본 적음')).toBeInTheDocument();
    expect(within(cell).getByText('조회자 없음')).toBeInTheDocument();
  });

  it('모바일: 핵심 타깃 후보를 먼저, 소표본은 "표본 적음"과 조회자 수를 함께 보인다(Figma 123:2514)', () => {
    render(<SegmentPanels metrics={metrics()} />);
    const list = within(screen.getByRole('region', { name: '고객군별 반응' }));
    const items = list.getAllByRole('listitem').map((item) => item.textContent);
    expect(items[0]).toBe('20대 · 핵심 타깃 후보45.1% · 82명');
    expect(items).toContain('여성37.3% · 118명');
    expect(items).toContain('10대27.8% · 18명 · 표본 적음');
    expect(list.getByText('연령대×성별 히트맵은 가로 스크롤 표로 표시')).toBeInTheDocument();
  });

  it('고객군이 모두 비었으면 그리지 않는다(빈 상태는 ROC-57)', () => {
    const empty: ProductMetrics = {
      ...metrics(),
      segments: { ageGroup: [], gender: [], ageGroupGender: [] },
    };
    const { container } = render(<SegmentPanels metrics={empty} />);
    expect(container).toBeEmptyDOMElement();
  });
});
