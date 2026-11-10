import { cleanup, fireEvent, screen, within } from '@testing-library/react';
import { act } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { renderInRouter } from '../../test/renderInRouter';
import {
  MOCK_COMPANY_PRODUCTS,
  MOCK_DASHBOARD_PERIODS,
  mockProductMetrics,
} from '../dashboard/dashboardMocks';
import { InsightReportPanel, type InsightReportPanelProps } from './InsightReportPanel';
import {
  MOCK_BUDGET_EXCEEDED,
  MOCK_INSIGHT_FAILED,
  MOCK_INSIGHT_HISTORY,
  MOCK_INSIGHT_NOW,
  MOCK_INSIGHT_PAST_HISTORY,
  MOCK_INSIGHT_RESULT,
  MOCK_NO_DATA,
  MOCK_RUNNING_TRACE_ID,
  MOCK_VALIDATION_FAILED,
} from './insightMocks';
import type { InsightPanelState } from './insightTypes';

const REPORT_META: InsightReportPanelProps['reportMeta'] = {
  uniqueViewers: 214,
  price: 4900,
};

const METRICS = mockProductMetrics(MOCK_COMPANY_PRODUCTS[0].id, MOCK_DASHBOARD_PERIODS[0], 'week')!;

function renderPanel(state: InsightPanelState, props: Partial<InsightReportPanelProps> = {}) {
  const onCreate = vi.fn();
  const onRetry = vi.fn();
  renderInRouter(
    <InsightReportPanel
      state={state}
      reportMeta={REPORT_META}
      metrics={METRICS}
      onCreate={onCreate}
      onRetry={onRetry}
      hasJudgements
      {...props}
    />,
  );
  return {
    onCreate,
    onRetry,
    panel: within(screen.getByRole('region', { name: 'AI 인사이트 리포트' })),
  };
}

const COMPLETED: InsightPanelState = {
  kind: 'job',
  job: {
    jobId: 'job-1',
    status: 'COMPLETED',
    traceId: 'run-q8w2e5r1t9',
    result: MOCK_INSIGHT_RESULT,
  },
};

describe('ROC-61 AI 인사이트 리포트 칸', () => {
  it('요청 전에는 "리포트 만들기" 버튼과 안내 캡션(Figma 382:3942)을 보이고 누르면 알린다', () => {
    const { onCreate, panel } = renderPanel({ kind: 'idle' });
    const note = panel.getByText(
      '아직 만든 리포트가 없어요. ‘리포트 만들기’를 누르면 서버 판정을 근거로 리포트를 만들어요.',
    );
    expect(note).toHaveClass('text-caption', 'text-cap');
    fireEvent.click(panel.getByRole('button', { name: '리포트 만들기' }));
    expect(onCreate).toHaveBeenCalledOnce();
  });

  it('ROC-229 생성 중(RUNNING)이면 "생성 중" 표시·안내 문구·실행 ID를 보이고 버튼은 누를 수 없다(Figma 511:4702)', () => {
    const { panel } = renderPanel({
      kind: 'job',
      job: { jobId: 'job-1', status: 'RUNNING', traceId: MOCK_RUNNING_TRACE_ID },
    });
    expect(panel.getByRole('button', { name: '만드는 중…' })).toBeDisabled();
    expect(panel.getByText('생성 중')).toBeInTheDocument();
    expect(panel.getByRole('status')).toHaveTextContent('AI가 리포트를 만들고 있어요');
    expect(
      panel.getByText(
        '검사를 통과할 때까지 최대 3번 다시 쓰기 때문에 30초에서 3분쯤 걸릴 수 있어요. 이 화면을 나가도 계속 만들어요.',
      ),
    ).toBeInTheDocument();
    // 실행 ID는 생성 중에도 보인다(FR-041). Figma 511:4702에는 없지만 요구사항을 따른다.
    expect(panel.getByText('실행 ID run-a7k3m9x2p4')).toBeInTheDocument();
    expect(panel.queryByRole('list', { name: '리포트 생성 단계' })).not.toBeInTheDocument();
  });

  it('접수 직후(CREATED)에 실행 ID가 아직 없으면 안내만 보인다', () => {
    const { panel } = renderPanel({ kind: 'job', job: { jobId: 'job-1', status: 'CREATED' } });
    expect(panel.getByText('AI가 리포트를 만들고 있어요')).toBeInTheDocument();
    expect(panel.queryByText(/실행 ID/)).not.toBeInTheDocument();
  });

  it('ROC-229 완료면 리포트 머리·안내·6개 항목과 근거 지표 칸을 보인다(Figma 507:4691)', () => {
    const { onCreate, panel } = renderPanel(COMPLETED);

    fireEvent.click(panel.getByRole('button', { name: '새로 만들기' }));
    expect(onCreate).toHaveBeenCalledOnce();
    // 생성 기록이 없으면(연결 전) 기록 고르기 없이 실행 ID만 보인다.
    expect(panel.queryByLabelText('생성 기록')).not.toBeInTheDocument();
    expect(panel.getByText('실행 ID run-q8w2e5r1t9')).toBeInTheDocument();
    expect(
      panel.getByText(
        '서버 판정을 근거로 쓴 리포트입니다. 문장 속 수치는 모두 대시보드 데이터에서 가져왔고, AI는 수치를 계산하지 않습니다. 가상 구매 결과라 실제 구매보다 높게 나올 수 있습니다.',
      ),
    ).toBeInTheDocument();
    expect(panel.getAllByRole('heading', { level: 4 }).map((h) => h.textContent)).toEqual([
      '1관심도·가상 구매 반응',
      '2핵심 타깃',
      '3가격 개선 방향',
      '4위험 요인',
      '5표본 한계',
      '6추가 검증 사항',
    ]);
    expect(panel.getByText(/^3주 동안 조회자 214명 중 71명이/)).toBeInTheDocument();
    // 한 줄 결론은 리포트 칸이 아니라 탭 위 카드에 둔다.
    expect(panel.queryByText('한 줄 결론')).not.toBeInTheDocument();

    const compare = within(panel.getByRole('group', { name: '가상 구매 전환율 비교' }));
    expect(compare.getByText('다른 테스트 상품 평균')).toBeInTheDocument();
    expect(compare.getByText('기존 비빔면 평균')).toBeInTheDocument();
    expect(compare.getByText('23.9%')).toBeInTheDocument();
    expect(
      compare.getByText(
        "막대 끝 = 60%. '다른 테스트 상품 평균'은 이 비교 영역에서만 보여 줍니다(다른 판정에는 쓰지 않음).",
      ),
    ).toBeInTheDocument();

    const target = within(panel.getByRole('group', { name: '고객군별 가상 구매 전환율' }));
    expect(target.queryByText('다른 테스트 상품 평균')).not.toBeInTheDocument();
    expect(target.getByText('전체')).toBeInTheDocument();

    const prices = within(panel.getByRole('list', { name: '가격 비교' }));
    expect(prices.getAllByRole('listitem')).toHaveLength(3);
    expect(prices.getByText('카테고리 절반가량')).toBeInTheDocument();
    // 첫 카드는 100g당 가격, 보조 줄은 테스트 가격(Figma 508:4730)
    const [unitCard] = prices.getAllByRole('listitem');
    expect(within(unitCard).getByText('942원')).toBeInTheDocument();
    expect(within(unitCard).getByText('4,900원')).toBeInTheDocument();
    expect(prices.getByText('760~1,010원')).toBeInTheDocument();

    expect(panel.getByRole('group', { name: /^주별 가상 구매 전환율/ })).toBeInTheDocument();
    expect(panel.getByText('30명 이상 3/10칸')).toBeInTheDocument();

    const next = within(panel.getByRole('list', { name: '추가 검증 사항' }));
    expect(next.getAllByRole('listitem')).toHaveLength(3);

    const aside = within(screen.getByRole('complementary', { name: '근거 지표' }));
    const rows = within(aside.getByRole('list', { name: '근거 지표 목록' })).getAllByRole(
      'listitem',
    );
    expect(rows).toHaveLength(8);
    expect(within(rows[3]).getByText('기존 상품 대비 상대 반응')).toBeInTheDocument();
    expect(within(rows[3]).getByText('1.51배')).toBeInTheDocument();
    expect(
      within(aside.getByRole('list', { name: '통과한 검사' }))
        .getAllByRole('listitem')
        .map((chip) => chip.textContent),
    ).toEqual(['스키마', '인용 수치', '금지 표현', '소표본 근거', '판정 일치']);
    expect(aside.getByText('실행 ID run-q8w2e5r1t9')).toBeInTheDocument();
    expect(aside.getByText('2026-10-26 09:12 생성')).toBeInTheDocument();
  });

  it('ROC-229 지표에 비교 값·가격 위치가 없으면 그 차트·카드만 빼고 문장은 그대로 보인다', () => {
    const { panel } = renderPanel(COMPLETED, { metrics: { ...METRICS, proposed: {} } });
    expect(panel.queryByRole('group', { name: '가상 구매 전환율 비교' })).not.toBeInTheDocument();
    expect(panel.queryByRole('list', { name: '가격 비교' })).not.toBeInTheDocument();
    expect(panel.getByText(/^가격 점검 신호는 없습니다/)).toBeInTheDocument();
  });

  it('완료여도 검사를 통과하지 못한 인사이트는 그리지 않고 실패로 보인다(AIR-006)', () => {
    const { panel } = renderPanel({
      kind: 'job',
      job: {
        ...COMPLETED.job,
        result: {
          ...MOCK_INSIGHT_RESULT,
          checks: { ...MOCK_INSIGHT_RESULT.checks, numbers: 'fail' },
        },
      },
    });
    expect(panel.queryByText('한 줄 결론')).not.toBeInTheDocument();
    expect(panel.getByRole('alert')).toHaveTextContent('리포트를 만들지 못했어요.');
  });

  it('실패(INSIGHT_VALIDATION_FAILED)면 인사이트 대신 실행 ID·다시 시도·대시보드 경로를 보인다(AC-12, Figma 122:2965)', () => {
    const { onRetry, panel } = renderPanel({
      kind: 'job',
      job: {
        jobId: 'job-1',
        status: 'FAILED',
        traceId: MOCK_RUNNING_TRACE_ID,
        error: MOCK_VALIDATION_FAILED,
      },
    });
    expect(panel.getByRole('alert')).toHaveTextContent(
      '리포트를 만들지 못했어요. 생성 중 오류가 발생했어요. 잠시 후 다시 시도해 주세요.',
    );
    expect(panel.getByText('실행 ID run-a7k3m9x2p4 — 문의할 때 알려 주세요.')).toBeInTheDocument();
    expect(panel.getByText('운영자가 실행 ID로 원인을 확인할 수 있어요.')).toBeInTheDocument();
    const retries = panel.getAllByRole('button', { name: '다시 시도' });
    expect(retries).toHaveLength(2);
    fireEvent.click(retries[1]);
    expect(onRetry).toHaveBeenCalledOnce();
    expect(panel.getByRole('link', { name: '대시보드에서 지표 보기' })).toHaveAttribute(
      'href',
      '/biz/admin?tab=dashboard',
    );
    expect(panel.queryByText('한 줄 결론')).not.toBeInTheDocument();
  });

  it('월 예산 상한이면 생성 일시 중단 안내와 대시보드 경로만 보인다(재시도 없음)', () => {
    const { panel } = renderPanel({ kind: 'rejected', error: MOCK_BUDGET_EXCEEDED });
    expect(panel.getByText(/^리포트 생성을 일시 중단했어요\./)).toBeInTheDocument();
    expect(panel.getByRole('link', { name: '대시보드에서 지표 보기' })).toBeInTheDocument();
    expect(panel.queryByRole('button', { name: '다시 시도' })).not.toBeInTheDocument();
  });

  it('ROC-229 수집된 반응이 없어 요청 전부터 데이터 없음이면 안내만 보이고 버튼·링크를 두지 않는다(Figma 511:4970)', () => {
    const { panel } = renderPanel({ kind: 'idle' }, { hasCollectedData: false });
    expect(panel.getByText('데이터 없음')).toBeInTheDocument();
    expect(panel.getByText('아직 이 기간에 조회한 소비자가 없어요')).toBeInTheDocument();
    expect(
      panel.getByText(
        '지금 다시 만들어도 결과는 같아요. 소비자 반응이 쌓인 뒤 다시 만들어 주세요.',
      ),
    ).toBeInTheDocument();
    expect(panel.queryByRole('button')).not.toBeInTheDocument();
    expect(panel.queryByRole('link')).not.toBeInTheDocument();
  });

  describe('ROC-220 표본 부족(NO_DATA) 안내', () => {
    const NO_DATA_JOB: InsightPanelState = {
      kind: 'job',
      job: { jobId: 'job-1', status: 'FAILED', error: MOCK_NO_DATA },
    };

    it.each([
      ['작업 조회의 실패', NO_DATA_JOB],
      ['접수 거절(422)', { kind: 'rejected', error: MOCK_NO_DATA } as InsightPanelState],
    ])(
      '%s: 오류 화면이 아니라 데이터 없음 안내를 보이고 코드·서버 문구·실행 ID는 보이지 않는다',
      (_name, state) => {
        const { panel } = renderPanel(state);
        expect(panel.getByText('데이터 없음')).toBeInTheDocument();
        expect(panel.getByText('아직 이 기간에 조회한 소비자가 없어요')).toBeInTheDocument();
        expect(
          panel.getByText(
            '지금 다시 만들어도 결과는 같아요. 소비자 반응이 쌓인 뒤 다시 만들어 주세요.',
          ),
        ).toBeInTheDocument();
        expect(panel.queryByRole('alert')).not.toBeInTheDocument();
        expect(panel.queryByText(/NO_DATA/)).not.toBeInTheDocument();
        expect(panel.queryByText(MOCK_NO_DATA.message)).not.toBeInTheDocument();
        expect(panel.queryByText(/실행 ID/)).not.toBeInTheDocument();
        expect(panel.queryByRole('link')).not.toBeInTheDocument();
      },
    );

    it('다시 만들기는 강조하지 않는 보조 버튼 하나뿐이고, 누르면 새로 만들기와 같은 요청을 한다', () => {
      const { onRetry, panel } = renderPanel(NO_DATA_JOB);
      const button = panel.getByRole('button', { name: '다시 만들기' });
      expect(panel.getAllByRole('button')).toHaveLength(1);
      expect(button).not.toHaveClass('bg-primary');
      fireEvent.click(button);
      expect(onRetry).toHaveBeenCalledOnce();
    });
  });

  describe('ROC-220 그 외 실패(INSIGHT_FAILED) 안내', () => {
    const FAILED_JOB: InsightPanelState = {
      kind: 'job',
      job: {
        jobId: 'job-1',
        status: 'FAILED',
        traceId: MOCK_RUNNING_TRACE_ID,
        error: MOCK_INSIGHT_FAILED,
      },
    };

    it('생성 중 오류 일반 안내와 운영자 확인 문구를 보이고 코드·서버 문구·시도 횟수는 보이지 않는다', () => {
      const { panel } = renderPanel(FAILED_JOB);
      expect(panel.getByRole('alert')).toHaveTextContent(
        '리포트를 만들지 못했어요. 생성 중 오류가 발생했어요. 잠시 후 다시 시도해 주세요.',
      );
      expect(panel.getByText('운영자가 실행 ID로 원인을 확인할 수 있어요.')).toBeInTheDocument();
      expect(panel.queryByText('운영자에게 실패 알림을 보냈어요.')).not.toBeInTheDocument();
      expect(panel.queryByText(/INSIGHT_FAILED/)).not.toBeInTheDocument();
      expect(panel.queryByText(MOCK_INSIGHT_FAILED.message)).not.toBeInTheDocument();
      expect(panel.queryByText(/데이터 없음|3번/)).not.toBeInTheDocument();
    });

    it('다시 시도를 강조하는 버튼 구성(머리·아래 다시 시도 + 대시보드 보기)은 그대로다', () => {
      const { onRetry, panel } = renderPanel(FAILED_JOB);
      const retries = panel.getAllByRole('button', { name: '다시 시도' });
      expect(retries).toHaveLength(2);
      expect(retries[0]).toHaveClass('bg-primary');
      fireEvent.click(retries[0]);
      expect(onRetry).toHaveBeenCalledOnce();
      expect(panel.getByRole('link', { name: '대시보드에서 지표 보기' })).toBeInTheDocument();
    });

    it('상세 원인이 담긴 이전 코드의 서버 문구는 화면에 보이지 않는다', () => {
      const { panel } = renderPanel({
        kind: 'job',
        job: { jobId: 'job-1', status: 'FAILED', error: MOCK_VALIDATION_FAILED },
      });
      expect(panel.queryByText(/검사를 통과하지 못했습니다/)).not.toBeInTheDocument();
      expect(panel.queryByText(/INSIGHT_VALIDATION_FAILED/)).not.toBeInTheDocument();
      expect(panel.getByRole('alert')).toHaveTextContent('생성 중 오류가 발생했어요.');
    });

    it('실행 ID가 없으면 운영자 확인 문구도 두지 않는다(확인할 단서가 없다)', () => {
      const { panel } = renderPanel({
        kind: 'job',
        job: {
          jobId: 'job-1',
          status: 'FAILED',
          error: { code: 'INSIGHT_FAILED', message: '실패' },
        },
      });
      expect(panel.queryByText(/운영자/)).not.toBeInTheDocument();
      expect(panel.queryByText(/실행 ID/)).not.toBeInTheDocument();
    });
  });

  it('완료인데 검사를 통과하지 못한 경우는 운영자 알림 문구를 보이지 않는다', () => {
    const { panel } = renderPanel({
      kind: 'job',
      job: {
        ...COMPLETED.job,
        result: {
          ...MOCK_INSIGHT_RESULT,
          checks: { ...MOCK_INSIGHT_RESULT.checks, schema: 'fail' },
        },
      },
    });
    expect(panel.queryByText('운영자에게 실패 알림을 보냈어요.')).not.toBeInTheDocument();
  });

  it('"위 판정 카드…" 문구는 판정 카드가 있을 때만 보인다', () => {
    const failed: InsightPanelState = {
      kind: 'job',
      job: { jobId: 'job-1', status: 'FAILED', error: MOCK_VALIDATION_FAILED },
    };
    const { panel } = renderPanel(failed, { hasJudgements: false });
    expect(panel.queryByText(/위 판정 카드/)).not.toBeInTheDocument();
    expect(panel.getByRole('link', { name: '대시보드에서 지표 보기' })).toBeInTheDocument();
  });

  it('모르는 작업 상태가 와도 깨지지 않고 실패로 보인다', () => {
    const unknown = {
      kind: 'job',
      job: { jobId: 'job-1', status: 'WAITING' },
    } as unknown as InsightPanelState;
    const { panel } = renderPanel(unknown);
    expect(panel.getByRole('alert')).toHaveTextContent('리포트를 만들지 못했어요.');
  });

  it('추가 검증 항목·근거 지표 문구가 겹쳐도 목록 key 경고 없이 모두 그린다', () => {
    const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
    try {
      const { insight } = MOCK_INSIGHT_RESULT;
      const { panel } = renderPanel({
        kind: 'job',
        job: {
          ...COMPLETED.job,
          result: {
            ...MOCK_INSIGHT_RESULT,
            insight: {
              ...insight,
              next: ['같은 항목', '같은 항목'],
              evidence: [insight.evidence[0], insight.evidence[0]],
            },
          },
        },
      });
      expect(
        within(panel.getByRole('list', { name: '추가 검증 사항' })).getAllByRole('listitem'),
      ).toHaveLength(2);
      expect(
        within(screen.getByRole('list', { name: '근거 지표 목록' })).getAllByRole('listitem'),
      ).toHaveLength(2);
      const messages = errorSpy.mock.calls.map((args) => args.map(String).join(' '));
      expect(messages.filter((message) => message.includes('same key'))).toEqual([]);
    } finally {
      errorSpy.mockRestore();
    }
  });

  describe('ROC-229 생성 기록(Figma 507:4691·517:5036)', () => {
    const NOW = new Date(MOCK_INSIGHT_NOW);

    it('고른 기간의 기록을 최신순으로 고를 수 있고, 고른 기록의 실행 ID를 머리에 보인다', () => {
      const onSelect = vi.fn();
      const { panel } = renderPanel(COMPLETED, {
        now: NOW,
        history: {
          items: MOCK_INSIGHT_HISTORY,
          selectedId: MOCK_INSIGHT_HISTORY[0].id,
          onSelect,
          canCreateToday: true,
        },
      });
      const select = panel.getByLabelText<HTMLSelectElement>('생성 기록');
      expect(select.value).toBe(MOCK_INSIGHT_HISTORY[0].id);
      expect(
        within(select)
          .getAllByRole('option')
          .map((option) => option.textContent),
      ).toEqual(['2026-10-26 09:12 생성 · 오늘', '2026-10-25 10:40 생성', '2026-10-24 14:05 생성']);
      fireEvent.change(select, { target: { value: MOCK_INSIGHT_HISTORY[2].id } });
      expect(onSelect).toHaveBeenCalledWith(MOCK_INSIGHT_HISTORY[2].id);
    });

    it('ROC-222 서버가 오늘은 더 만들 수 없다(canCreateToday false)고 하면 어느 기록을 보든 새로 만들기를 막고 자정 안내를 보인다', () => {
      const { onCreate, panel } = renderPanel(COMPLETED, {
        now: NOW,
        history: {
          items: MOCK_INSIGHT_HISTORY,
          selectedId: MOCK_INSIGHT_HISTORY[2].id,
          onSelect: () => {},
          canCreateToday: false,
        },
      });
      const button = panel.getByRole('button', { name: '새로 만들기' });
      expect(button).toBeDisabled();
      expect(button).toHaveAccessibleDescription(
        '오늘 이미 만들었어요. 자정(00:00) 이후 다시 만들 수 있어요.',
      );
      fireEvent.click(button);
      expect(onCreate).not.toHaveBeenCalled();
    });

    it('서버가 만들 수 있다(canCreateToday true)고 하면 새로 만들기를 누를 수 있고 하루 한 번 안내를 보인다(Figma 517:5036)', () => {
      const { onCreate, panel } = renderPanel(COMPLETED, {
        now: NOW,
        history: {
          items: MOCK_INSIGHT_PAST_HISTORY,
          selectedId: MOCK_INSIGHT_PAST_HISTORY[0].id,
          onSelect: () => {},
          canCreateToday: true,
        },
      });
      const button = panel.getByRole('button', { name: '새로 만들기' });
      expect(button).toBeEnabled();
      expect(button).toHaveAccessibleDescription(
        '최신 데이터로 새 리포트를 만들 수 있어요. 하루에 한 번 만들 수 있어요.',
      );
      fireEvent.click(button);
      expect(onCreate).toHaveBeenCalledOnce();
      expect(
        within(panel.getByLabelText('생성 기록'))
          .getAllByRole('option')
          .map((option) => option.textContent),
      ).toEqual(['2026-10-25 10:40 생성', '2026-10-24 14:05 생성']);
    });

    it('ROC-222 기록 날짜가 브라우저 시각의 오늘이어도 서버가 만들 수 있다고 하면 버튼은 켜져 있다("· 오늘"은 표시일 뿐)', () => {
      const { panel } = renderPanel(COMPLETED, {
        now: NOW,
        history: {
          items: MOCK_INSIGHT_HISTORY,
          selectedId: MOCK_INSIGHT_HISTORY[0].id,
          onSelect: () => {},
          canCreateToday: true,
        },
      });
      expect(panel.getByRole('button', { name: '새로 만들기' })).toBeEnabled();
      expect(
        panel.getByRole('option', { name: '2026-10-26 09:12 생성 · 오늘' }),
      ).toBeInTheDocument();
    });

    it('ROC-222 지난 기록뿐이어도 서버가 오늘은 더 만들 수 없다고 하면 버튼은 꺼져 있다', () => {
      const { panel } = renderPanel(COMPLETED, {
        now: NOW,
        history: {
          items: MOCK_INSIGHT_PAST_HISTORY,
          selectedId: MOCK_INSIGHT_PAST_HISTORY[0].id,
          onSelect: () => {},
          canCreateToday: false,
        },
      });
      expect(panel.getByRole('button', { name: '새로 만들기' })).toBeDisabled();
    });

    it('ROC-222 기록 없이 요청 전인데 서버가 오늘은 더 만들 수 없다고 하면 리포트 만들기를 막고 자정 안내를 보인다', () => {
      const { onCreate, panel } = renderPanel(
        { kind: 'idle' },
        { history: { items: [], onSelect: () => {}, canCreateToday: false } },
      );
      const button = panel.getByRole('button', { name: '리포트 만들기' });
      expect(button).toBeDisabled();
      expect(button).toHaveAccessibleDescription(
        '오늘 이미 만들었어요. 자정(00:00) 이후 다시 만들 수 있어요.',
      );
      fireEvent.click(button);
      expect(onCreate).not.toHaveBeenCalled();
    });

    it('ROC-222 기록 없는 실패 화면의 다시 시도도 서버가 막으면 함께 막는다', () => {
      const { onRetry, panel } = renderPanel(
        { kind: 'job', job: { jobId: 'job-1', status: 'FAILED', error: MOCK_VALIDATION_FAILED } },
        { history: { items: [], onSelect: () => {}, canCreateToday: false } },
      );
      const retries = panel.getAllByRole('button', { name: '다시 시도' });
      expect(retries).toHaveLength(2);
      for (const retry of retries) {
        expect(retry).toBeDisabled();
        // 막힌 이유를 보이고 두 버튼 모두 그 문장을 설명으로 쓴다.
        expect(retry).toHaveAccessibleDescription(
          '오늘 이미 만들었어요. 자정(00:00) 이후 다시 만들 수 있어요.',
        );
        fireEvent.click(retry);
      }
      expect(
        panel.getAllByText('오늘 이미 만들었어요. 자정(00:00) 이후 다시 만들 수 있어요.'),
      ).toHaveLength(1);
      expect(onRetry).not.toHaveBeenCalled();
    });

    it('ROC-222 기록 없는 실패 화면에서 서버가 만들 수 있다고 하면 다시 시도는 켜져 있고 막힘 안내는 없다', () => {
      const { onRetry, panel } = renderPanel(
        { kind: 'job', job: { jobId: 'job-1', status: 'FAILED', error: MOCK_VALIDATION_FAILED } },
        { history: { items: [], onSelect: () => {}, canCreateToday: true } },
      );
      for (const retry of panel.getAllByRole('button', { name: '다시 시도' })) {
        expect(retry).toBeEnabled();
        expect(retry).not.toHaveAttribute('aria-describedby');
        fireEvent.click(retry);
      }
      expect(onRetry).toHaveBeenCalledTimes(2);
      expect(panel.queryByText(/오늘 이미 만들었어요/)).not.toBeInTheDocument();
    });

    it('고른 기록의 결과만 못 불러오면 기록 고르기·새로 만들기는 두고 리포트 자리에 오류와 다시 시도를 보인다', () => {
      const onRetryHistoryDetail = vi.fn();
      const onSelect = vi.fn();
      const { panel } = renderPanel(
        {
          kind: 'detailError',
          error: { code: 'INTERNAL_ERROR', message: '서버 오류', requestId: 'req_2' },
        },
        {
          now: NOW,
          onRetryHistoryDetail,
          history: {
            items: MOCK_INSIGHT_PAST_HISTORY,
            selectedId: MOCK_INSIGHT_PAST_HISTORY[1].id,
            onSelect,
            canCreateToday: true,
          },
        },
      );
      expect(panel.getByLabelText<HTMLSelectElement>('생성 기록').value).toBe(
        MOCK_INSIGHT_PAST_HISTORY[1].id,
      );
      expect(panel.getByRole('button', { name: '새로 만들기' })).toBeEnabled();
      expect(panel.getByRole('alert')).toHaveTextContent('리포트를 불러오지 못했어요.');
      fireEvent.click(panel.getByRole('button', { name: '다시 시도' }));
      expect(onRetryHistoryDetail).toHaveBeenCalledOnce();
      fireEvent.change(panel.getByLabelText('생성 기록'), {
        target: { value: MOCK_INSIGHT_PAST_HISTORY[0].id },
      });
      expect(onSelect).toHaveBeenCalledWith(MOCK_INSIGHT_PAST_HISTORY[0].id);
    });

    it('ROC-222 PC 시계가 하루 앞서거나 뒤처져도, 시간이 흘러 자정을 지나도 버튼은 서버 값(canCreateToday)만 따른다', () => {
      vi.useFakeTimers();
      try {
        const history = (canCreateToday: boolean) => ({
          items: MOCK_INSIGHT_HISTORY,
          selectedId: MOCK_INSIGHT_HISTORY[0].id,
          onSelect: () => {},
          canCreateToday,
        });
        // 오늘 기록(2026-10-26 09:12 KST)이 있는 날의 하루 뒤·하루 앞·자정 직전의 PC 시계
        for (const clock of [
          '2026-10-27T03:00:00Z',
          '2026-10-25T03:00:00Z',
          '2026-10-26T14:59:30Z',
        ]) {
          vi.setSystemTime(new Date(clock));
          const locked = renderPanel(COMPLETED, { history: history(false) });
          expect(locked.panel.getByRole('button', { name: '새로 만들기' })).toBeDisabled();
          // 자정을 지나도 서버가 풀어 주기 전에는 풀리지 않는다.
          act(() => {
            vi.advanceTimersByTime(31_000);
          });
          expect(locked.panel.getByRole('button', { name: '새로 만들기' })).toBeDisabled();
          cleanup();

          const open = renderPanel(COMPLETED, { history: history(true) });
          expect(open.panel.getByRole('button', { name: '새로 만들기' })).toBeEnabled();
          cleanup();
        }
      } finally {
        vi.useRealTimers();
      }
    });

    it('기록을 불러오는 중이면 자리표시를 보이고 버튼을 두지 않는다', () => {
      renderInRouter(
        <InsightReportPanel
          state={{ kind: 'loading' }}
          reportMeta={REPORT_META}
          onCreate={() => {}}
          onRetry={() => {}}
        />,
      );
      expect(screen.getByRole('status')).toHaveTextContent('생성 기록을 불러오는 중');
      expect(screen.queryByRole('button')).not.toBeInTheDocument();
    });

    it('기록을 불러오지 못하면 오류와 다시 시도를 보인다(Figma에 없음)', () => {
      const onReloadHistory = vi.fn();
      const { panel } = renderPanel(
        {
          kind: 'historyError',
          error: { code: 'INTERNAL_ERROR', message: '서버 오류', requestId: 'req_1' },
        },
        { onReloadHistory },
      );
      expect(panel.getByRole('alert')).toHaveTextContent('생성 기록을 불러오지 못했어요.');
      fireEvent.click(panel.getByRole('button', { name: '다시 시도' }));
      expect(onReloadHistory).toHaveBeenCalledOnce();
    });
  });

  describe('ROC-63 기록이 있는 상품·기간에서 새로 만들기가 실패해도 지난 리포트를 가리지 않는다(Figma 프레임 없음, 122:2965 요소 조합)', () => {
    const NOW = new Date(MOCK_INSIGHT_NOW);
    const PAST = {
      items: MOCK_INSIGHT_PAST_HISTORY,
      selectedId: MOCK_INSIGHT_PAST_HISTORY[0].id,
      onSelect: () => {},
      canCreateToday: true,
    };
    const failure = {
      kind: 'job' as const,
      job: {
        jobId: 'job-9',
        status: 'FAILED' as const,
        traceId: MOCK_RUNNING_TRACE_ID,
        error: MOCK_VALIDATION_FAILED,
      },
    };
    const withFailure = (
      failed: Extract<InsightPanelState, { kind: 'job' | 'rejected' }>,
    ): InsightPanelState => ({ kind: 'reportWithFailure', job: COMPLETED.job, failure: failed });

    it('지난 리포트·생성 기록 드롭다운·새로 만들기는 그대로 두고, 실패 안내는 머리 바로 아래에만 보인다', () => {
      const { panel } = renderPanel(withFailure(failure), { now: NOW, history: PAST });
      expect(panel.getByLabelText<HTMLSelectElement>('생성 기록').value).toBe(PAST.selectedId);
      expect(panel.getByRole('button', { name: '새로 만들기' })).toBeEnabled();
      expect(panel.getAllByRole('heading', { level: 4 })).toHaveLength(6);
      expect(panel.getByText(/^3주 동안 조회자 214명 중 71명이/)).toBeInTheDocument();

      const alert = panel.getByRole('alert');
      // 사용자 확정 문구(Figma 없음): 지난 리포트를 보고 있다는 말을 앞에 붙이고 일반 안내를 잇는다.
      expect(alert).toHaveTextContent(
        '새 리포트를 만들지 못했어요. 아래는 지난 리포트예요. 생성 중 오류가 발생했어요. 잠시 후 다시 시도해 주세요.',
      );
      // 안내는 리포트 안내문(REPORT_NOTICE)·1번 항목보다 앞, 머리(실행 ID 줄)보다 뒤다.
      const order = (a: Element, b: Element) =>
        a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING;
      expect(order(panel.getByText('실행 ID run-q8w2e5r1t9'), alert)).toBeTruthy();
      expect(order(alert, panel.getByText(/^서버 판정을 근거로 쓴 리포트입니다/))).toBeTruthy();
      expect(order(alert, panel.getByRole('heading', { level: 4, name: /관심도/ }))).toBeTruthy();
      // 실패 안내는 한 번만 보인다(리포트 칸 위·아래로 나뉘지 않는다).
      expect(panel.getAllByRole('alert')).toHaveLength(1);
    });

    it('사유·실행 ID·운영자 알림·판정 카드 문구와 다시 시도·대시보드 링크를 보인다(AC-12)', () => {
      const { onRetry, panel } = renderPanel(withFailure(failure), {
        now: NOW,
        history: PAST,
      });
      expect(
        panel.getByText('실행 ID run-a7k3m9x2p4 — 문의할 때 알려 주세요.'),
      ).toBeInTheDocument();
      expect(panel.getByText('운영자가 실행 ID로 원인을 확인할 수 있어요.')).toBeInTheDocument();
      expect(
        panel.getByText('위 판정 카드와 대시보드 탭의 지표는 그대로 볼 수 있어요.'),
      ).toBeInTheDocument();
      expect(panel.getByRole('link', { name: '대시보드에서 지표 보기' })).toHaveAttribute(
        'href',
        '/biz/admin?tab=dashboard',
      );
      // 머리에는 새로 만들기가 있고 위쪽 다시 시도는 없다. 다시 시도는 안내 아래 한 곳이다.
      const retry = panel.getByRole('button', { name: '다시 시도' });
      fireEvent.click(retry);
      expect(onRetry).toHaveBeenCalledOnce();
    });

    it('실패한 생성은 저장되지 않으므로 같은 날에도 다시 시도할 수 있다(오늘 기록이 없을 때)', () => {
      const { onRetry, panel } = renderPanel(withFailure(failure), {
        now: NOW,
        history: PAST,
      });
      const retry = panel.getByRole('button', { name: '다시 시도' });
      expect(retry).toBeEnabled();
      fireEvent.click(retry);
      expect(onRetry).toHaveBeenCalledOnce();
      expect(panel.getByRole('button', { name: '새로 만들기' })).toBeEnabled();
    });

    it('서버가 오늘은 더 만들 수 없다고 하면 새로 만들기와 같이 다시 시도도 막는다(하루 한 번 규칙 그대로, ROC-222)', () => {
      const { onRetry, panel } = renderPanel(withFailure(failure), {
        now: NOW,
        history: {
          items: MOCK_INSIGHT_HISTORY,
          selectedId: MOCK_INSIGHT_HISTORY[0].id,
          onSelect: () => {},
          canCreateToday: false,
        },
      });
      expect(panel.getByRole('button', { name: '새로 만들기' })).toBeDisabled();
      const retry = panel.getByRole('button', { name: '다시 시도' });
      expect(retry).toBeDisabled();
      fireEvent.click(retry);
      expect(onRetry).not.toHaveBeenCalled();
    });

    it('월 예산 상한이면 지난 리포트는 그대로 두고 머리 아래에 일시 중단 안내만 보인다(다시 시도 없음)', () => {
      const { panel } = renderPanel(
        withFailure({ kind: 'rejected', error: MOCK_BUDGET_EXCEEDED }),
        { now: NOW, history: PAST },
      );
      expect(panel.getAllByRole('heading', { level: 4 })).toHaveLength(6);
      expect(panel.getByLabelText('생성 기록')).toBeInTheDocument();
      expect(panel.getByText(/^리포트 생성을 일시 중단했어요\./)).toBeInTheDocument();
      expect(panel.getByRole('link', { name: '대시보드에서 지표 보기' })).toBeInTheDocument();
      expect(panel.queryByRole('button', { name: '다시 시도' })).not.toBeInTheDocument();
      expect(panel.getByRole('button', { name: '새로 만들기' })).toBeEnabled();
    });

    it('실패한 뒤 다른 기록을 고르는 동안(불러오는 중)에도 같은 실패 안내가 남는다', () => {
      // 불러오는 중에는 리포트 칸(region)이 없어 화면 전체에서 찾는다.
      const onRetry = vi.fn();
      renderInRouter(
        <InsightReportPanel
          state={{ kind: 'loading', failure }}
          reportMeta={REPORT_META}
          onCreate={() => {}}
          onRetry={onRetry}
          hasJudgements
          now={NOW}
          history={PAST}
        />,
      );
      expect(screen.getByRole('status')).toHaveTextContent('생성 기록을 불러오는 중');
      // 아래에 지난 리포트가 아직 없어 "아래는 지난 리포트예요."는 뺀다(사용자 확정 문구).
      const alert = screen.getByRole('alert');
      expect(alert).toHaveTextContent(
        '새 리포트를 만들지 못했어요. 생성 중 오류가 발생했어요. 잠시 후 다시 시도해 주세요.',
      );
      expect(alert).not.toHaveTextContent('아래는 지난 리포트예요');
      fireEvent.click(screen.getByRole('button', { name: '다시 시도' }));
      expect(onRetry).toHaveBeenCalledOnce();
    });

    it('실패 없이 불러오는 중이면 자리표시만 보인다(기존 모양)', () => {
      renderInRouter(
        <InsightReportPanel
          state={{ kind: 'loading' }}
          reportMeta={REPORT_META}
          onCreate={() => {}}
          onRetry={() => {}}
        />,
      );
      expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    });

    it('실패한 뒤 고른 기록의 결과를 못 불러와도 머리 아래 실패 안내와 결과 조회 오류가 함께 보인다', () => {
      const onRetryHistoryDetail = vi.fn();
      const { onRetry, panel } = renderPanel(
        {
          kind: 'detailError',
          error: { code: 'INTERNAL_ERROR', message: '서버 오류' },
          failure,
        },
        { now: NOW, history: PAST, onRetryHistoryDetail },
      );
      expect(panel.getByLabelText('생성 기록')).toBeInTheDocument();
      const alerts = panel.getAllByRole('alert');
      expect(alerts).toHaveLength(2);
      // 결과를 못 불러와 지난 리포트가 보이지 않으므로 "아래는 지난 리포트예요."는 뺀다(사용자 확정 문구).
      expect(alerts[0]).toHaveTextContent(
        '새 리포트를 만들지 못했어요. 생성 중 오류가 발생했어요. 잠시 후 다시 시도해 주세요.',
      );
      expect(alerts[0]).not.toHaveTextContent('아래는 지난 리포트예요');
      expect(alerts[1]).toHaveTextContent('리포트를 불러오지 못했어요. 서버 오류');
      // 안내(머리 아래)가 결과 조회 오류보다 위, 각 다시 시도는 자기 일만 한다.
      const [failureRetry, detailRetry] = panel.getAllByRole('button', { name: '다시 시도' });
      fireEvent.click(failureRetry);
      expect(onRetry).toHaveBeenCalledOnce();
      expect(onRetryHistoryDetail).not.toHaveBeenCalled();
      fireEvent.click(detailRetry);
      expect(onRetryHistoryDetail).toHaveBeenCalledOnce();
    });

    it('판정 카드가 없으면 "위 판정 카드…" 문구를 뺀다', () => {
      const { panel } = renderPanel(withFailure(failure), {
        now: NOW,
        history: PAST,
        hasJudgements: false,
      });
      expect(panel.queryByText(/위 판정 카드/)).not.toBeInTheDocument();
    });

    it('실패 안내가 없는 완료 리포트에는 안내를 그리지 않는다', () => {
      const { panel } = renderPanel(COMPLETED, { now: NOW, history: PAST });
      expect(panel.queryByRole('alert')).not.toBeInTheDocument();
      expect(panel.queryByRole('button', { name: '다시 시도' })).not.toBeInTheDocument();
    });

    it('기록이 없을 때(작업 상태 그대로)는 지금처럼 리포트 칸 전체에 실패 화면을 보인다', () => {
      const { panel } = renderPanel(failure, { now: NOW });
      expect(panel.queryByLabelText('생성 기록')).not.toBeInTheDocument();
      expect(panel.queryByRole('heading', { level: 4 })).not.toBeInTheDocument();
      expect(panel.getAllByRole('button', { name: '다시 시도' })).toHaveLength(2);
    });
  });

  describe('소표본(고유 조회자 30명 미만)이어도 만들 수 있고 표본이 적다는 것을 보인다', () => {
    const SMALL_META = { ...REPORT_META, uniqueViewers: 19 };
    const WARNING =
      '표본이 적어요 · 고유 조회자 19명(30명 미만). 고객군별 결론 없이 참고용으로 봐 주세요.';

    it('요청 전: 경고를 보이고 리포트 만들기는 그대로 누를 수 있다', () => {
      const { onCreate, panel } = renderPanel(
        { kind: 'idle' },
        { reportMeta: SMALL_META, isSmallSample: true },
      );
      expect(panel.getByText(WARNING)).toBeInTheDocument();
      const create = panel.getByRole('button', { name: '리포트 만들기' });
      expect(create).toBeEnabled();
      fireEvent.click(create);
      expect(onCreate).toHaveBeenCalledOnce();
    });

    it('생성 중에도 경고를 보인다', () => {
      const { panel } = renderPanel(
        { kind: 'job', job: { jobId: 'job-1', status: 'RUNNING', traceId: 'run-1' } },
        { reportMeta: SMALL_META, isSmallSample: true },
      );
      expect(panel.getByText(WARNING)).toBeInTheDocument();
    });

    it('완료 리포트에도 경고를 남긴다', () => {
      const { panel } = renderPanel(COMPLETED, { reportMeta: SMALL_META, isSmallSample: true });
      expect(panel.getByText(WARNING)).toBeInTheDocument();
    });

    it('표본이 충분하면 경고와 표시가 없다', () => {
      const { panel } = renderPanel(COMPLETED);
      expect(panel.queryByText(/^표본이 적어요/)).not.toBeInTheDocument();
    });
  });
});

describe('ROC-64 실패 후 30초 동안 다시 시도를 막는다(isRetryWaiting)', () => {
  // TC 시나리오 없음: ROC-64 — 실패한 뒤 같은 상품·기간의 다시 시도는 30초 동안 막히고 "잠시 후 다시 시도해 주세요."를 보인다(qa 시나리오 추가 요청).
  const WAIT_SENTENCE = '잠시 후 다시 시도해 주세요.';
  const LOCK_HINT = '오늘 이미 만들었어요. 자정(00:00) 이후 다시 만들 수 있어요.';
  const GENERATION_FAILED: InsightPanelState = {
    kind: 'job',
    job: { jobId: 'job-1', status: 'FAILED', error: MOCK_INSIGHT_FAILED },
  };
  /** 요청 단계 실패. 서버 문구에 "잠시 후 다시 시도해 주세요."가 없다(429 등). */
  const REQUEST_REJECTED_ERROR = { code: 'RATE_LIMITED', message: '요청이 너무 많아요.' };
  const REQUEST_REJECTED = { kind: 'rejected' as const, error: REQUEST_REJECTED_ERROR };
  const NO_HISTORY = (canCreateToday: boolean) => ({
    items: [],
    onSelect: () => {},
    canCreateToday,
  });

  it('실패 문구가 이미 그 문장을 담고 있으면 같은 문장을 한 번만 보이고, 두 다시 시도 버튼이 그 문구를 설명으로 쓴다', () => {
    const { onRetry, panel } = renderPanel(GENERATION_FAILED, { isRetryWaiting: true });
    expect(panel.getAllByText(new RegExp(WAIT_SENTENCE))).toHaveLength(1);
    const retries = panel.getAllByRole('button', { name: '다시 시도' });
    expect(retries).toHaveLength(2);
    for (const retry of retries) {
      expect(retry).toBeDisabled();
      expect(retry).toHaveAccessibleDescription(
        '리포트를 만들지 못했어요. 생성 중 오류가 발생했어요. 잠시 후 다시 시도해 주세요.',
      );
      fireEvent.click(retry);
    }
    expect(onRetry).not.toHaveBeenCalled();
  });

  it('실패 문구에 그 문장이 없으면(요청 단계 실패) 문장을 한 번 덧붙이고 버튼이 설명으로 쓴다', () => {
    const { panel } = renderPanel(REQUEST_REJECTED, { isRetryWaiting: true });
    expect(panel.getAllByText(WAIT_SENTENCE)).toHaveLength(1);
    for (const retry of panel.getAllByRole('button', { name: '다시 시도' })) {
      expect(retry).toBeDisabled();
      expect(retry).toHaveAccessibleDescription(WAIT_SENTENCE);
    }
  });

  it('남은 초는 보이지 않는다', () => {
    const { panel } = renderPanel(REQUEST_REJECTED, { isRetryWaiting: true });
    expect(panel.queryByText(/\d+\s*초/)).not.toBeInTheDocument();
  });

  it('기다리지 않을 때는 켜져 있고 덧붙인 문장도 설명도 없다', () => {
    const { onRetry, panel } = renderPanel(REQUEST_REJECTED, { isRetryWaiting: false });
    expect(panel.queryByText(WAIT_SENTENCE)).not.toBeInTheDocument();
    for (const retry of panel.getAllByRole('button', { name: '다시 시도' })) {
      expect(retry).toBeEnabled();
      expect(retry).not.toHaveAttribute('aria-describedby');
    }
    fireEvent.click(panel.getAllByRole('button', { name: '다시 시도' })[0]);
    expect(onRetry).toHaveBeenCalledOnce();
  });

  it('하루 한 번 제한과 같이 걸리면 하루 한 번 제한 안내만 보인다(덧붙인 문장 없음)', () => {
    const { panel } = renderPanel(REQUEST_REJECTED, {
      isRetryWaiting: true,
      history: NO_HISTORY(false),
    });
    expect(panel.getAllByText(LOCK_HINT)).toHaveLength(1);
    expect(panel.queryByText(WAIT_SENTENCE)).not.toBeInTheDocument();
    for (const retry of panel.getAllByRole('button', { name: '다시 시도' })) {
      expect(retry).toBeDisabled();
      expect(retry).toHaveAccessibleDescription(LOCK_HINT);
    }
  });

  describe('지난 리포트가 보이는 중의 실패(머리의 새로 만들기도 같이 막는다)', () => {
    const NOW = new Date(MOCK_INSIGHT_NOW);
    const PAST = (canCreateToday: boolean) => ({
      items: MOCK_INSIGHT_PAST_HISTORY,
      selectedId: MOCK_INSIGHT_PAST_HISTORY[0].id,
      onSelect: () => {},
      canCreateToday,
    });
    const withFailure = (failure: InsightPanelState): InsightPanelState => ({
      kind: 'reportWithFailure',
      job: COMPLETED.job,
      failure: failure as Extract<InsightPanelState, { kind: 'job' | 'rejected' }>,
    });

    it('안내 아래 다시 시도와 머리의 새로 만들기를 막고, 둘 다 같은 한 문장을 설명으로 쓴다', () => {
      const { onCreate, onRetry, panel } = renderPanel(withFailure(REQUEST_REJECTED), {
        isRetryWaiting: true,
        now: NOW,
        history: PAST(true),
      });
      const create = panel.getByRole('button', { name: '새로 만들기' });
      const retry = panel.getByRole('button', { name: '다시 시도' });
      for (const button of [create, retry]) {
        expect(button).toBeDisabled();
        expect(button).toHaveAccessibleDescription(WAIT_SENTENCE);
        fireEvent.click(button);
      }
      expect(onCreate).not.toHaveBeenCalled();
      expect(onRetry).not.toHaveBeenCalled();
      // 같은 문장은 한 번만 보이고, 머리의 "만들 수 있어요" 안내는 대기 동안 빠진다.
      expect(panel.getAllByText(WAIT_SENTENCE)).toHaveLength(1);
      expect(panel.queryByText(/최신 데이터로 새 리포트를 만들 수 있어요/)).not.toBeInTheDocument();
    });

    it('실패 문구가 그 문장을 이미 담고 있으면 두 버튼이 그 문구를 설명으로 쓰고 문장을 더 만들지 않는다', () => {
      const { panel } = renderPanel(withFailure(GENERATION_FAILED), {
        isRetryWaiting: true,
        now: NOW,
        history: PAST(true),
      });
      expect(panel.getAllByText(new RegExp(WAIT_SENTENCE))).toHaveLength(1);
      for (const name of ['새로 만들기', '다시 시도']) {
        const button = panel.getByRole('button', { name });
        expect(button).toBeDisabled();
        expect(button).toHaveAccessibleDescription(
          /^새 리포트를 만들지 못했어요\. 아래는 지난 리포트예요\. 생성 중 오류가 발생했어요\. 잠시 후 다시 시도해 주세요\.$/,
        );
      }
    });

    it('기다리지 않으면 새로 만들기는 켜져 있고 기존 안내를 보인다', () => {
      const { panel } = renderPanel(withFailure(REQUEST_REJECTED), {
        isRetryWaiting: false,
        now: NOW,
        history: PAST(true),
      });
      expect(panel.getByRole('button', { name: '새로 만들기' })).toBeEnabled();
      expect(panel.getByText(/최신 데이터로 새 리포트를 만들 수 있어요/)).toBeInTheDocument();
    });

    it('하루 한 번 제한이 먼저다. 제한 안내만 보이고 대기 문장은 없다', () => {
      const { panel } = renderPanel(withFailure(REQUEST_REJECTED), {
        isRetryWaiting: true,
        now: NOW,
        history: PAST(false),
      });
      expect(panel.getByRole('button', { name: '새로 만들기' })).toHaveAccessibleDescription(
        LOCK_HINT,
      );
      expect(panel.getByRole('button', { name: '다시 시도' })).toBeDisabled();
      expect(panel.queryByText(WAIT_SENTENCE)).not.toBeInTheDocument();
    });

    it('하루 한 번 제한으로 막힌 안내 아래 다시 시도는 머리의 제한 안내를 설명으로 쓰고, 없는 id를 가리키지 않는다', () => {
      const { panel } = renderPanel(withFailure(GENERATION_FAILED), {
        now: NOW,
        history: PAST(false),
      });
      const retry = panel.getByRole('button', { name: '다시 시도' });
      expect(retry).toBeDisabled();
      expect(retry).toHaveAccessibleDescription(LOCK_HINT);
      // 이 화면의 모든 aria-describedby는 실제로 있는 요소를 가리킨다.
      for (const element of document.querySelectorAll('[aria-describedby]')) {
        for (const id of element.getAttribute('aria-describedby')!.split(' ')) {
          expect(document.getElementById(id)).not.toBeNull();
        }
      }
    });

    it('고른 기록의 결과를 못 불러온 화면(detailError)의 머리 새로 만들기도 막는다', () => {
      const { panel } = renderPanel(
        {
          kind: 'reportWithFailure',
          job: COMPLETED.job,
          failure: { kind: 'rejected', error: REQUEST_REJECTED_ERROR },
        },
        {
          isRetryWaiting: true,
          now: NOW,
          history: {
            ...PAST(true),
            selected: { status: 'error', error: { code: 'INTERNAL_ERROR', message: '서버 오류' } },
          } as InsightReportPanelProps['history'],
        },
      );
      expect(panel.getByRole('button', { name: '새로 만들기' })).toBeDisabled();
      expect(panel.getAllByText(WAIT_SENTENCE)).toHaveLength(1);
    });
  });

  it('표본 부족(NO_DATA)의 다시 만들기와 예산 상한 안내는 대기 대상이 아니다', () => {
    const noData = renderPanel(
      { kind: 'rejected', error: MOCK_NO_DATA },
      { isRetryWaiting: true, hasCollectedData: true },
    );
    expect(noData.panel.getByRole('button', { name: '다시 만들기' })).toBeEnabled();
    cleanup();

    const paused = renderPanel(
      { kind: 'rejected', error: MOCK_BUDGET_EXCEEDED },
      { isRetryWaiting: true },
    );
    expect(paused.panel.queryByText(WAIT_SENTENCE)).not.toBeInTheDocument();
    expect(paused.panel.queryByRole('button', { name: '다시 시도' })).not.toBeInTheDocument();
  });
});
