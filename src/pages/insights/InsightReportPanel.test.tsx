import { fireEvent, screen, within } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { renderInRouter } from '../../test/renderInRouter';
import { InsightReportPanel, type InsightReportPanelProps } from './InsightReportPanel';
import {
  MOCK_BUDGET_EXCEEDED,
  MOCK_INSIGHT_RESULT,
  MOCK_NO_DATA,
  MOCK_RUNNING_TRACE_ID,
  MOCK_VALIDATION_FAILED,
} from './insightMocks';
import type { InsightPanelState } from './insightTypes';

const REPORT_META: InsightReportPanelProps['reportMeta'] = {
  productName: '불향 마라 비빔면',
  range: { from: '2026-10-05', to: '2026-10-25' },
  uniqueViewers: 214,
  price: 4900,
};

function renderPanel(state: InsightPanelState, props: Partial<InsightReportPanelProps> = {}) {
  const onCreate = vi.fn();
  const onRetry = vi.fn();
  renderInRouter(
    <InsightReportPanel
      state={state}
      reportMeta={REPORT_META}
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

  it('생성 중(RUNNING)이면 단계 진행과 실행 ID를 보이고 버튼은 누를 수 없다(Figma 122:2797)', () => {
    const { panel } = renderPanel({
      kind: 'job',
      job: { jobId: 'job-1', status: 'RUNNING', traceId: MOCK_RUNNING_TRACE_ID },
    });
    expect(panel.getByRole('button', { name: '생성 중…' })).toBeDisabled();
    const steps = within(panel.getByRole('list', { name: '리포트 생성 단계' }));
    expect(steps.getAllByRole('listitem')).toHaveLength(4);
    expect(steps.getByText('리포트 문장 작성').closest('li')).toHaveAttribute(
      'aria-current',
      'step',
    );
    expect(
      panel.getByText(
        '실행 ID run-a7k3m9x2p4 · 보통 30초 안에 끝나요. 그동안 대시보드 탭에서 지표를 직접 볼 수 있어요.',
      ),
    ).toBeInTheDocument();
    expect(panel.queryByText('한 줄 결론')).not.toBeInTheDocument();
  });

  it('접수 직후(CREATED)에는 1단계가 현재이고, 실행 ID가 아직 없으면 안내만 보인다', () => {
    const { panel } = renderPanel({ kind: 'job', job: { jobId: 'job-1', status: 'CREATED' } });
    expect(panel.getByText('지표 집계 · 서버 판정 불러오기').closest('li')).toHaveAttribute(
      'aria-current',
      'step',
    );
    expect(panel.getByText(/^보통 30초 안에 끝나요/)).toBeInTheDocument();
    expect(panel.queryByText(/실행 ID/)).not.toBeInTheDocument();
  });

  it('완료면 한 줄 결론과 7개 항목·근거 표·추가 검증 목록·실행 ID와 검사 통과를 보인다(Figma 119:2382)', () => {
    const { onCreate, panel } = renderPanel(COMPLETED);

    fireEvent.click(panel.getByRole('button', { name: '다시 만들기' }));
    expect(onCreate).toHaveBeenCalledOnce();
    expect(
      panel.getByRole('heading', { name: '불향 마라 비빔면 수요 검증 리포트' }),
    ).toBeInTheDocument();
    expect(
      panel.getByText('2026-10-05 ~ 2026-10-25 · 3주 · 고유 조회자 214명 · 테스트 가격 4,900원'),
    ).toBeInTheDocument();
    expect(panel.getByText('한 줄 결론')).toBeInTheDocument();
    expect(panel.getByText(/^출시 검토를 이어 갈 근거는 있습니다/)).toBeInTheDocument();
    expect(panel.getAllByRole('heading', { level: 5 }).map((h) => h.textContent)).toEqual([
      '1. 관심도 · 가상 구매 반응 요약',
      '2. 근거 지표 · 집계 대조 일치',
      '3. 핵심 타깃',
      '4. 가격 개선 방향',
      '5. 표본 한계',
      '6. 위험 요인',
      '7. 추가 검증 사항',
    ]);

    const table = within(panel.getByRole('table'));
    const row = (name: string) => within(table.getByRole('row', { name: new RegExp(`^${name}`) }));
    expect(row('고유 조회자 수').getByText('214')).toBeInTheDocument();
    expect(row('가상 구매 전환율').getByText('33.2%')).toBeInTheDocument();
    expect(row('기존 상품 대비 상대 반응').getByText('1.51')).toBeInTheDocument();
    expect(row('고유 조회자 수').getByText('일치')).toBeInTheDocument();
    expect(table.getAllByRole('row')).toHaveLength(9);

    const next = within(panel.getByRole('list', { name: '추가 검증 사항' }));
    expect(next.getAllByRole('listitem')).toHaveLength(3);
    expect(
      panel.getByText(
        '실행 ID run-q8w2e5r1t9 · 스키마 · 인용 수치 · 금지 표현 · 소표본 근거 · 판정 일치 검사 통과 · 2026-10-26 09:12 생성',
      ),
    ).toBeInTheDocument();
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
      '리포트를 만들지 못했어요. 3번 시도 모두 검사를 통과하지 못했습니다.',
    );
    expect(panel.getByText('실행 ID run-a7k3m9x2p4 — 문의할 때 알려 주세요.')).toBeInTheDocument();
    expect(panel.getByText('운영자에게 실패 알림을 보냈어요.')).toBeInTheDocument();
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

  it('반응이 없으면(NO_DATA) "아직 수집된 반응이 없습니다."를 보인다', () => {
    const { panel } = renderPanel({ kind: 'rejected', error: MOCK_NO_DATA });
    expect(panel.getByText('아직 수집된 반응이 없습니다.')).toBeInTheDocument();
    expect(panel.queryByRole('button', { name: '다시 시도' })).not.toBeInTheDocument();
  });

  it('ROC-181 운영 기간 일부(진열일 이후)를 골랐으면 반응 없음 안내가 "고른 기간에 수집된 반응이 없습니다."다', () => {
    const { panel } = renderPanel(
      { kind: 'rejected', error: MOCK_NO_DATA },
      { isPartialPeriod: true },
    );
    expect(panel.getByText('고른 기간에 수집된 반응이 없습니다.')).toBeInTheDocument();
    expect(panel.queryByText('아직 수집된 반응이 없습니다.')).not.toBeInTheDocument();
  });

  it('운영자 알림 문구는 FAILED이면서 시도 횟수(attempts)가 있을 때만 보인다', () => {
    const failedWithout = {
      kind: 'job' as const,
      job: {
        jobId: 'job-1',
        status: 'FAILED' as const,
        error: { code: 'AI_UNAVAILABLE', message: '실패' },
      },
    };
    const { panel } = renderPanel(failedWithout);
    expect(panel.queryByText('운영자에게 실패 알림을 보냈어요.')).not.toBeInTheDocument();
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
      expect(within(panel.getByRole('table')).getAllByRole('row')).toHaveLength(3);
      const messages = errorSpy.mock.calls.map((args) => args.map(String).join(' '));
      expect(messages.filter((message) => message.includes('same key'))).toEqual([]);
    } finally {
      errorSpy.mockRestore();
    }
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

    it('완료 리포트는 경고와 함께 머리 메타에 표본 적음·참고용 표시를 남긴다', () => {
      const { panel } = renderPanel(COMPLETED, { reportMeta: SMALL_META, isSmallSample: true });
      expect(panel.getByText(WARNING)).toBeInTheDocument();
      expect(
        panel.getByText(
          '2026-10-05 ~ 2026-10-25 · 3주 · 고유 조회자 19명(표본 부족 · 참고용) · 테스트 가격 4,900원',
        ),
      ).toBeInTheDocument();
    });

    it('표본이 충분하면 경고와 표시가 없다', () => {
      const { panel } = renderPanel(COMPLETED);
      expect(panel.queryByText(/^표본이 적어요/)).not.toBeInTheDocument();
      expect(panel.queryByText(/표본 부족 · 참고용/)).not.toBeInTheDocument();
    });
  });
});
