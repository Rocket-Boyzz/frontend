import { QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { afterEach, describe, expect, it } from 'vitest';
import { InsightsContainer } from '../insights/InsightsContainer';
import { metricsWireBody, serveDashboardMetrics } from '../../test/dashboardMetricsApi';
import { renderDashboard } from '../../test/renderDashboard';
import { createTestQueryClient } from '../../test/renderWithRoute';
import { IMPRESSION_BASIS_HINT } from './CoreFunnelPanel';
import { MOCK_COMPANY_PRODUCTS } from './dashboardMocks';
import type { ProductMetrics, TrendUnit } from './dashboardTypes';

/*
 * ROC-54 서버 판정 proposed(backend ROC-138)를 연결한 화면. 가짜 서버가 서버 응답 모양(impression.uniqueImpressed,
 * judgement.code, categoryBaseline, 판정 카드 5장)으로 돌려주고, 블록이 비거나 틀릴 때 그 부분만 그리지 않는지 본다.
 */

const [FIRST] = MOCK_COMPANY_PRODUCTS;
const ALL = { from: '2026-10-05', to: '2026-10-25' };

let server: ReturnType<typeof serveDashboardMetrics> | undefined;

afterEach(() => {
  server?.restore();
  server = undefined;
});

type WireProposed = Record<string, unknown>;

function wireMetrics(unit: TrendUnit = 'week') {
  const body = metricsWireBody(FIRST.id, ALL.from, ALL.to, unit);
  if (!body) throw new Error('목 지표 없음');
  return body as unknown as Omit<ProductMetrics, 'proposed'> & { proposed: WireProposed };
}

/** 서버 응답의 proposed 블록만 바꿔서 대시보드를 연다. */
async function openWith(change: (proposed: WireProposed) => void, unit: TrendUnit = 'week') {
  const body = wireMetrics(unit);
  change(body.proposed);
  server = serveDashboardMetrics(() => ({ status: 200, data: body }));
  renderDashboard();
  await screen.findByRole('group', { name: '가상 구매 전환율' });
}

function card(name: string) {
  return within(screen.getByRole('group', { name }));
}

const CARD_NAMES = [
  '가상 구매 전환율',
  '가상 구매자',
  '조회한 사람 (표본 수)',
  '노출 대비 조회율',
  '기존 비빔면 평균 대비',
  '가격 위치 (중앙값 대비)',
];

describe('ROC-54 서버 응답 모양의 proposed로 대시보드 카드를 그린다', () => {
  it('ROC-54·ROC-59: 서버가 주는 핵심 지표 카드 여섯 장(기존 평균 대비 포함)을 순서대로 그린다', async () => {
    server = serveDashboardMetrics();
    renderDashboard();
    await screen.findByRole('group', { name: '가상 구매 전환율' });

    const cards = screen
      .getAllByRole('group')
      .filter((element) => CARD_NAMES.includes(element.getAttribute('aria-label') ?? ''));
    expect(cards.map((element) => element.getAttribute('aria-label'))).toEqual(CARD_NAMES);
  });

  it('ROC-59: categoryBaseline이 null이면(카테고리 없음 등) 기존 평균 대비 카드와 추이 기준선을 그리지 않고 나머지 다섯 장을 그린다', async () => {
    await openWith((proposed) => {
      proposed.categoryBaseline = null;
    });

    expect(screen.queryByRole('group', { name: /평균 대비/ })).not.toBeInTheDocument();
    expect(screen.queryByText(/기존 22\.0%/)).not.toBeInTheDocument();
    expect(screen.queryByRole('region', { name: /^상품 간 비교/ })).not.toBeInTheDocument();
    expect(screen.getByRole('group', { name: '가격 위치 (중앙값 대비)' })).toBeInTheDocument();
  });

  it('ROC-59: 서버 응답으로 상품 간 비교 패널(이 상품·다른 테스트 상품 평균·기존 상품 평균)을 추이 아래에 그린다', async () => {
    server = serveDashboardMetrics();
    renderDashboard();
    await screen.findByRole('group', { name: '가상 구매 전환율' });

    const region = screen.getByRole('region', { name: /^상품 간 비교/ });
    const panel = within(region);
    expect(panel.getByText('다른 테스트 상품 평균')).toBeInTheDocument();
    expect(panel.getByText('조회자 402명 · 20.0~28.3%')).toBeInTheDocument();
    expect(panel.getByText('조회자 640명 · 19.0~25.4%')).toBeInTheDocument();
    expect(screen.queryByText(/\d+개/)).not.toBeInTheDocument();
    const trend = screen.getByRole('group', { name: '기간별 추이' });
    expect(trend.compareDocumentPosition(region) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });

  it('ROC-59: 기존 평균 대비 카드는 서버 ratio·평균·판정을 그대로 보인다(다시 반올림하지 않는다)', async () => {
    await openWith((proposed) => {
      proposed.categoryBaseline = {
        ...(proposed.categoryBaseline as object),
        conversionRate: 0.2,
        ratio: 1.25,
        judgement: { code: 'similar', tone: 'neutral', label: '비슷' },
      };
    });

    const baseline = card('기존 비빔면 평균 대비');
    expect(baseline.getByText('1.25배')).toBeInTheDocument();
    expect(baseline.getByText('기존 평균 20.0%')).toBeInTheDocument();
    expect(baseline.getByText('비슷')).toBeInTheDocument();
  });

  it('ROC-59: 비교 대상이 없으면(평균·ratio null, 판정 보류) 값을 "-"로 보이고 추이 기준선은 그리지 않는다', async () => {
    await openWith((proposed) => {
      proposed.categoryBaseline = {
        categoryName: '비빔면',
        conversionRate: null,
        uniqueViewers: 0,
        smallSample: true,
        ratio: null,
        judgement: { code: 'insufficient', tone: 'neutral', label: '판정 보류' },
        testProducts: null,
      };
    });

    const baseline = card('기존 비빔면 평균 대비');
    expect(baseline.getByText('-')).toBeInTheDocument();
    expect(baseline.getByText('기존 평균 -')).toBeInTheDocument();
    expect(baseline.getByText('판정 보류')).toBeInTheDocument();
    expect(screen.queryByText(/기존 \d+\.\d%/)).not.toBeInTheDocument();
    expect(screen.queryByText(/NaN|Infinity/)).not.toBeInTheDocument();
  });

  it('ROC-59: 기존 상품 평균이 소표본이어도 서버가 준 값과 판정 보류를 그대로 보인다', async () => {
    await openWith((proposed) => {
      proposed.categoryBaseline = {
        categoryName: '비빔면',
        conversionRate: 0.5,
        uniqueViewers: 12,
        smallSample: true,
        ratio: 0.66,
        judgement: { code: 'insufficient', tone: 'neutral', label: '판정 보류' },
        testProducts: null,
      };
    });

    const baseline = card('기존 비빔면 평균 대비');
    expect(baseline.getByText('0.66배')).toBeInTheDocument();
    expect(baseline.getByText('기존 평균 50.0%')).toBeInTheDocument();
    expect(baseline.getByText('판정 보류')).toBeInTheDocument();
  });

  it('ROC-59: 전환율·ratio가 1(100%)을 넘어도 그대로 보인다', async () => {
    await openWith((proposed) => {
      proposed.categoryBaseline = {
        categoryName: '비빔면',
        conversionRate: 1.5,
        uniqueViewers: 40,
        smallSample: false,
        ratio: 0.22,
        judgement: { code: 'lower', tone: 'caution', label: '낮음' },
        testProducts: null,
      };
    });

    const baseline = card('기존 비빔면 평균 대비');
    expect(baseline.getByText('기존 평균 150.0%')).toBeInTheDocument();
    expect(baseline.getByText('0.22배')).toBeInTheDocument();
  });

  it('ROC-54: 전환율 95% 구간과 직전 칸 대비 변화량(trend 마지막 칸 − 끝에서 두 번째 칸)을 보인다', async () => {
    server = serveDashboardMetrics();
    renderDashboard();
    await screen.findByRole('group', { name: '가상 구매 전환율' });

    expect(card('가상 구매 전환율').getByText('33.2%')).toBeInTheDocument();
    expect(card('가상 구매 전환율').getByText('95% 구간 27.2% ~ 39.7%')).toBeInTheDocument();
    // 마지막 주 22.9%(16/70) − 직전 주 27.9%(24/86). 기간 전체 값(33.2%)과 비교하지 않는다.
    expect(card('가상 구매 전환율').getByText('−5.0%p')).toBeInTheDocument();
    expect(card('가상 구매자').getByText('71명')).toBeInTheDocument();
    expect(card('가상 구매자').getByText('−8명')).toBeInTheDocument();
    expect(card('조회한 사람 (표본 수)').getByText('214명')).toBeInTheDocument();
    expect(card('조회한 사람 (표본 수)').getByText('−16명')).toBeInTheDocument();
  });

  it('ROC-54: 일별이면 마지막 날과 전날을 비교한다', async () => {
    server = serveDashboardMetrics();
    renderDashboard();
    await screen.findByRole('group', { name: '가상 구매 전환율' });

    fireEvent.click(screen.getByRole('button', { name: '일별' }));

    await screen.findAllByText('마지막 날 vs 전날');
    expect(card('가상 구매 전환율').getByText('+3.9%p')).toBeInTheDocument();
    expect(card('가상 구매자').getByText('+2명')).toBeInTheDocument();
    expect(card('조회한 사람 (표본 수)').getByText('+12명')).toBeInTheDocument();
  });

  it('ROC-54: 서버는 칸별 노출 집계가 없어(previous.viewRate null) 노출 대비 조회율 카드에는 변화량 줄이 없다', async () => {
    server = serveDashboardMetrics();
    renderDashboard();
    await screen.findByRole('group', { name: '가상 구매 전환율' });

    const view = card('노출 대비 조회율');
    expect(view.getByText('27.4%')).toBeInTheDocument();
    expect(view.getByText('노출된 사람 780명')).toBeInTheDocument();
    expect(view.queryByText(/직전 주|%p/)).not.toBeInTheDocument();
  });

  it('ROC-44·ADR-044: 노출 지표는 목록에 그려진 상품 기준임을 레이블 설명으로 밝힌다', async () => {
    server = serveDashboardMetrics();
    renderDashboard();
    await screen.findByRole('group', { name: '가상 구매 전환율' });

    expect(
      card('노출 대비 조회율').getAllByText('노출 대비 조회율')[0].closest('p'),
    ).toHaveAttribute('title', IMPRESSION_BASIS_HINT);
    expect(IMPRESSION_BASIS_HINT).toMatch(/목록에 그려진 상품/);
  });

  it('ROC-54: 가격 위치는 서버가 준 단위(100g당)를 붙이고 25~75% 구간을 보인다', async () => {
    server = serveDashboardMetrics();
    renderDashboard();
    await screen.findByRole('group', { name: '가상 구매 전환율' });

    expect(card('가격 위치 (중앙값 대비)').getByText('+9.4%')).toBeInTheDocument();
    expect(card('가격 위치 (중앙값 대비)').getByText('100g당 중앙값 4,480원')).toBeInTheDocument();
    expect(card('가격 위치 (중앙값 대비)').getByText('25~75% 3,900 ~ 5,200원')).toBeInTheDocument();
  });

  it('ROC-54: ml 카테고리는 100ml당으로 보이고, 중앙값보다 싼 음수·3배인 큰 값도 부호와 함께 그린다', async () => {
    await openWith((proposed) => {
      proposed.pricePosition = {
        diffRate: -0.35,
        medianPrice: 12480,
        p25Price: 9900,
        p75Price: 15200,
        unitPrice: 8112,
        amountUnit: 'ml',
      };
    });
    expect(card('가격 위치 (중앙값 대비)').getByText('−35.0%')).toBeInTheDocument();
    expect(
      card('가격 위치 (중앙값 대비)').getByText('100ml당 중앙값 12,480원'),
    ).toBeInTheDocument();
  });

  it('ROC-54: 표본 충분도 문구는 서버 문구 그대로다(예비 단계의 긴 문구 포함)', async () => {
    await openWith((proposed) => {
      proposed.sample = {
        judgement: { code: 'preliminary', tone: 'neutral', label: '예비' },
        label: '표본 예비 (30명 이상 100명 미만)',
        shortLabel: '예비',
      };
    });
    expect(
      card('조회한 사람 (표본 수)').getByText('표본 예비 (30명 이상 100명 미만)'),
    ).toBeInTheDocument();
  });

  it('ROC-54: 추이 칸·고객군의 95% 구간을 그리고 핵심 타깃 후보를 강조한다', async () => {
    server = serveDashboardMetrics();
    renderDashboard();
    await screen.findByRole('group', { name: '가상 구매 전환율' });

    // 추이 표: 칸마다 구간(소수 첫째 자리 %)
    const trend = within(screen.getByRole('group', { name: '기간별 추이' }));
    expect(trend.getAllByText(/\d+\.\d~\d+\.\d%/).length).toBeGreaterThan(0);
    // 핵심 타깃(서버 keyTargetGroups)은 강조 톤이다: 고객군 그림은 연령대·성별 행, 교차표는 칸
    const key = wireMetrics().proposed.keyTargetGroups as string[];
    expect(key.length).toBeGreaterThan(0);
    const emphasized = [
      ...document.querySelectorAll('[data-tone="key"]'),
      ...document.querySelectorAll('[data-key-target]'),
    ];
    expect(emphasized.length).toBe(key.length);
  });
});

describe('ROC-54 블록이 비거나 틀리면 그 부분만 그리지 않는다', () => {
  it('ROC-54: 노출·가격 위치가 null(고유 노출자 0명·중량 없는 상품)이면 그 카드만 빠진다', async () => {
    await openWith((proposed) => {
      proposed.impression = null;
      proposed.pricePosition = null;
    });
    expect(screen.queryByRole('group', { name: '노출 대비 조회율' })).not.toBeInTheDocument();
    expect(screen.queryByRole('group', { name: /가격 위치/ })).not.toBeInTheDocument();
    for (const name of ['가상 구매 전환율', '가상 구매자', '조회한 사람 (표본 수)']) {
      expect(screen.getByRole('group', { name })).toBeInTheDocument();
    }
  });

  it('ROC-54: 구간·직전 칸·표본 문구가 null이면 해당 줄만 없다(값 카드는 그대로)', async () => {
    await openWith((proposed) => {
      proposed.conversionInterval = null;
      proposed.previous = null;
      proposed.sample = null;
    });
    expect(card('가상 구매 전환율').getByText('33.2%')).toBeInTheDocument();
    expect(card('가상 구매 전환율').queryByText(/95% 구간/)).not.toBeInTheDocument();
    expect(card('가상 구매 전환율').queryByText(/%p/)).not.toBeInTheDocument();
    expect(card('가상 구매자').queryByText(/명$/)).toBeInTheDocument();
    expect(card('가상 구매자').queryByText(/^[+−±]\d+명$/)).not.toBeInTheDocument();
    expect(card('조회한 사람 (표본 수)').queryByText(/^표본/)).not.toBeInTheDocument();
  });

  it('ROC-54: 한 블록(노출)의 형식이 틀려도 화면 전체를 실패로 바꾸지 않고 그 카드만 뺀다', async () => {
    await openWith((proposed) => {
      // ADR-040 제안 이름은 서버 이름과 달라 읽히지 않는다
      proposed.impression = { uniqueViewers: 780, viewRate: 0.274 };
    });
    expect(screen.queryByRole('group', { name: '노출 대비 조회율' })).not.toBeInTheDocument();
    expect(screen.getByRole('group', { name: '가격 위치 (중앙값 대비)' })).toBeInTheDocument();
    expect(screen.queryByText(/서버와 연결하지 못했어요/)).not.toBeInTheDocument();
  });

  it('ROC-54: 추이 구간이 틀리면 추이 그림은 구간 없이 그리고 지표는 그대로다', async () => {
    await openWith((proposed) => {
      proposed.trendIntervals = [{ period: '10/5', lower: 0.1, upper: 0.2 }];
    });
    expect(screen.getByRole('group', { name: '기간별 추이' })).toBeInTheDocument();
    expect(card('가상 구매 전환율').getByText('33.2%')).toBeInTheDocument();
  });

  it('ROC-54: proposed가 통째로 없어도 핵심 지표·추이·고객군은 그린다', async () => {
    const body = wireMetrics();
    const withoutProposed: Partial<typeof body> = { ...body };
    delete withoutProposed.proposed;
    server = serveDashboardMetrics(() => ({ status: 200, data: withoutProposed }));
    renderDashboard();
    await screen.findByRole('group', { name: '가상 구매 전환율' });

    expect(card('가상 구매 전환율').getByText('33.2%')).toBeInTheDocument();
    expect(card('가상 구매자').getByText('71명')).toBeInTheDocument();
    expect(screen.getByRole('group', { name: '기간별 추이' })).toBeInTheDocument();
    expect(screen.queryByRole('group', { name: '노출 대비 조회율' })).not.toBeInTheDocument();
  });
});

describe('ROC-54 AI 인사이트 탭의 서버 판정 카드', () => {
  function renderInsights() {
    return render(
      <QueryClientProvider client={createTestQueryClient()}>
        <MemoryRouter>
          <InsightsContainer />
        </MemoryRouter>
      </QueryClientProvider>,
    );
  }

  it('ROC-54·ROC-59: 서버가 주는 판정 카드 5장(표본 충분도·카테고리 대비 반응·기간 추이·핵심 타깃·가격 검토 방향)을 받은 순서·문구 그대로 그린다', async () => {
    server = serveDashboardMetrics();
    renderInsights();

    const list = await screen.findByRole('list', { name: '서버 판정' });
    const cards = within(list).getAllByRole('listitem');
    expect(cards.map((item) => item.querySelector('p')?.textContent)).toEqual([
      '표본 충분도',
      '카테고리 대비 반응',
      '기간 추이',
      '핵심 타깃',
      '가격 검토 방향',
    ]);
    // 카드는 인덱스가 아니라 이름(key에 대응하는 label)으로 찾는다.
    const byName = (name: string) =>
      within(cards.find((item) => item.querySelector('p')?.textContent === name) as HTMLElement);
    expect(byName('표본 충분도').getByText('판정 가능')).toHaveClass('text-ok');
    expect(byName('표본 충분도').getByText(/고유 조회자 214명/)).toBeInTheDocument();
    expect(byName('카테고리 대비 반응').getByText('높음')).toHaveClass('text-ok');
    expect(byName('기간 추이').getByText('변화 판정 없음')).toHaveClass('text-fg2');
    expect(byName('핵심 타깃').getByText('후보 2개')).toBeInTheDocument();
    expect(byName('가격 검토 방향').getByText('점검 신호 없음')).toBeInTheDocument();
  });

  it('ROC-54: 판정 카드가 비어 있으면(빈 배열·null·틀린 모양) 카드 줄만 그리지 않고 리포트 칸은 그린다', async () => {
    for (const judgements of [[], null, [{ key: 'sample' }]]) {
      server?.restore();
      const body = wireMetrics();
      body.proposed.judgements = judgements;
      server = serveDashboardMetrics(() => ({ status: 200, data: body }));
      const view = renderInsights();

      await screen.findByRole('region', { name: 'AI 인사이트 리포트' });
      expect(screen.queryByRole('list', { name: '서버 판정' })).not.toBeInTheDocument();
      view.unmount();
    }
  });
});

describe('ROC-54 실제 값으로 그렸을 때 긴 값·큰 수·음수·null', () => {
  it('ROC-54: 긴 상품명·긴 분류 경로·큰 수를 그려도 깨지지 않고 글자가 그대로 보인다', async () => {
    const longName =
      '국내산 100% 유기농 현미 누룽지와 저염 김자반을 곁들인 한 끼 든든 비건 컵밥 대용량 가족 패키지 세트';
    const longPath =
      '가공식품 > 즉석식품/간편식 > 컵밥/덮밥/죽 전문 매장 입점 상품용 확장 분류 이름이 아주 긴 소분류';
    const body = wireMetrics();
    const big = 1_234_567;
    body.core = { ...body.core, uniqueViewers: big, uniqueBuyers: 345_678, purchases: 456_789 };
    (body.proposed.impression as { uniqueImpressed: number }).uniqueImpressed = 9_876_543;
    server = serveDashboardMetrics(() => ({ status: 200, data: body }), {
      products: () => ({
        status: 200,
        data: {
          items: [{ ...FIRST, name: longName, categoryPath: longPath, price: 1_234_000 }],
          nextCursor: null,
        },
      }),
    });
    renderDashboard();
    await screen.findByRole('group', { name: '가상 구매 전환율' });

    expect(screen.getByRole('heading', { name: longName })).toBeInTheDocument();
    expect(
      screen.getAllByText(new RegExp(`${longPath} · 테스트 가격 1,234,000원 · 진열 중`)).length,
    ).toBeGreaterThan(0);
    expect(card('조회한 사람 (표본 수)').getByText('1,234,567명')).toBeInTheDocument();
    expect(card('가상 구매자').getByText('345,678명')).toBeInTheDocument();
    expect(card('노출 대비 조회율').getByText('노출된 사람 9,876,543명')).toBeInTheDocument();
  });
});

/*
 * ROC-200 핵심 퍼널·테스트 가격 위치 패널을 실제 응답 모양으로 연 대시보드에서 본다.
 * TC 시나리오 없음: ROC-200 — 대시보드가 응답의 노출·가격 위치 값으로 두 패널을 그리고 값이 없으면 안내한다
 */
describe('ROC-200 핵심 퍼널·테스트 가격 위치 패널', () => {
  it('ROC-200: 응답 값으로 두 패널을 그리고 핵심 카드의 가격 위치 카드도 그대로 둔다', async () => {
    server = serveDashboardMetrics();
    renderDashboard();
    await screen.findByRole('group', { name: '가상 구매 전환율' });

    const funnel = within(screen.getByRole('region', { name: /핵심 퍼널/ }));
    expect(funnel.getByText('780명')).toBeInTheDocument();
    expect(funnel.getByText('전환 27.4% · 이탈 566명')).toBeInTheDocument();
    expect(funnel.getByText('전환 33.2% · 이탈 143명')).toBeInTheDocument();
    const price = within(screen.getByRole('region', { name: '테스트 가격의 카테고리 안 위치' }));
    expect(price.getByText('테스트 100g당 4,900원 (+9.4%)')).toBeInTheDocument();
    expect(price.getByText('25% 3,900원')).toBeInTheDocument();
    expect(screen.getByRole('group', { name: '가격 위치 (중앙값 대비)' })).toBeInTheDocument();
  });

  it('ROC-200: impression이 null이면 노출 카드는 빠지고 퍼널 패널은 "-"와 안내로 그린다', async () => {
    await openWith((proposed) => {
      proposed.impression = null;
    });

    expect(screen.queryByRole('group', { name: '노출 대비 조회율' })).not.toBeInTheDocument();
    const funnel = within(screen.getByRole('region', { name: /핵심 퍼널/ }));
    expect(funnel.getByText('아직 노출 데이터가 없어요')).toBeInTheDocument();
    expect(funnel.getByText('214명')).toBeInTheDocument();
    expect(funnel.getByText('전환 33.2% · 이탈 143명')).toBeInTheDocument();
  });

  it('ROC-200: pricePosition에 테스트 가격(unitPrice)이 없으면 블록을 버리고 가격 위치 카드·그림 없이 이유 안내를 보인다', async () => {
    await openWith((proposed) => {
      const position = { ...(proposed.pricePosition as Record<string, unknown>) };
      delete position.unitPrice;
      proposed.pricePosition = position;
    });

    expect(screen.queryByRole('group', { name: /가격 위치/ })).not.toBeInTheDocument();
    expect(screen.queryByTestId('price-plot')).not.toBeInTheDocument();
    expect(screen.getByText(/가격 위치를 계산하지 못했어요/)).toBeInTheDocument();
    // 나머지 블록은 그대로다.
    expect(screen.getByRole('group', { name: '노출 대비 조회율' })).toBeInTheDocument();
  });

  it('ROC-200: pricePosition이 null이면 가격 위치 카드는 빠지고 패널은 이유 안내를 보인다', async () => {
    await openWith((proposed) => {
      proposed.pricePosition = null;
    });

    expect(screen.queryByRole('group', { name: /가격 위치/ })).not.toBeInTheDocument();
    const panel = within(screen.getByRole('region', { name: '테스트 가격의 카테고리 안 위치' }));
    expect(panel.getByText(/가격 위치를 계산하지 못했어요/)).toBeInTheDocument();
    expect(screen.queryByTestId('price-plot')).not.toBeInTheDocument();
  });
});
