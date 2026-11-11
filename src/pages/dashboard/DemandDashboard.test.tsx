import { fireEvent, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { describe, expect, it, vi } from 'vitest';
import { renderInRouter } from '../../test/renderInRouter';
import {
  MOCK_COMPANY_PRODUCTS,
  MOCK_DASHBOARD_PERIODS,
  mockProductMetrics,
} from './dashboardMocks';
import { DemandDashboard, type DemandDashboardProps } from './DemandDashboard';

const [PRODUCT] = MOCK_COMPANY_PRODUCTS;
const [ALL] = MOCK_DASHBOARD_PERIODS;

const BASE_PROPS: DemandDashboardProps = {
  products: MOCK_COMPANY_PRODUCTS,
  selectedProductId: PRODUCT.id,
  onProductChange: () => {},
  periods: MOCK_DASHBOARD_PERIODS,
  selectedPeriodId: ALL.id,
  onPeriodChange: () => {},
  unit: 'week',
  onUnitChange: () => {},
  metrics: mockProductMetrics(PRODUCT.id, ALL, 'week'),
};

function renderDashboard(props: Partial<DemandDashboardProps> = {}) {
  return renderInRouter(<DemandDashboard {...BASE_PROPS} {...props} />);
}

function card(label: string) {
  return within(screen.getByRole('group', { name: label }));
}

describe('ROC-53 SCR-023 수요 검증 대시보드 상단·핵심 지표', () => {
  it('상품 요약에 이름·분류·테스트 가격·진열 상태를 보인다', () => {
    renderDashboard();
    expect(screen.getByRole('heading', { name: '불향 마라 비빔면' })).toBeInTheDocument();
    expect(
      screen.getByText('가공식품 > 라면/면류 > 비빔면 · 테스트 가격 4,900원 · 진열 중'),
    ).toBeInTheDocument();
  });

  it('상품·기간·추이 단위를 바꾸면 알린다', () => {
    const onProductChange = vi.fn();
    const onPeriodChange = vi.fn();
    const onUnitChange = vi.fn();
    renderDashboard({ onProductChange, onPeriodChange, onUnitChange });

    fireEvent.change(screen.getByLabelText('상품'), {
      target: { value: MOCK_COMPANY_PRODUCTS[1].id },
    });
    expect(onProductChange).toHaveBeenCalledWith(MOCK_COMPANY_PRODUCTS[1].id);

    const period = screen.getByLabelText('기간');
    expect(
      within(period).getByRole('option', { name: '2026-10-05 ~ 2026-10-25' }),
    ).toBeInTheDocument();
    fireEvent.change(period, { target: { value: 'last-week' } });
    expect(onPeriodChange).toHaveBeenCalledWith('last-week');

    const unit = within(screen.getByRole('group', { name: '추이 단위' }));
    expect(unit.getByRole('button', { name: '주별' })).toHaveAttribute('aria-pressed', 'true');
    fireEvent.click(unit.getByRole('button', { name: '일별' }));
    expect(onUnitChange).toHaveBeenCalledWith('day');
  });

  it('핵심 지표 카드 6장을 Figma 표기대로 보인다(주별)', () => {
    renderDashboard();
    expect(card('가상 구매 전환율').getByText('33.2%')).toBeInTheDocument();
    expect(card('가상 구매 전환율').getByText('95% 구간 27.2% ~ 39.7%')).toBeInTheDocument();
    // 변화량은 trend 마지막 칸(3주차 22.9%)과 직전 칸(2주차 27.9%)의 차이다. 핵심 지표(고른 기간 전체)와 비교하지 않는다(ROC-54).
    expect(card('가상 구매 전환율').getByText('−5.0%p')).toBeInTheDocument();
    expect(card('가상 구매 전환율').getAllByText('최근 주 vs 직전 주').length).toBeGreaterThan(0);
    expect(card('가상 구매자').getByText('71명')).toBeInTheDocument();
    expect(card('가상 구매자').getByText('가상 구매 81건')).toBeInTheDocument();
    expect(card('가상 구매자').getByText('−8명')).toBeInTheDocument();
    expect(card('조회한 사람 (표본 수)').getByText('214명')).toBeInTheDocument();
    expect(
      card('조회한 사람 (표본 수)').getByText('표본 판정 가능 (100명 이상)'),
    ).toBeInTheDocument();
    expect(card('노출 대비 조회율').getByText('27.4%')).toBeInTheDocument();
    expect(card('노출 대비 조회율').getByText('노출된 사람 780명')).toBeInTheDocument();
    expect(card('기존 비빔면 평균 대비').getByText('1.51배')).toBeInTheDocument();
    expect(card('기존 비빔면 평균 대비').getByText('기존 평균 22.0%')).toBeInTheDocument();
    expect(card('기존 비빔면 평균 대비').getByText('높음')).toBeInTheDocument();
    expect(card('가격 위치 (중앙값 대비)').getByText('+8.3%')).toBeInTheDocument();
    expect(card('가격 위치 (중앙값 대비)').getByText('100g당 중앙값 870원')).toBeInTheDocument();
    expect(card('가격 위치 (중앙값 대비)').getByText('25~75% 760 ~ 1,010원')).toBeInTheDocument();
  });

  it('고정 문구 레이블은 데스크톱에서 줄바꿈하지 않아 카드 높이가 Figma(한 줄)와 같다', () => {
    renderDashboard();
    // Figma 116:2052 레이블 폭 148 = 글자 폭(Noto Sans KR 12px, 자간 −0.2px 약 147.7). 브라우저 반올림으로 넘치면 두 줄이 되어 카드 6장이 함께 높아진다.
    const label = (name: string) => card(name).getAllByText(name)[0].closest('p');
    for (const name of [
      '가상 구매 전환율',
      '가상 구매자',
      '조회한 사람 (표본 수)',
      '노출 대비 조회율',
      '가격 위치 (중앙값 대비)',
    ]) {
      expect(label(name)).toHaveClass('xl:whitespace-nowrap');
    }
    // 소분류 이름이 들어가는 레이블은 길이가 정해지지 않아 넘치면 줄바꿈한다.
    expect(label('기존 비빔면 평균 대비')).not.toHaveClass('xl:whitespace-nowrap');
  });

  it('ROC-182: 표본 문구 줄만 데스크톱에서 줄바꿈하지 않아 대체 글꼴로 그려도 카드 높이가 Figma(134)와 같다', () => {
    renderDashboard();
    // "표본 판정 가능 (100명 이상)"은 Noto Sans KR 약 137.3px이지만 대체 글꼴(맑은 고딕)은 약 148.4px로 내용 폭 148을 넘는다.
    // 카드마다 데스크톱 줄바꿈 금지 문단 수를 센다(레이블은 xl, 표본 줄은 1400px 이상, ROC-274). 문구·문단 순서에 기대지 않는다.
    //   표본 카드 2개 = 레이블 + 표본 줄 / 기준 대비 카드 0개 = 레이블이 소분류 이름에 따라 달라 줄바꿈을 허용(isLabelWrappable) / 나머지 1개 = 레이블
    const nowrapParagraphs = (name: string | RegExp) =>
      screen
        .getByRole('group', { name })
        .querySelectorAll('p.xl\\:whitespace-nowrap, p.min-\\[1400px\\]\\:whitespace-nowrap')
        .length;
    expect(nowrapParagraphs('조회한 사람 (표본 수)')).toBe(2);
    expect(nowrapParagraphs(/^기존 .+ 평균 대비$/)).toBe(0);
    for (const name of ['가상 구매 전환율', '가상 구매자', '노출 대비 조회율', /^가격 위치/]) {
      expect(nowrapParagraphs(name)).toBe(1);
    }
    // 표본 줄 자체에 클래스가 붙어 있다(레이블이 아니라 줄이 두 번째 문단이다).
    expect(
      card('조회한 사람 (표본 수)').getByText('표본 판정 가능 (100명 이상)').closest('p'),
    ).toHaveClass('min-[1400px]:whitespace-nowrap');
  });

  // TC 시나리오 없음: ROC-274 — 1280에서 표본 문구가 카드 테두리에 닿거나 잘리지 않게 한 줄 고정은 1400px 이상에서만 둔다
  it('ROC-274: 표본 문구의 한 줄 고정은 1400px 이상에서만이다(1280~1400은 카드 폭이 좁아 줄바꿈을 허용)', () => {
    renderDashboard();
    const line = card('조회한 사람 (표본 수)')
      .getByText('표본 판정 가능 (100명 이상)')
      .closest('p');
    expect(line).toHaveClass('min-[1400px]:whitespace-nowrap');
    expect(line).not.toHaveClass('xl:whitespace-nowrap');
  });

  it('모바일 짧은 문구·크기는 Figma 123:2363을 따른다', () => {
    renderDashboard();
    expect(card('가상 구매 전환율').getByText('95% 27.2~39.7%')).toBeInTheDocument();
    expect(card('기존 비빔면 평균 대비').getByText('기존 22.0%')).toBeInTheDocument();
    expect(card('가격 위치 (중앙값 대비)').getByText('25~75% 760~1,010')).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: '불향 마라 비빔면' })).toHaveClass(
      'text-body-strong',
      'xl:text-h3',
    );
    expect(screen.getByRole('group', { name: '가상 구매 전환율' }).parentElement).toHaveClass(
      'gap-2.5',
      'xl:gap-3',
    );
  });

  it('ROC-55: 핵심 지표 카드 아래에 기간별 추이를 그린다', () => {
    renderDashboard();
    expect(screen.getByRole('region', { name: '기간별 추이' })).toBeInTheDocument();
    expect(screen.getByRole('region', { name: '주별 가상 구매 전환율' })).toBeInTheDocument();
  });

  it('ROC-55: 추이 아래에 고객군 반응과 연령대×성별 표를 2열로 그린다', () => {
    renderDashboard();
    const forest = screen.getByRole('region', { name: '고객군별 반응 · 연령대 · 성별' });
    const cross = screen.getByRole('region', { name: '누가 샀나 · 연령대 × 성별 구매 전환' });
    expect(forest.parentElement).toBe(cross.parentElement);
    expect(forest.parentElement).toHaveClass('xl:grid-cols-2');
  });

  it('일별이면 비교 기준이 "마지막 날 vs 전날"이고 변화량이 바뀐다', () => {
    renderDashboard({ unit: 'day', metrics: mockProductMetrics(PRODUCT.id, ALL, 'day') });
    expect(card('가상 구매 전환율').getByText('+3.9%p')).toBeInTheDocument();
    expect(card('가상 구매 전환율').getAllByText('마지막 날 vs 전날').length).toBeGreaterThan(0);
    expect(card('가상 구매자').getByText('+2명')).toBeInTheDocument();
  });

  it('응답에 없는 ADR-029 필드의 카드는 그리지 않는다', () => {
    const metrics = mockProductMetrics(PRODUCT.id, ALL, 'week')!;
    renderDashboard({ metrics: { ...metrics, proposed: undefined } });
    expect(
      screen.getAllByRole('group', { name: /./ }).map((g) => g.getAttribute('aria-label')),
    ).toEqual(expect.arrayContaining(['가상 구매 전환율', '가상 구매자', '조회한 사람 (표본 수)']));
    expect(screen.queryByRole('group', { name: '노출 대비 조회율' })).not.toBeInTheDocument();
    expect(screen.queryByRole('group', { name: /평균 대비$/ })).not.toBeInTheDocument();
    expect(screen.queryByRole('group', { name: /가격 위치/ })).not.toBeInTheDocument();
  });

  // core가 모두 0이면 카드 대신 "수집 데이터 없음" 안내를 그린다(ROC-57, DashboardSampleState.test).
  it('전환율이 빈 값이면 "-"이고, 뜻("조회자 없음")을 툴팁·화면 읽기 프로그램에 알린다(지표 정의 2.2)', () => {
    const metrics = mockProductMetrics(PRODUCT.id, ALL, 'week')!;
    renderDashboard({
      metrics: { ...metrics, conversionRate: null, proposed: undefined },
    });
    const empty = card('가상 구매 전환율').getByText('-');
    expect(empty).toHaveAttribute('aria-hidden', 'true');
    expect(empty.parentElement).toHaveAttribute('title', '조회자 없음');
    expect(card('가상 구매 전환율').getByText('조회자 없음')).toHaveClass('sr-only');
  });

  it('상품 목록을 처음 불러오는 중에는 전체 자리표시를 보인다(Figma 200:4267)', () => {
    renderDashboard({ products: [], metrics: undefined, isLoading: true });
    expect(screen.getByRole('status')).toHaveTextContent('대시보드를 불러오는 중');
    expect(screen.queryByLabelText('상품')).not.toBeInTheDocument();
  });

  it('지표만 다시 불러오는 중에는 조건 선택을 그대로 두고 포커스를 잃지 않는다(NFR-012)', () => {
    const { rerender } = renderDashboard();
    const daily = screen.getByRole('button', { name: '일별' });
    daily.focus();

    rerender(
      <MemoryRouter>
        <DemandDashboard {...BASE_PROPS} unit="day" metrics={undefined} isMetricsLoading />
      </MemoryRouter>,
    );

    expect(screen.getByRole('status')).toHaveTextContent('지표를 불러오는 중');
    expect(screen.getByRole('heading', { name: '불향 마라 비빔면' })).toBeInTheDocument();
    expect(screen.getByLabelText('상품')).toBeInTheDocument();
    expect(screen.getByLabelText('기간')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: '일별' })).toBe(daily);
    expect(daily).toHaveFocus();
    expect(screen.queryByRole('group', { name: '가상 구매 전환율' })).not.toBeInTheDocument();
  });

  it('조회 오류면 다시 시도할 수 있다', () => {
    const onRetry = vi.fn();
    renderDashboard({ metrics: undefined, error: {}, onRetry });
    expect(screen.getByRole('alert')).toHaveTextContent('대시보드를 불러오지 못했어요.');
    fireEvent.click(screen.getByRole('button', { name: '다시 시도' }));
    expect(onRetry).toHaveBeenCalledOnce();
  });

  it('상품 목록 조회가 실패하면 "상품 없음" 대신 오류와 다시 시도를 보인다', () => {
    const onRetry = vi.fn();
    renderDashboard({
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

  it('진열한 상품이 없으면 안내와 상품 만들기 링크를 보인다', () => {
    renderDashboard({ products: [], selectedProductId: undefined, metrics: undefined });
    expect(screen.getByRole('heading', { name: '아직 진열된 상품이 없어요' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: '상품 생성 도우미로 가기' })).toHaveAttribute(
      'href',
      '/biz/create',
    );
  });
});
