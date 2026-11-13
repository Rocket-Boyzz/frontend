import { render, screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import {
  MOCK_COMPANY_PRODUCTS,
  MOCK_DASHBOARD_PERIODS,
  mockProductMetrics,
} from './dashboardMocks';
import type { PriceSurvey, ProductMetrics, ProposedDashboardMetrics } from './dashboardTypes';
import { PRICE_SURVEY_EMPTY, PriceSurveyPanel } from './PriceSurveyPanel';

/*
 * ROC-201 SCR-023 가격 평가 분포(Figma 125:2478 · 모바일 125:2532). 값은 응답 proposed.priceSurvey다.
 * 응답 1건은 주문 품목 1개의 평가라 단위는 "건"이다(backend ADR 2026-11-12-price-survey).
 * TC 시나리오 없음: ROC-201 — 가격 평가 응답 수와 비싸다·적절하다·싸다 비율을 글자로 보이고, 0건·30건 미만도 깨지지 않는다
 */

const [FIRST] = MOCK_COMPANY_PRODUCTS;
const [ALL] = MOCK_DASHBOARD_PERIODS;
const TEST_PRICE = FIRST.price;

/** Figma 125:2478 예시: 52건(비싸다 15 · 적절하다 30 · 싸다 7) */
const FIGMA_SURVEY: PriceSurvey = {
  responses: 52,
  expensiveCount: 15,
  fairCount: 30,
  cheapCount: 7,
  expensiveRate: 0.288,
  fairRate: 0.577,
  cheapRate: 0.135,
  smallSample: false,
};

const EMPTY_SURVEY: PriceSurvey = {
  responses: 0,
  expensiveCount: 0,
  fairCount: 0,
  cheapCount: 0,
  expensiveRate: null,
  fairRate: null,
  cheapRate: null,
  smallSample: true,
};

function withSurvey(
  survey: PriceSurvey | null,
  change: (proposed: ProposedDashboardMetrics) => void = () => {},
): ProductMetrics {
  const metrics = mockProductMetrics(FIRST.id, ALL, 'week')!;
  const proposed: ProposedDashboardMetrics = { ...metrics.proposed };
  if (survey === null) delete proposed.priceSurvey;
  else proposed.priceSurvey = survey;
  change(proposed);
  return { ...metrics, proposed };
}

function renderPanel(metrics: ProductMetrics) {
  return render(<PriceSurveyPanel metrics={metrics} testPrice={TEST_PRICE} />);
}

function panel() {
  return screen.getByRole('region', { name: '가격 평가 분포' });
}

describe('ROC-201 가격 평가 분포 패널: 정상', () => {
  it('Figma 값으로 제목·응답 수·세 답의 비율과 건수를 글자로 보인다', () => {
    renderPanel(withSurvey(FIGMA_SURVEY));

    const view = within(panel());
    expect(view.getByRole('heading', { name: '가격 평가 분포' })).toBeInTheDocument();
    expect(view.getByText('응답 52건')).toBeInTheDocument();
    const items = view.getAllByRole('listitem');
    expect(items.map((item) => item.textContent)).toEqual([
      '비싸다 28.8% 15건',
      '적절하다 57.7% 30건',
      '싸다 13.5% 7건',
    ]);
  });

  it('설명에 테스트 가격과 판단 기준·적정가를 정하지 않는다는 말을 보인다', () => {
    renderPanel(withSurvey(FIGMA_SURVEY));

    expect(
      within(panel()).getByText(
        '구매자가 남긴 테스트 가격 4,900원에 대한 응답(선택)입니다. 응답 30건 이상부터 판단에 쓰며, 적정가를 정하지 않습니다.',
      ),
    ).toBeInTheDocument();
  });

  it('누적 막대는 건수 비율로 나뉘고 색 칸마다 이름이 있다(Figma 152:305:71)', () => {
    renderPanel(withSurvey(FIGMA_SURVEY));

    const grow = (testId: string) => Number.parseFloat(screen.getByTestId(testId).style.flexGrow);
    expect(grow('price-survey-expensive')).toBe(15);
    expect(grow('price-survey-fair')).toBe(30);
    expect(grow('price-survey-cheap')).toBe(7);
  });

  it('비율은 서버 값을 ×100 소수 첫째 자리로만 보인다(다시 반올림하지 않는다)', () => {
    // 1 ÷ 3은 서버가 0.333으로 한 번 반올림했다. 합이 99.9%여도 고치지 않는다.
    renderPanel(
      withSurvey({
        responses: 3,
        expensiveCount: 1,
        fairCount: 1,
        cheapCount: 1,
        expensiveRate: 0.333,
        fairRate: 0.333,
        cheapRate: 0.333,
        smallSample: true,
      }),
    );

    expect(
      within(panel())
        .getAllByRole('listitem')
        .map((item) => item.textContent),
    ).toEqual(['비싸다 33.3% 1건', '적절하다 33.3% 1건', '싸다 33.3% 1건']);
  });

  it('카테고리 비교 문구는 없다(ROC-317이 비교 값을 내지 않는다)', () => {
    renderPanel(withSurvey(FIGMA_SURVEY));

    expect(within(panel()).queryByText(/같은 카테고리 테스트 상품 평균/)).not.toBeInTheDocument();
  });

  it('"가상 구매 직후"라고 쓰지 않는다(평가는 배송 완료 주문 카드에서 받는다, ROC-315)', () => {
    renderPanel(withSurvey(FIGMA_SURVEY));

    expect(within(panel()).queryByText(/가상 구매 직후/)).not.toBeInTheDocument();
  });

  it('응답률(구매자의 N%)은 보이지 않는다(서버가 내지 않는다)', () => {
    renderPanel(withSurvey(FIGMA_SURVEY));

    expect(within(panel()).queryByText(/구매자의 \d/)).not.toBeInTheDocument();
  });

  it('고유 조회자 기준의 소표본 문구를 쓰지 않는다', () => {
    renderPanel(withSurvey({ ...FIGMA_SURVEY, responses: 52 }));

    expect(within(panel()).queryByText(/고유 조회자/)).not.toBeInTheDocument();
    expect(within(panel()).queryByText(/표본 적음/)).not.toBeInTheDocument();
  });
});

describe('ROC-201 가격 평가 분포 패널: 기준가 줄(pricePosition)', () => {
  it('카테고리 기준가와 예정 판매가를 100g당으로 보이고 차이를 부호와 함께 보인다', () => {
    renderPanel(withSurvey(FIGMA_SURVEY));

    expect(
      within(panel()).getByText('카테고리 기준가 100g당 870원 · 예정 판매가 100g당 942원 (+8.3%)'),
    ).toBeInTheDocument();
  });

  it('ml 카테고리는 100ml당으로 보인다', () => {
    renderPanel(
      withSurvey(FIGMA_SURVEY, (proposed) => {
        proposed.pricePosition = {
          ...proposed.pricePosition!,
          amountUnit: 'ml',
          diffRate: -0.05,
          medianPrice: 1000,
          unitPrice: 950,
        };
      }),
    );

    expect(
      within(panel()).getByText(
        '카테고리 기준가 100ml당 1,000원 · 예정 판매가 100ml당 950원 (−5.0%)',
      ),
    ).toBeInTheDocument();
  });

  it('pricePosition이 없으면 기준가 줄만 빠지고 분포는 그대로 보인다', () => {
    renderPanel(
      withSurvey(FIGMA_SURVEY, (proposed) => {
        delete proposed.pricePosition;
      }),
    );

    expect(within(panel()).queryByText(/카테고리 기준가/)).not.toBeInTheDocument();
    expect(within(panel()).getByText('응답 52건')).toBeInTheDocument();
    expect(within(panel()).getAllByRole('listitem')).toHaveLength(3);
  });
});

describe('ROC-201 가격 평가 분포 패널: 소표본(0 < 응답 < 30건)', () => {
  const small: PriceSurvey = {
    responses: 12,
    expensiveCount: 6,
    fairCount: 4,
    cheapCount: 2,
    expensiveRate: 0.5,
    fairRate: 0.333,
    cheapRate: 0.167,
    smallSample: true,
  };

  it('비율을 그대로 보이면서 응답 수 옆에 응답 기준 소표본을 밝힌다', () => {
    renderPanel(withSurvey(small));

    const view = within(panel());
    expect(view.getByText('응답 12건 · 표본 적음')).toBeInTheDocument();
    expect(view.getAllByRole('listitem').map((item) => item.textContent)).toEqual([
      '비싸다 50.0% 6건',
      '적절하다 33.3% 4건',
      '싸다 16.7% 2건',
    ]);
    expect(view.queryByText(PRICE_SURVEY_EMPTY)).not.toBeInTheDocument();
  });

  it('고유 조회자 수가 충분해도(core.smallSample false) 응답이 적으면 소표본으로 보인다', () => {
    const metrics = withSurvey(small);
    expect(metrics.core.smallSample).toBe(false);

    renderPanel(metrics);

    expect(within(panel()).getByText(/표본 적음/)).toBeInTheDocument();
  });

  it('고유 조회자가 30명 미만이어도 응답이 충분하면 소표본으로 보이지 않는다', () => {
    const metrics = withSurvey(FIGMA_SURVEY);
    renderPanel({ ...metrics, core: { ...metrics.core, uniqueViewers: 10, smallSample: true } });

    expect(within(panel()).getByText('응답 52건')).toBeInTheDocument();
    expect(within(panel()).queryByText(/표본 적음/)).not.toBeInTheDocument();
  });

  it('smallSample이 false인 30건은 소표본이 아니다', () => {
    renderPanel(
      withSurvey({
        ...FIGMA_SURVEY,
        responses: 30,
        expensiveCount: 10,
        fairCount: 10,
        cheapCount: 10,
        expensiveRate: 0.333,
        fairRate: 0.333,
        cheapRate: 0.333,
        smallSample: false,
      }),
    );

    expect(within(panel()).getByText('응답 30건')).toBeInTheDocument();
  });
});

describe('ROC-201 가격 평가 분포 패널: 응답 0건', () => {
  it('"아직 가격 평가 응답이 없습니다."를 보이고 응답 수는 0건이다', () => {
    renderPanel(withSurvey(EMPTY_SURVEY));

    const view = within(panel());
    expect(view.getByText('아직 가격 평가 응답이 없습니다.')).toBeInTheDocument();
    expect(view.getByText('응답 0건')).toBeInTheDocument();
  });

  it('설명 문장(테스트 가격·30건 기준)은 보이지 않고 안내만 보인다(머리줄 "응답 0건"은 그대로)', () => {
    renderPanel(withSurvey(EMPTY_SURVEY));

    const view = within(panel());
    expect(view.queryByText(/구매자가 남긴/)).not.toBeInTheDocument();
    expect(view.queryByText(/30건 이상부터 판단에 쓰며/)).not.toBeInTheDocument();
    expect(view.queryByText(/적정가를 정하지 않습니다/)).not.toBeInTheDocument();
    expect(view.getByText('아직 가격 평가 응답이 없습니다.')).toBeInTheDocument();
    expect(view.getByText('응답 0건')).toBeInTheDocument();
  });

  it('소표본으로도 보이지 않고(0건과 소표본은 responses로 가른다) 분포·기준가 줄도 없다', () => {
    renderPanel(withSurvey(EMPTY_SURVEY));

    const view = within(panel());
    expect(view.queryByText(/표본 적음/)).not.toBeInTheDocument();
    expect(view.queryByRole('listitem')).not.toBeInTheDocument();
    expect(view.queryByText(/카테고리 기준가/)).not.toBeInTheDocument();
    expect(view.queryByText(/NaN|-%/)).not.toBeInTheDocument();
  });
});

describe('ROC-201 가격 평가 분포 패널: 응답 블록 없음', () => {
  it('priceSurvey가 없으면(모양이 틀린 응답) 패널을 그리지 않는다', () => {
    const { container } = renderPanel(withSurvey(null));

    expect(container).toBeEmptyDOMElement();
  });

  it('proposed 자체가 없어도 깨지지 않는다', () => {
    const metrics = mockProductMetrics(FIRST.id, ALL, 'week')!;
    const { container } = renderPanel({ ...metrics, proposed: undefined });

    expect(container).toBeEmptyDOMElement();
  });
});

describe('ROC-201 가격 평가 분포 패널: 접근성', () => {
  it('누적 막대는 장식이고 같은 값이 글자 목록으로 있다(이름 있는 목록)', () => {
    renderPanel(withSurvey(FIGMA_SURVEY));

    expect(screen.getByTestId('price-survey-bar')).toHaveAttribute('aria-hidden', 'true');
    expect(
      within(panel()).getByRole('list', { name: '가격 평가 응답 수와 비율' }),
    ).toBeInTheDocument();
  });

  it('목록 항목은 비율과 건수 사이가 띄어져 읽힌다("비싸다 28.8% 15건")', () => {
    renderPanel(withSurvey(FIGMA_SURVEY));

    const [first] = within(panel()).getAllByRole('listitem');
    // 보이는 글자 두 덩어리 사이에 공백 글자가 있어 화면 읽기 프로그램이 붙여 읽지 않는다(listitem은 이름을 내용에서 받지 않아 글자 내용으로 확인한다).
    expect(first.textContent).toBe('비싸다 28.8% 15건');
  });

  it('섹션은 제목으로 이름이 붙는다', () => {
    renderPanel(withSurvey(FIGMA_SURVEY));

    expect(panel()).toHaveAccessibleName('가격 평가 분포');
  });
});
