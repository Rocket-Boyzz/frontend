import { fireEvent, screen, within } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { renderInRouter } from '../../test/renderInRouter';
import {
  MOCK_COMPANY_PRODUCTS,
  MOCK_DASHBOARD_PERIODS,
  mockEmptyPeriodMetrics,
  mockProductMetrics,
} from '../dashboard/dashboardMocks';
import { InsightsTab, type InsightsTabProps } from './InsightsTab';

const [PRODUCT] = MOCK_COMPANY_PRODUCTS;
const [ALL] = MOCK_DASHBOARD_PERIODS;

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
  it('상품·기간 선택(추이 단위 없음), 한 줄 요약, 서버 판정 카드, 리포트 칸을 차례로 그린다', () => {
    renderTab();
    expect(screen.getByRole('heading', { name: '불향 마라 비빔면' })).toBeInTheDocument();
    expect(screen.getByLabelText('상품')).toBeInTheDocument();
    expect(screen.getByLabelText('기간')).toBeInTheDocument();
    expect(screen.queryByRole('group', { name: '추이 단위' })).not.toBeInTheDocument();
    expect(screen.getByText(/가 가상 구매해 비빔면 기존 상품 평균의/)).toBeInTheDocument();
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

  it('고유 조회자 0명(core 모두 0)이면 소표본 경고 대신 데이터 없음 안내를 보이고 만들기 버튼을 두지 않는다', () => {
    const metrics = mockProductMetrics(PRODUCT.id, ALL, 'week')!;
    renderTab({
      metrics: {
        ...metrics,
        core: { views: 0, purchases: 0, uniqueViewers: 0, uniqueBuyers: 0 },
        conversionRate: null,
      },
    });
    const panel = within(screen.getByRole('region', { name: 'AI 인사이트 리포트' }));
    expect(panel.getByText('아직 수집된 반응이 없습니다.')).toBeInTheDocument();
    expect(panel.queryByText(/^표본이 적어요/)).not.toBeInTheDocument();
    expect(panel.queryByRole('button', { name: '리포트 만들기' })).not.toBeInTheDocument();
    expect(panel.getByRole('link', { name: '대시보드에서 지표 보기' })).toBeInTheDocument();
  });

  it('ROC-181 진열일 이후부터 고른 기간에 반응이 없으면 "고른 기간에 수집된 반응이 없습니다."를 보인다', () => {
    const lastWeek = MOCK_DASHBOARD_PERIODS[MOCK_DASHBOARD_PERIODS.length - 1];
    renderTab({
      selectedPeriodId: lastWeek.id,
      metrics: mockEmptyPeriodMetrics(PRODUCT.id, lastWeek, 'week'),
    });
    const panel = within(screen.getByRole('region', { name: 'AI 인사이트 리포트' }));
    expect(panel.getByText('고른 기간에 수집된 반응이 없습니다.')).toBeInTheDocument();
    expect(panel.queryByText('아직 수집된 반응이 없습니다.')).not.toBeInTheDocument();
    expect(panel.queryByRole('button', { name: '리포트 만들기' })).not.toBeInTheDocument();
  });
});
