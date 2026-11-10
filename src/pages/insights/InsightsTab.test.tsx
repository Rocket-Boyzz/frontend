import { fireEvent, screen, within } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { renderInRouter } from '../../test/renderInRouter';
import {
  MOCK_COMPANY_PRODUCTS,
  MOCK_DASHBOARD_PERIODS,
  mockEmptyPeriodMetrics,
  mockProductMetrics,
} from '../dashboard/dashboardMocks';
import {
  MOCK_BUDGET_EXCEEDED,
  MOCK_INSIGHT_HISTORY,
  MOCK_INSIGHT_NOW,
  MOCK_INSIGHT_PAST_HISTORY,
  MOCK_INSIGHT_RESULT,
  MOCK_NO_DATA,
  MOCK_RUNNING_TRACE_ID,
  MOCK_VALIDATION_FAILED,
} from './insightMocks';
import { InsightsTab, type InsightsTabProps } from './InsightsTab';
import type { InsightPanelState } from './insightTypes';

const [PRODUCT] = MOCK_COMPANY_PRODUCTS;
const [ALL] = MOCK_DASHBOARD_PERIODS;

const COMPLETED: InsightPanelState = {
  kind: 'job',
  job: { jobId: 'job-1', status: 'COMPLETED', traceId: 'run-1', result: MOCK_INSIGHT_RESULT },
};

const BASE: InsightsTabProps = {
  products: MOCK_COMPANY_PRODUCTS,
  selectedProductId: PRODUCT.id,
  onProductChange: () => {},
  periods: MOCK_DASHBOARD_PERIODS,
  selectedPeriodId: ALL.id,
  onPeriodChange: () => {},
  metrics: mockProductMetrics(PRODUCT.id, ALL, 'week'),
  insight: { kind: 'idle' },
  onCreateInsight: () => {},
  onRetryInsight: () => {},
};

function renderTab(props: Partial<InsightsTabProps> = {}) {
  return renderInRouter(<InsightsTab {...BASE} {...props} />);
}

describe('ROC-61 SCR-023 AI 인사이트 탭(Figma 119:2023)', () => {
  it('상품·기간 선택(추이 단위 없음), 서버 판정 카드, 리포트 칸을 차례로 그린다', () => {
    renderTab();
    expect(screen.getByRole('heading', { name: '불향 마라 비빔면' })).toBeInTheDocument();
    expect(screen.getByLabelText('상품')).toBeInTheDocument();
    expect(screen.getByLabelText('기간')).toBeInTheDocument();
    expect(screen.queryByRole('group', { name: '추이 단위' })).not.toBeInTheDocument();
    expect(screen.getByRole('list', { name: '서버 판정' })).toBeInTheDocument();
    expect(screen.getByRole('region', { name: 'AI 인사이트 리포트' })).toBeInTheDocument();
  });

  it('서버 판정 카드 5장에 이름·판정·근거를 보인다(Figma 119:2356)', () => {
    renderTab();
    const cards = within(screen.getByRole('list', { name: '서버 판정' })).getAllByRole('listitem');
    expect(cards.map((card) => card.querySelector('p')?.textContent)).toEqual([
      '표본 충분도',
      '카테고리 대비 반응',
      '기간 추이',
      '핵심 타깃',
      '가격 검토 방향',
    ]);
    expect(within(cards[0]).getByText('판정 가능')).toBeInTheDocument();
    expect(within(cards[0]).getByText('고유 조회자 214명 (100명 이상)')).toBeInTheDocument();
    expect(within(cards[2]).getByText('안정')).toHaveClass('text-point-ink');
  });

  it('응답에 판정 카드가 없으면 카드 줄을 그리지 않는다', () => {
    const metrics = mockProductMetrics(PRODUCT.id, ALL, 'week')!;
    renderTab({
      metrics: { ...metrics, proposed: { ...metrics.proposed, judgements: undefined } },
    });
    expect(screen.queryByRole('list', { name: '서버 판정' })).not.toBeInTheDocument();
    expect(screen.getByRole('region', { name: 'AI 인사이트 리포트' })).toBeInTheDocument();
  });

  it('리포트 만들기를 누르면 알린다', () => {
    const onCreateInsight = vi.fn();
    renderTab({ onCreateInsight });
    fireEvent.click(screen.getByRole('button', { name: '리포트 만들기' }));
    expect(onCreateInsight).toHaveBeenCalledOnce();
  });

  it('처음 불러오는 중이면 자리표시를 보인다', () => {
    renderTab({ metrics: undefined, isLoading: true });
    expect(screen.getByRole('status')).toHaveTextContent('AI 인사이트를 불러오는 중');
    expect(screen.queryByLabelText('상품')).not.toBeInTheDocument();
  });

  it('지표만 다시 불러오는 중이면 조건 선택은 두고 아래만 자리표시로 바꾼다', () => {
    renderTab({ metrics: undefined, isMetricsLoading: true });
    expect(screen.getByLabelText('기간')).toBeInTheDocument();
    expect(screen.getByRole('status')).toHaveTextContent('판정을 불러오는 중');
    expect(screen.queryByRole('region', { name: 'AI 인사이트 리포트' })).not.toBeInTheDocument();
  });

  it('지표 조회 오류면 다시 시도할 수 있다', () => {
    const onRetry = vi.fn();
    renderTab({ metrics: undefined, error: { requestId: 'req_1' }, onRetry });
    expect(screen.getByRole('alert')).toHaveTextContent('대시보드를 불러오지 못했어요.');
    fireEvent.click(screen.getByRole('button', { name: '다시 시도' }));
    expect(onRetry).toHaveBeenCalledOnce();
  });

  it('상품 목록 조회가 실패하면 "상품 없음" 대신 오류와 다시 시도를 보인다', () => {
    const onRetry = vi.fn();
    renderTab({
      products: [],
      selectedProductId: undefined,
      metrics: undefined,
      error: {},
      onRetry,
    });
    expect(screen.getByRole('alert')).toHaveTextContent('대시보드를 불러오지 못했어요.');
    expect(
      screen.queryByRole('heading', { name: '아직 진열된 상품이 없어요' }),
    ).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: '다시 시도' }));
    expect(onRetry).toHaveBeenCalledOnce();
  });

  it('진열한 상품이 없으면 상품 만들기 안내를 보인다', () => {
    renderTab({ products: [], selectedProductId: undefined, metrics: undefined });
    expect(screen.getByRole('heading', { name: '아직 진열된 상품이 없어요' })).toBeInTheDocument();
  });

  it('고른 상품·기간이 소표본이면(응답 smallSample 먼저) 리포트 칸에 경고를 보이고 만들기는 막지 않는다', () => {
    const metrics = mockProductMetrics(PRODUCT.id, ALL, 'week')!;
    renderTab({ metrics: { ...metrics, core: { ...metrics.core, smallSample: true } } });
    const panel = within(screen.getByRole('region', { name: 'AI 인사이트 리포트' }));
    expect(panel.getByText(/^표본이 적어요 · 고유 조회자 214명\(30명 미만\)/)).toBeInTheDocument();
    expect(panel.getByRole('button', { name: '리포트 만들기' })).toBeEnabled();
  });

  it('고유 조회자 0명(core 모두 0)이면 소표본 경고 대신 데이터 없음 안내를 보이고 판정 카드·버튼을 두지 않는다(ROC-229, Figma 511:4970)', () => {
    const metrics = mockProductMetrics(PRODUCT.id, ALL, 'week')!;
    renderTab({
      metrics: {
        ...metrics,
        core: { views: 0, purchases: 0, uniqueViewers: 0, uniqueBuyers: 0 },
        conversionRate: null,
      },
    });
    const panel = within(screen.getByRole('region', { name: 'AI 인사이트 리포트' }));
    expect(panel.getByText('아직 이 기간에 조회한 소비자가 없어요')).toBeInTheDocument();
    expect(panel.queryByText(/^표본이 적어요/)).not.toBeInTheDocument();
    expect(panel.queryByRole('button')).not.toBeInTheDocument();
    expect(screen.queryByRole('list', { name: '서버 판정' })).not.toBeInTheDocument();
  });

  it('ROC-181 진열일 이후부터 고른 기간에 반응이 없어도 같은 데이터 없음 안내를 보인다', () => {
    const lastWeek = MOCK_DASHBOARD_PERIODS[MOCK_DASHBOARD_PERIODS.length - 1];
    renderTab({
      selectedPeriodId: lastWeek.id,
      metrics: mockEmptyPeriodMetrics(PRODUCT.id, lastWeek, 'week'),
    });
    const panel = within(screen.getByRole('region', { name: 'AI 인사이트 리포트' }));
    expect(panel.getByText('아직 이 기간에 조회한 소비자가 없어요')).toBeInTheDocument();
    expect(panel.queryByRole('button', { name: '리포트 만들기' })).not.toBeInTheDocument();
  });

  it('ROC-229 접수가 NO_DATA로 거절되면 판정 카드를 그리지 않는다', () => {
    renderTab({ insight: { kind: 'rejected', error: MOCK_NO_DATA } });
    expect(screen.queryByRole('list', { name: '서버 판정' })).not.toBeInTheDocument();
    expect(screen.getByText('아직 이 기간에 조회한 소비자가 없어요')).toBeInTheDocument();
  });

  describe('ROC-229 한 줄 결론 카드(Figma 507:4863)', () => {
    it('완료면 판정 카드 위에 결론 첫 문장을 제목, 나머지를 설명으로 보이고 핵심 수치를 둔다', () => {
      renderTab({ insight: COMPLETED });
      const hero = screen.getByRole('region', { name: '한 줄 결론' });
      expect(
        within(hero).getByText(
          '기존 비빔면보다 반응이 높지만, 반응이 이어지는지 3주 더 확인한 뒤 판단하세요.',
        ),
      ).toBeInTheDocument();
      expect(within(hero).getByText(/^가상 구매 결과라 실제 구매보다/)).toBeInTheDocument();
      const stats = within(within(hero).getByRole('list', { name: '핵심 수치' })).getAllByRole(
        'listitem',
      );
      expect(stats.map((stat) => stat.textContent)).toEqual([
        '가상 구매 전환율33.2%조회자 214명 중 71명',
        '기존 비빔면 대비1.51배기존 평균 22.0%',
        '20대 여성54.2%조회자 48명',
      ]);
      // 순서: 결론 카드 → 판정 카드 → 리포트
      const judgements = screen.getByRole('list', { name: '서버 판정' });
      expect(hero.compareDocumentPosition(judgements) & Node.DOCUMENT_POSITION_FOLLOWING).toBe(
        Node.DOCUMENT_POSITION_FOLLOWING,
      );
    });

    it('생성 중·요청 전에는 결론 카드가 없고 판정 카드는 그대로다', () => {
      renderTab({
        insight: {
          kind: 'job',
          job: { jobId: 'job-1', status: 'RUNNING', traceId: MOCK_RUNNING_TRACE_ID },
        },
      });
      expect(screen.queryByRole('region', { name: '한 줄 결론' })).not.toBeInTheDocument();
      expect(screen.getByRole('list', { name: '서버 판정' })).toBeInTheDocument();
    });
  });
  describe('ROC-229 생성 기록', () => {
    const history = {
      items: MOCK_INSIGHT_HISTORY,
      selectedId: MOCK_INSIGHT_HISTORY[0].id,
      canCreateToday: true,
      select: vi.fn(),
      reload: vi.fn(),
      retrySelected: vi.fn(),
    };

    it('기록이 있으면 요청 전이어도 고른 기록의 결론 카드·리포트를 보이고, 기록을 고르면 알린다', () => {
      const select = vi.fn();
      renderTab({
        now: new Date(MOCK_INSIGHT_NOW),
        history: {
          ...history,
          select,
          // 서버가 오늘은 더 만들 수 없다고 한 경우(ROC-222)
          canCreateToday: false,
          status: 'ready',
          selected: { status: 'ready', result: MOCK_INSIGHT_RESULT },
        },
      });
      expect(screen.getByRole('region', { name: '한 줄 결론' })).toBeInTheDocument();
      expect(screen.getByRole('list', { name: '서버 판정' })).toBeInTheDocument();
      const panel = within(screen.getByRole('region', { name: 'AI 인사이트 리포트' }));
      expect(panel.getByRole('button', { name: '새로 만들기' })).toBeDisabled();
      fireEvent.change(panel.getByLabelText('생성 기록'), {
        target: { value: MOCK_INSIGHT_HISTORY[1].id },
      });
      expect(select).toHaveBeenCalledWith(MOCK_INSIGHT_HISTORY[1].id);
    });

    it('ROC-63 기록이 있는데 새로 만들기가 실패하면 결론 카드·판정 카드·지난 리포트는 그대로 두고 머리 아래에 실패 안내를 보인다', () => {
      renderTab({
        now: new Date(MOCK_INSIGHT_NOW),
        insight: {
          kind: 'job',
          job: {
            jobId: 'job-9',
            status: 'FAILED',
            traceId: MOCK_RUNNING_TRACE_ID,
            error: MOCK_VALIDATION_FAILED,
          },
        },
        history: {
          ...history,
          items: MOCK_INSIGHT_PAST_HISTORY,
          selectedId: MOCK_INSIGHT_PAST_HISTORY[0].id,
          status: 'ready',
          selected: { status: 'ready', result: MOCK_INSIGHT_RESULT },
        },
      });
      expect(screen.getByRole('region', { name: '한 줄 결론' })).toBeInTheDocument();
      expect(screen.getByRole('list', { name: '서버 판정' })).toBeInTheDocument();
      const panel = within(screen.getByRole('region', { name: 'AI 인사이트 리포트' }));
      expect(panel.getByLabelText('생성 기록')).toBeInTheDocument();
      expect(panel.getByRole('button', { name: '새로 만들기' })).toBeEnabled();
      expect(panel.getAllByRole('heading', { level: 4 })).toHaveLength(6);
      expect(panel.getByRole('alert')).toHaveTextContent(
        '새 리포트를 만들지 못했어요. 아래는 지난 리포트예요.',
      );
    });

    it('ROC-63 월 예산 상한이어도 지난 리포트를 보이고 안내만 머리 아래에 더한다', () => {
      renderTab({
        now: new Date(MOCK_INSIGHT_NOW),
        insight: { kind: 'rejected', error: MOCK_BUDGET_EXCEEDED },
        history: {
          ...history,
          items: MOCK_INSIGHT_PAST_HISTORY,
          selectedId: MOCK_INSIGHT_PAST_HISTORY[0].id,
          status: 'ready',
          selected: { status: 'ready', result: MOCK_INSIGHT_RESULT },
        },
      });
      expect(screen.getByRole('region', { name: '한 줄 결론' })).toBeInTheDocument();
      const panel = within(screen.getByRole('region', { name: 'AI 인사이트 리포트' }));
      expect(panel.getAllByRole('heading', { level: 4 })).toHaveLength(6);
      expect(panel.getByText(/^리포트 생성을 일시 중단했어요\./)).toBeInTheDocument();
      expect(panel.queryByRole('button', { name: '다시 시도' })).not.toBeInTheDocument();
    });

    it('ROC-63 기록이 하나도 없으면 지금처럼 리포트 칸에 실패 화면을 보인다', () => {
      renderTab({
        insight: {
          kind: 'job',
          job: { jobId: 'job-9', status: 'FAILED', error: MOCK_VALIDATION_FAILED },
        },
        history: { ...history, status: 'ready', items: [], selectedId: undefined },
      });
      expect(screen.queryByRole('region', { name: '한 줄 결론' })).not.toBeInTheDocument();
      const panel = within(screen.getByRole('region', { name: 'AI 인사이트 리포트' }));
      expect(panel.queryByLabelText('생성 기록')).not.toBeInTheDocument();
      expect(panel.getByRole('alert')).toHaveTextContent('리포트를 만들지 못했어요.');
      expect(panel.getByRole('alert')).not.toHaveTextContent('아래는 지난 리포트예요');
      expect(panel.getAllByRole('button', { name: '다시 시도' })).toHaveLength(2);
    });

    it('기록을 불러오는 중이면 판정 카드는 두고 리포트 자리만 자리표시다', () => {
      renderTab({ history: { ...history, status: 'loading', items: [], selectedId: undefined } });
      expect(screen.getByRole('list', { name: '서버 판정' })).toBeInTheDocument();
      expect(screen.getByRole('status')).toHaveTextContent('생성 기록을 불러오는 중');
      expect(screen.queryByRole('region', { name: '한 줄 결론' })).not.toBeInTheDocument();
    });

    it('수집된 반응이 없으면 기록을 불러오는 중·실패여도 데이터 없음을 먼저 보인다', () => {
      const metrics = mockProductMetrics(PRODUCT.id, ALL, 'week')!;
      const empty = {
        ...metrics,
        core: { views: 0, purchases: 0, uniqueViewers: 0, uniqueBuyers: 0 },
        conversionRate: null,
      };
      const { unmount } = renderTab({
        metrics: empty,
        history: { ...history, status: 'loading', items: [], selectedId: undefined },
      });
      expect(screen.getByText('아직 이 기간에 조회한 소비자가 없어요')).toBeInTheDocument();
      expect(screen.queryByRole('status')).not.toBeInTheDocument();
      unmount();

      renderTab({
        metrics: empty,
        history: {
          ...history,
          status: 'error',
          items: [],
          error: { code: 'INTERNAL_ERROR', message: '오류' },
        },
      });
      expect(screen.getByText('아직 이 기간에 조회한 소비자가 없어요')).toBeInTheDocument();
      expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    });

    it('기록이 없으면 요청 전(리포트 만들기)이다', () => {
      renderTab({ history: { ...history, status: 'ready', items: [], selectedId: undefined } });
      expect(screen.getByRole('button', { name: '리포트 만들기' })).toBeEnabled();
    });

    it('기록을 불러오지 못해 다시 시도하면 다시 불러온다', () => {
      const reload = vi.fn();
      renderTab({
        history: {
          ...history,
          reload,
          status: 'error',
          items: [],
          error: { code: 'INTERNAL_ERROR', message: '오류' },
        },
      });
      fireEvent.click(screen.getByRole('button', { name: '다시 시도' }));
      expect(reload).toHaveBeenCalledOnce();
    });
  });
});
