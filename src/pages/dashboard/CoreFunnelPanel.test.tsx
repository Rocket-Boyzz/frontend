import { render, screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import {
  CoreFunnelPanel,
  WORST_DROP_TEXT,
  IMPRESSION_BASIS_HINT,
  NO_IMPRESSION_NOTICE,
} from './CoreFunnelPanel';
import {
  MOCK_COMPANY_PRODUCTS,
  MOCK_DASHBOARD_PERIODS,
  mockProductMetrics,
} from './dashboardMocks';
import type { ProductMetrics } from './dashboardTypes';

/*
 * ROC-200 SCR-023 핵심 퍼널 · 노출 → 조회 → 가상 구매(Figma 117:2024 · 모바일 123:2472).
 * TC 시나리오 없음: ROC-200 — 핵심 퍼널 패널이 노출·조회·구매 인원과 단계 전환·이탈을 보이고 노출 없음·구매 초과를 깨지 않고 그린다
 */

const [FIRST] = MOCK_COMPANY_PRODUCTS;
const [ALL] = MOCK_DASHBOARD_PERIODS;

function baseMetrics(): ProductMetrics {
  return mockProductMetrics(FIRST.id, ALL, 'week')!;
}

function withFunnel(change: {
  core?: Partial<ProductMetrics['core']>;
  impression?: { uniqueImpressed: number; viewRate: number | null } | null;
  conversionRate?: number | null;
}): ProductMetrics {
  const metrics = baseMetrics();
  const proposed = { ...metrics.proposed };
  if (change.impression === null) delete proposed.impression;
  else if (change.impression) proposed.impression = change.impression;
  return {
    ...metrics,
    core: { ...metrics.core, ...change.core },
    conversionRate:
      change.conversionRate === undefined ? metrics.conversionRate : change.conversionRate,
    proposed,
  };
}

function panel() {
  return within(screen.getByRole('region', { name: /핵심 퍼널/ }));
}

function stage(name: string) {
  const element = screen
    .getByRole('region', { name: /핵심 퍼널/ })
    .querySelector(`[data-stage="${name}"]`);
  if (!element) throw new Error(`${name} 줄 없음`);
  return element as HTMLElement;
}

function fillWidth(name: string): string {
  return (stage(name).querySelector('[data-testid="funnel-fill"]') as HTMLElement).style.width;
}

describe('ROC-200 핵심 퍼널 패널: 정상', () => {
  it('Figma 값으로 세 단계 인원과 단계 사이 전환·이탈을 글자로 보인다', () => {
    render(<CoreFunnelPanel metrics={baseMetrics()} />);

    expect(screen.getAllByText('핵심 퍼널 · 노출 → 조회 → 가상 구매').length).toBeGreaterThan(0);
    expect(within(stage('노출')).getByText('780명')).toBeInTheDocument();
    expect(within(stage('상세 조회')).getByText('214명')).toBeInTheDocument();
    expect(within(stage('가상 구매')).getByText('71명')).toBeInTheDocument();
    expect(within(stage('상세 조회')).getByText('노출 대비 27.4%')).toBeInTheDocument();
    expect(panel().getByText('전환 27.4% · 이탈 566명')).toBeInTheDocument();
    expect(panel().getByText('전환 33.2% · 이탈 143명')).toBeInTheDocument();
  });

  it('막대 길이는 노출자 대비 비율이고 가상 구매 막대는 point 색이다(Figma 117:2030·2037·2045)', () => {
    render(<CoreFunnelPanel metrics={baseMetrics()} />);

    expect(fillWidth('노출')).toBe('100%');
    expect(Number.parseFloat(fillWidth('상세 조회'))).toBeCloseTo(27.44, 1);
    expect(Number.parseFloat(fillWidth('가상 구매'))).toBeCloseTo(9.1, 1);
    const purchaseFill = stage('가상 구매').querySelector('[data-testid="funnel-fill"]');
    expect(purchaseFill).toHaveClass('bg-chart-highlight');
    expect(stage('노출').querySelector('[data-testid="funnel-fill"]')).toHaveClass('bg-chart-main');
  });

  it('가장 많이 빠지는 구간(노출 → 조회)만 빨간 강조이고, 설명이 그 뜻과 노출 기준을 밝힌다', () => {
    render(<CoreFunnelPanel metrics={baseMetrics()} />);

    const worst = document.querySelectorAll('[data-worst]');
    expect(worst).toHaveLength(1);
    expect(worst[0]).toHaveAttribute('data-drop', 'impression-to-view');
    expect(worst[0]).toHaveClass('text-err');
    expect(
      panel().getByText(
        /빨간 글씨가 가장 많이 빠지는 구간입니다\. 노출은 목록에 그려진 상품 기준입니다\./,
      ),
    ).toBeInTheDocument();
  });

  // TC 시나리오 없음: ROC-273 — 가장 많이 빠지는 구간을 빨간 글씨뿐 아니라 보이는 문구로도 알린다(WCAG 1.4.1)
  it('ROC-273: 가장 많이 빠지는 구간 줄에만 "· 가장 많이 빠지는 구간" 문구가 붙는다', () => {
    render(<CoreFunnelPanel metrics={baseMetrics()} />);

    const worst = document.querySelector('[data-worst]');
    expect(worst).toHaveTextContent('전환 27.4% · 이탈 566명 · 가장 많이 빠지는 구간');
    const other = document.querySelector('[data-drop="view-to-purchase"]');
    expect(other).not.toHaveTextContent(WORST_DROP_TEXT);
  });

  // TC 시나리오 없음: ROC-273 — title 보충 설명은 마우스를 올려야만 보이므로 같은 설명을 화면 읽기 프로그램이 읽는 글로도 둔다
  it('ROC-273: 노출 레이블 보충 설명을 숨은 글로도 읽을 수 있다', () => {
    render(<CoreFunnelPanel metrics={baseMetrics()} />);

    expect(stage('노출')).toHaveTextContent(IMPRESSION_BASIS_HINT);
    expect(stage('노출').querySelector('.sr-only')).toHaveTextContent(IMPRESSION_BASIS_HINT);
  });

  it('모바일에도 노출 기준을 한 줄로 밝힌다(Figma 모바일에는 없는 추가, 사용자 결정 2026-11-10)', () => {
    render(<CoreFunnelPanel metrics={baseMetrics()} />);
    const mobileLine = panel().getByText('노출은 목록에 그려진 상품 기준입니다.');
    expect(mobileLine).toHaveClass('xl:hidden');
    expect(mobileLine).toHaveClass('text-caption');
  });

  it('단계 목록은 role="list"로 두어 목록 의미를 유지한다', () => {
    render(<CoreFunnelPanel metrics={baseMetrics()} />);
    expect(panel().getByRole('list')).toBeInTheDocument();
    expect(panel().getAllByRole('listitem').length).toBe(5);
  });

  it('노출 레이블 보충 설명(title)에도 노출 기준을 밝힌다', () => {
    render(<CoreFunnelPanel metrics={baseMetrics()} />);
    expect(panel().getByText('노출')).toHaveAttribute('title', IMPRESSION_BASIS_HINT);
  });

  it('조회 → 구매 이탈이 더 크면 그 줄이 빨간 강조다', () => {
    render(
      <CoreFunnelPanel
        metrics={withFunnel({
          core: { uniqueViewers: 300, uniqueBuyers: 20 },
          impression: { uniqueImpressed: 400, viewRate: 0.75 },
          conversionRate: 0.067,
        })}
      />,
    );
    expect(document.querySelector('[data-worst]')).toHaveAttribute('data-drop', 'view-to-purchase');
  });
});

describe('ROC-200 핵심 퍼널 패널: 값이 없거나 어긋날 때', () => {
  it('노출 데이터가 없으면 노출 값은 "-"이고 노출 → 조회 이탈 자리에 안내를 보이되 패널은 그린다', () => {
    render(<CoreFunnelPanel metrics={withFunnel({ impression: null })} />);

    expect(within(stage('노출')).getByText('-')).toBeInTheDocument();
    expect(within(stage('노출')).getByText('노출 데이터 없음')).toBeInTheDocument();
    expect(fillWidth('노출')).toBe('0%');
    expect(panel().getByText(NO_IMPRESSION_NOTICE)).toBeInTheDocument();
    expect(panel().queryByText(/이탈 566명/)).not.toBeInTheDocument();
    expect(within(stage('상세 조회')).queryByText(/노출 대비/)).not.toBeInTheDocument();
    // 조회·구매는 그대로 그리고, 막대는 조회자를 기준으로 그린다.
    expect(within(stage('상세 조회')).getByText('214명')).toBeInTheDocument();
    expect(fillWidth('상세 조회')).toBe('100%');
    expect(panel().getByText('전환 33.2% · 이탈 143명')).toBeInTheDocument();
  });

  it('구매자가 조회자보다 많아도 이탈은 0명이고 어떤 막대도 트랙을 넘지 않는다', () => {
    render(
      <CoreFunnelPanel
        metrics={withFunnel({
          core: { uniqueViewers: 5, uniqueBuyers: 9 },
          impression: { uniqueImpressed: 20, viewRate: 0.25 },
          conversionRate: 1.8,
        })}
      />,
    );

    expect(panel().getByText('전환 180.0% · 이탈 0명')).toBeInTheDocument();
    expect(panel().queryByText(/-\d/)).not.toBeInTheDocument();
    for (const name of ['노출', '상세 조회', '가상 구매']) {
      expect(Number.parseFloat(fillWidth(name))).toBeLessThanOrEqual(100);
    }
  });

  it('전환율이 null이면 전환 "-"로 보인다(0.0%로 바꾸지 않는다)', () => {
    render(<CoreFunnelPanel metrics={withFunnel({ conversionRate: null })} />);
    expect(panel().getByText('전환 - · 이탈 143명')).toBeInTheDocument();
    expect(panel().queryByText(/전환 0\.0%/)).not.toBeInTheDocument();
  });

  it('값 0명 단계도 "0명"으로 보인다', () => {
    render(<CoreFunnelPanel metrics={withFunnel({ core: { uniqueBuyers: 0 } })} />);
    expect(within(stage('가상 구매')).getByText('0명')).toBeInTheDocument();
    expect(fillWidth('가상 구매')).toBe('0%');
  });
});
