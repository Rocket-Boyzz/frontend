import { screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { renderInRouter } from '../../test/renderInRouter';
import {
  MOCK_COMPANY_PRODUCTS,
  MOCK_DASHBOARD_PERIODS,
  mockProductMetrics,
} from '../dashboard/dashboardMocks';
import { ADR_061_NORMAL_RESULT, ADR_061_SMALL_SAMPLE_RESULT } from './insightExamples';
import { MOCK_INSIGHT_RESULT } from './insightMocks';
import { InsightReportPanel, type InsightReportPanelProps } from './InsightReportPanel';
import type { InsightPanelState, InsightResult } from './insightTypes';
import { visibleText } from '../../test/visibleText';

/*
 * ROC-219 인사이트 결과 JSON 렌더링(공통 ADR-061, 2026-11-10 확정). 강조 표기·근거 지표 단위·차트 여부·항목 단위 대체.
 */

const REPORT_META: InsightReportPanelProps['reportMeta'] = { uniqueViewers: 300, price: 4900 };
const METRICS = mockProductMetrics(MOCK_COMPANY_PRODUCTS[0].id, MOCK_DASHBOARD_PERIODS[0], 'week')!;
const FALLBACK = '이 항목을 불러오지 못했어요.';

function renderResult(
  result: InsightResult,
  props: Partial<InsightReportPanelProps> = {},
): { panel: ReturnType<typeof within> } {
  const state: InsightPanelState = {
    kind: 'job',
    job: { jobId: 'job-1', status: 'COMPLETED', result },
  };
  renderInRouter(
    <InsightReportPanel
      state={state}
      reportMeta={REPORT_META}
      metrics={METRICS}
      onCreate={() => {}}
      onRetry={() => {}}
      {...props}
    />,
  );
  return { panel: within(screen.getByRole('region', { name: 'AI 인사이트 리포트' })) };
}

/** 서버 응답은 항목이 빠지거나 타입이 다를 수 있어 insight를 느슨하게 덮어쓴다. */
function withInsight(base: InsightResult, patch: Record<string, unknown>): InsightResult {
  return { ...base, insight: { ...base.insight, ...patch } } as unknown as InsightResult;
}

const CHARTS = {
  summary: { role: 'group', name: '가상 구매 전환율 비교' },
  target: { role: 'group', name: '고객군별 가상 구매 전환율' },
  improve: { role: 'list', name: '가격 비교' },
  risk: { role: 'group', name: /^주별 가상 구매 전환율/ },
  limit: { role: 'img', name: /^연령대×성별 고객군/ },
} as const;
type ChartKey = keyof typeof CHARTS;

function drawn(panel: ReturnType<typeof within>): ChartKey[] {
  return (Object.keys(CHARTS) as ChartKey[]).filter(
    (key) => panel.queryByRole(CHARTS[key].role, { name: CHARTS[key].name }) !== null,
  );
}

function evidenceRows(): string[] {
  return within(screen.getByRole('list', { name: '근거 지표 목록' }))
    .getAllByRole('listitem')
    .map((row) => visibleText(row));
}

describe('ROC-219 인사이트 결과 JSON 렌더링', () => {
  it('정상 예시: 강조는 별표 없이 굵게(Figma 508:4664 굵게 · 글자색 text-fg), 차트 5개를 모두 그린다', () => {
    const { panel } = renderResult(ADR_061_NORMAL_RESULT);

    expect(document.body.textContent).not.toContain('**');
    const limit = panel.getByText('높게 나타날 수 있습니다', { selector: 'strong' });
    expect(limit).toHaveClass('font-bold', 'text-fg');
    expect(limit.closest('p')).toHaveTextContent(
      '고유 조회자는 300명으로 판정 가능하지만, 가상 구매는 돈을 내지 않는 구매이므로 실제 구매 전환율보다 높게 나타날 수 있습니다.',
    );
    expect(panel.getByText('20대 전체', { selector: 'strong' })).toBeInTheDocument();
    expect(drawn(panel)).toEqual(['summary', 'target', 'improve', 'risk', 'limit']);
    expect(
      within(panel.getByRole('list', { name: '추가 검증 사항' })).getAllByRole('listitem'),
    ).toHaveLength(2);
  });

  it('정상 예시: 근거 지표는 이름 끝 단위로 값을 표기하고 단위 접미사는 이름에서 뗀다(Figma 507:133)', () => {
    renderResult(ADR_061_NORMAL_RESULT);
    expect(evidenceRows()).toEqual([
      '✓고유 조회자 수300',
      '✓조회 수380',
      '✓가상 구매 수60',
      '✓가상 구매 전환율17.7%',
      '✓같은 카테고리 기존 상품 평균 가상 구매 전환율18.0%',
    ]);
  });

  it('소표본 예시: target·improve·risk 차트 없이 문장만 그리고 summary·limit 차트는 그린다', () => {
    const { panel } = renderResult(ADR_061_SMALL_SAMPLE_RESULT, {
      reportMeta: { uniqueViewers: 24, price: 4900 },
    });

    expect(drawn(panel)).toEqual(['summary', 'limit']);
    expect(panel.getByText(/^핵심 타깃을 정하기 어렵습니다/)).toBeVisible();
    expect(panel.getByText('가격 판정이 없어 가격 개선 방향을 말하기 어렵습니다.')).toBeVisible();
    expect(panel.getByText(/^표본이 부족해 현재 반응을/)).toBeVisible();
    expect(panel.getAllByText(/^(24명|30명 미만)$/, { selector: 'strong' })).toHaveLength(2);
    expect(document.body.textContent).not.toContain('**');
    expect(evidenceRows()).toEqual([
      '✓조회 수31',
      '✓가상 구매 수7',
      '✓고유 조회자 수24',
      '✓가상 구매 전환율25.0%',
    ]);
  });

  it('charts가 true여도 그 차트에 쓸 지표가 없으면 그리지 않고 문장만 둔다', () => {
    const { panel } = renderResult(ADR_061_NORMAL_RESULT, {
      metrics: { ...METRICS, proposed: {} },
    });
    expect(drawn(panel)).toEqual(['risk', 'limit']);
    expect(panel.getByText(/^가격 점검 신호는 없습니다/)).toBeInTheDocument();
  });

  it('지표 응답이 아예 없으면 차트 없이 문장만 그린다', () => {
    const { panel } = renderResult(ADR_061_NORMAL_RESULT, { metrics: undefined });
    expect(drawn(panel)).toEqual([]);
    expect(panel.getByText(/^기간 내 조회 수는 380회/)).toBeInTheDocument();
  });

  it('charts가 없는 이전 저장 결과는 지금처럼 차트를 모두 그린다', () => {
    const { panel } = renderResult(MOCK_INSIGHT_RESULT);
    expect(drawn(panel)).toEqual(['summary', 'target', 'improve', 'risk', 'limit']);
  });

  it('charts 객체에서 키가 빠졌거나 boolean이 아니면 그 키는 이전 결과처럼(지표 있으면 그림) 처리한다', () => {
    const { panel } = renderResult(
      withInsight(ADR_061_NORMAL_RESULT, { charts: { summary: false, target: 'no', risk: 0 } }),
    );
    expect(drawn(panel)).toEqual(['target', 'improve', 'risk', 'limit']);
  });

  it('항목 일부가 빠지거나 타입이 다르면 그 항목만 대체 문구로 보이고 나머지는 그린다', () => {
    const { panel } = renderResult(
      withInsight(ADR_061_NORMAL_RESULT, {
        target: undefined,
        risk: 42,
        next: [7, null],
        evidence: 'x',
      }),
    );
    // 핵심 타깃·위험 요인·추가 검증 사항(리포트 칸)과 근거 지표(오른쪽 칸)
    expect(panel.getAllByText(FALLBACK)).toHaveLength(3);
    expect(screen.getAllByText(FALLBACK)).toHaveLength(4);
    expect(panel.getByText(/^기간 내 조회 수는 380회/)).toBeInTheDocument();
    expect(panel.getByText(/^가격 점검 신호는 없습니다/)).toBeInTheDocument();
    expect(panel.queryByRole('list', { name: '추가 검증 사항' })).not.toBeInTheDocument();
    expect(screen.queryByRole('list', { name: '근거 지표 목록' })).not.toBeInTheDocument();
    // 문장이 없어도 차트(지표 응답으로 그림)와 다른 항목은 그대로다.
    expect(drawn(panel)).toEqual(['summary', 'target', 'improve', 'risk', 'limit']);
  });

  it('next·evidence는 배열 안 잘못된 항목만 빼고 남은 것을 그린다', () => {
    const { panel } = renderResult(
      withInsight(ADR_061_NORMAL_RESULT, {
        next: ['남는 검증', 3],
        evidence: [{ metric: '조회 수', value: 380 }, { metric: '값 없음' }, null],
      }),
    );
    expect(
      within(panel.getByRole('list', { name: '추가 검증 사항' }))
        .getAllByRole('listitem')
        .map((item) => item.textContent),
    ).toEqual(['남는 검증']);
    expect(evidenceRows()).toEqual(['✓조회 수380']);
    expect(screen.queryByText(FALLBACK)).not.toBeInTheDocument();
  });

  it('insight가 비어 있어도 화면이 멈추지 않고 항목마다 대체 문구를 보인다', () => {
    const { panel } = renderResult({
      ...ADR_061_NORMAL_RESULT,
      insight: {},
    } as unknown as InsightResult);
    expect(panel.getAllByRole('heading', { level: 4 })).toHaveLength(6);
    // 글 항목 5개 + 추가 검증 사항 + 근거 지표
    expect(screen.getAllByText(FALLBACK)).toHaveLength(7);
  });

  it('짝이 맞지 않는 별표는 글자 그대로 보인다', () => {
    const { panel } = renderResult(
      withInsight(ADR_061_NORMAL_RESULT, {
        summary: '열린 **강조만 있고 끝나지 않음',
        next: ['**굵게** 그리고 **짝 없음'],
      }),
    );
    expect(panel.getByText(/^열린/)).toHaveTextContent('열린 **강조만 있고 끝나지 않음');
    expect(panel.getByText('굵게', { selector: 'strong' })).toBeInTheDocument();
    const [item] = within(panel.getByRole('list', { name: '추가 검증 사항' })).getAllByRole(
      'listitem',
    );
    expect(item).toHaveTextContent('굵게 그리고 **짝 없음');
  });

  it('이전 모양의 unit 필드는 기존대로 표기한다', () => {
    renderResult(MOCK_INSIGHT_RESULT);
    const rows = evidenceRows();
    expect(rows[2]).toBe('✓가상 구매 전환율33.2%');
    expect(rows[3]).toBe('✓기존 상품 대비 상대 반응1.51배');
  });
});
