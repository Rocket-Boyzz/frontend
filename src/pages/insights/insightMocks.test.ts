import { describe, expect, it } from 'vitest';
import {
  MOCK_COMPANY_PRODUCTS,
  MOCK_DASHBOARD_PERIODS,
  MOCK_HELD_PRODUCT,
  MOCK_NO_DATA_PRODUCT,
  MOCK_TODAY,
  mockProductMetrics,
} from '../dashboard/dashboardMocks';
import { periodOptions } from '../dashboard/dashboardPeriods';
import type { ProductMetrics } from '../dashboard/dashboardTypes';
import {
  createMockInsightApi,
  createMockInsightHistoryApi,
  createMockInsightRecords,
  MOCK_INSIGHT_HISTORY,
  MOCK_INSIGHT_NOW,
  MOCK_INSIGHT_RESULT,
  mockInsightMetrics,
  mockSmallSampleInsightResult,
  nextSeoulMidnight,
} from './insightMocks';

const [FIRST, SECOND, THIRD] = MOCK_COMPANY_PRODUCTS;
const [ALL, , LAST_WEEK] = MOCK_DASHBOARD_PERIODS;

/** 끝날 때까지 조회해 응답을 모두 모은다. */
async function pollAll(productId: string, period = ALL) {
  const api = createMockInsightApi();
  const accepted = await api.submit({ productId, period });
  const jobs = [];
  for (let i = 0; i < 10; i += 1) {
    const job = await api.getJob(accepted.jobId);
    jobs.push(job);
    if (job.status === 'COMPLETED' || job.status === 'FAILED') break;
  }
  return { accepted, jobs };
}

describe('ROC-229 AI 인사이트 화면 목 지표', () => {
  it('첫 상품은 가격 위치·판정 카드 가격 근거만 v2 숫자(100g당 942원·중앙값 870원·+8.3%)이고 리포트 근거 지표와 같다', () => {
    const insight = mockInsightMetrics(FIRST.id, ALL, 'week')!;
    expect(insight.proposed?.pricePosition).toMatchObject({
      diffRate: 0.083,
      medianPrice: 870,
      p25Price: 760,
      p75Price: 1010,
      unitPrice: 942,
    });
    // 서버 규칙: 카테고리 대비 반응이 높음이라 가격은 no_signal(backend JudgementLabels). 가격 평가('비싸다')는 근거로 쓰지 않는다.
    const priceCard = insight.proposed?.judgements?.find((card) => card.key === 'price');
    expect(priceCard?.basis).toBe('카테고리 대비 반응이 낮지 않아 가격 점검 신호가 없습니다.');
    expect(priceCard?.judgement).toEqual({
      code: 'no_signal',
      tone: 'neutral',
      label: '점검 신호 없음',
    });
    expect(priceCard?.basis).not.toContain('비싸다');
    const priceEvidence = MOCK_INSIGHT_RESULT.insight.evidence.find(
      (item) => item.metric === '카테고리 중앙값 대비 가격 차이',
    );
    expect(priceEvidence?.value).toBe(insight.proposed?.pricePosition?.diffRate);
    // 가격 위치·판정 근거 밖의 값은 대시보드 목과 같다.
    const dashboard = mockProductMetrics(FIRST.id, ALL, 'week')!;
    expect({ ...insight, proposed: undefined }).toEqual({ ...dashboard, proposed: undefined });
    expect(insight.proposed?.categoryBaseline).toEqual(dashboard.proposed?.categoryBaseline);
  });

  it('대시보드 목 지표는 그대로(+9.4% · 중앙값 4,480원)이고 다른 상품은 대시보드 목과 같다', () => {
    expect(mockProductMetrics(FIRST.id, ALL, 'week')!.proposed?.pricePosition).toMatchObject({
      diffRate: 0.094,
      medianPrice: 4480,
    });
    expect(mockInsightMetrics(SECOND.id, ALL, 'week')).toEqual(
      mockProductMetrics(SECOND.id, ALL, 'week'),
    );
  });
});

describe('ROC-61 목 인사이트 API(202 + jobId, 작업 조회)', () => {
  it('접수는 202 응답 모양이고 jobId·statusUrl을 준다', async () => {
    const { accepted } = await pollAll(FIRST.id);
    expect(accepted).toMatchObject({ type: 'insight', status: 'CREATED' });
    expect(accepted.statusUrl).toBe(`/api/v1/ai-jobs/${accepted.jobId}`);
  });

  it('첫 상품 전체 기간은 RUNNING을 거쳐 COMPLETED이고, 한 작업 안에서 실행 ID가 같다', async () => {
    const { jobs } = await pollAll(FIRST.id);
    expect(jobs.map((job) => job.status)).toEqual(['RUNNING', 'RUNNING', 'COMPLETED']);
    const traceIds = new Set(jobs.map((job) => job.traceId));
    expect(traceIds.size).toBe(1);
    expect(jobs[2].result?.traceId).toBe(jobs[0].traceId);
  });

  it('리포트 본문(214명·3주)은 첫 상품 전체 기간에만 쓰고, 다른 기간·상품은 실패 목이다', async () => {
    const otherPeriod = (await pollAll(FIRST.id, LAST_WEEK)).jobs.at(-1)!;
    expect(otherPeriod.status).toBe('FAILED');
    expect(otherPeriod.error?.details?.traceId).toBe(otherPeriod.traceId);
    expect((await pollAll(SECOND.id)).jobs.at(-1)?.error?.code).toBe('INSIGHT_VALIDATION_FAILED');
  });

  it('소표본 조합(셋째 상품 최근 1주, 고유 조회자 19명)도 완료 리포트가 나오고, 숫자는 그 기간 지표와 같고 고객군 결론이 없다', async () => {
    const { jobs } = await pollAll(THIRD.id, LAST_WEEK);
    const done = jobs.at(-1)!;
    expect(done.status).toBe('COMPLETED');
    expect(done.result?.traceId).toBe(done.traceId);
    const { core } = mockProductMetrics(THIRD.id, LAST_WEEK, 'week')!;
    expect(core.uniqueViewers).toBeLessThan(30);
    const insight = done.result!.insight;
    expect(insight.evidence.slice(0, 3)).toEqual([
      { metric: '고유 조회자 수', value: core.uniqueViewers, unit: 'count' },
      { metric: '고유 구매자 수', value: core.uniqueBuyers, unit: 'count' },
      { metric: '가상 구매 전환율', value: expect.any(Number), unit: 'rate' },
    ]);
    // Figma 382:4168 문장 구성
    expect(insight.target).toBe(
      '표본이 적어 고객군별 결론을 내리지 않았습니다. 연령대×성별 모든 칸의 조회자가 30명 미만이라, 어느 고객군이 핵심 타깃인지 판단하기 어렵습니다.',
    );
    expect(insight.conclusion).toMatch(
      /^표본이 적어 출시 여부나 핵심 타깃을 판단하기 어렵습니다\./,
    );
    expect(insight.next[0]).toBe(
      '고유 조회자가 30명 이상 모일 때까지 수집을 이어 간 뒤 리포트 다시 만들기',
    );
    expect(done.result!.checks.judgement).toBe('pass');
    expect(insight.conclusion).toContain(`${core.uniqueViewers}명`);
    // AIR-008: 금지 표현을 쓰지 않는다
    const text = JSON.stringify(insight);
    for (const banned of ['성공을 보장', '적정가', '구매력']) expect(text).not.toContain(banned);
  });

  it('작업마다 실행 ID가 다르다', async () => {
    const a = (await pollAll(FIRST.id)).jobs[0].traceId;
    const b = (await pollAll(FIRST.id)).jobs[0].traceId;
    expect(a).not.toBe(b);
  });
});

describe('ROC-61 소표본 조합의 서버 판정 카드(Figma 382:3912)', () => {
  it('5장 모두 "판정 보류"이고 근거는 그 기간 숫자로 쓴다', () => {
    const metrics = mockProductMetrics(THIRD.id, LAST_WEEK, 'week')!;
    const cards = metrics.proposed?.judgements ?? [];
    expect(cards.map((card) => card.label)).toEqual([
      '표본 충분도',
      '카테고리 대비 반응',
      '기간 추이',
      '핵심 타깃',
      '가격 검토 방향',
    ]);
    for (const card of cards) {
      // 서버의 판정 보류는 code insufficient, tone neutral이다(backend ADR 2026-11-04-dashboard-category-baseline).
      expect(card.judgement).toEqual({ code: 'insufficient', tone: 'neutral', label: '판정 보류' });
    }
    const n = metrics.core.uniqueViewers;
    expect(cards[0].basis).toBe(`고유 조회자 ${n}명 (30명 미만)`);
    expect(cards[1].basis).toMatch(/^전환율 \d+\.\d% \(95% 구간 \d+\.\d%~\d+\.\d%\) · 표본 부족$/);
    expect(cards[2].basis).toBe('수집 21일째 · 표본 부족');
    expect(cards[3].basis).toBe('모든 고객군 30명 미만 · 고객군별 결론 없음');
    expect(cards[4].basis).toBe('가격 평가 응답 적음');
  });
});

describe('ROC-61 고유 조회자 0명(core 모두 0)은 데이터 없음', () => {
  it('목 API는 이런 조합을 접수 단계에서 NO_DATA(422)로 거절한다', async () => {
    const metrics = mockProductMetrics(FIRST.id, ALL, 'week')!;
    const api = createMockInsightApi({
      metricsOf: () => ({
        ...metrics,
        core: { views: 0, purchases: 0, uniqueViewers: 0, uniqueBuyers: 0 },
        conversionRate: null,
      }),
    });
    await expect(api.submit({ productId: FIRST.id, period: ALL })).rejects.toMatchObject({
      status: 422,
      code: 'NO_DATA',
    });
  });
});

describe('ROC-61 소표본 목 문장(Figma 382:4168 구성, 가격 위치는 중앙값 기준 ADR-035)', () => {
  const UNIT_PRICE_POSITION = {
    diffRate: 0.083,
    medianPrice: 870,
    p25Price: 760,
    p75Price: 1010,
    unitPrice: 942,
    amountUnit: 'g',
  } as const;
  const HOLD_PRICE_DIRECTION =
    '카테고리 대비 반응을 판정하지 않아 가격 방향은 판단하지 않았습니다.';

  /** 소표본 목 지표에 가격 위치만 바꿔 끼운 값 */
  function withPricePosition(
    pricePosition: NonNullable<NonNullable<ProductMetrics['proposed']>['pricePosition']>,
  ): ProductMetrics {
    const metrics = mockProductMetrics(FIRST.id, LAST_WEEK, 'week')!;
    return { ...metrics, proposed: { ...metrics.proposed, pricePosition } };
  }

  it('ROC-216 가격 문장은 100g당 가격을 100g당 중앙값과 비교한다(Figma 382:4230). 전체 가격 4,900원은 비교에 쓰지 않는다', () => {
    const { improve } = mockSmallSampleInsightResult(
      withPricePosition(UNIT_PRICE_POSITION),
      'run-1',
    ).insight;
    expect(improve).toBe(
      `테스트 상품 100g당 가격 942원은 비빔면 100g당 중앙값 870원보다 8.3% 높고 25~75% 구간 안에 있습니다. ${HOLD_PRICE_DIRECTION}`,
    );
    expect(improve).not.toContain('4,900');
    expect(improve).not.toContain('평균');
    expect(improve).not.toContain('가격 평가');
  });

  it('ROC-216 단위가 ml이면 "100ml당", 단위가 없으면 100g당을 붙이지 않고 "단위 가격"이라 쓴다', () => {
    expect(
      mockSmallSampleInsightResult(
        withPricePosition({ ...UNIT_PRICE_POSITION, amountUnit: 'ml' }),
        'run-1',
      ).insight.improve,
    ).toMatch(/^테스트 상품 100ml당 가격 942원은 비빔면 100ml당 중앙값 870원보다 8\.3% 높고 /);
    const withoutUnit = { ...UNIT_PRICE_POSITION, amountUnit: undefined };
    const { improve } = mockSmallSampleInsightResult(
      withPricePosition(withoutUnit),
      'run-1',
    ).insight;
    expect(improve).toMatch(/^테스트 상품 단위 가격 942원은 비빔면 중앙값 870원보다 8\.3% 높고 /);
    expect(improve).not.toContain('100g당');
  });

  it('ROC-216 25~75% 구간 밖이면 "밖", 중앙값보다 낮으면 "낮고", 같으면 "같고"로 쓴다(증감은 부호 없이 방향 말로)', () => {
    expect(
      mockSmallSampleInsightResult(
        withPricePosition({ ...UNIT_PRICE_POSITION, diffRate: -0.2, unitPrice: 696 }),
        'run-1',
      ).insight.improve,
    ).toMatch(
      /^테스트 상품 100g당 가격 696원은 비빔면 100g당 중앙값 870원보다 20\.0% 낮고 25~75% 구간 밖에 있습니다\./,
    );
    expect(
      mockSmallSampleInsightResult(
        withPricePosition({ ...UNIT_PRICE_POSITION, diffRate: 0, unitPrice: 870 }),
        'run-1',
      ).insight.improve,
    ).toMatch(
      /^테스트 상품 100g당 가격 870원은 비빔면 100g당 중앙값 870원과 같고 25~75% 구간 안에 있습니다\./,
    );
  });

  it('ROC-216 가격 위치가 없으면 가격 문장을 쓰지 않고 가격 방향 판단 보류 문장만 쓴다', () => {
    const metrics = mockProductMetrics(FIRST.id, LAST_WEEK, 'week')!;
    const noPrice = { ...metrics, proposed: { ...metrics.proposed, pricePosition: undefined } };
    expect(mockSmallSampleInsightResult(noPrice, 'run-1').insight.improve).toBe(
      HOLD_PRICE_DIRECTION,
    );
  });

  it('위험 요인: 수집 7일째까지는 "수집 N일째라 진열 초기 …", 그보다 길면 기간 표현 없이 소표본 위험만 쓴다', () => {
    const metrics = mockProductMetrics(THIRD.id, LAST_WEEK, 'week')!;
    const listedOn = (listedAt: string) => ({
      ...metrics,
      collection: { ...metrics.collection, listedAt },
    });
    // range.to 2026-10-25. 10/20 진열 → 6일째, 10/19 진열 → 7일째, 10/18 진열 → 8일째
    expect(
      mockSmallSampleInsightResult(listedOn('2026-10-19T15:00:00Z'), 'run-1').insight.risk,
    ).toBe(
      '가상 구매는 실제 결제와 다를 수 있습니다. 수집 6일째라 진열 초기 조회자의 반응이 크게 반영되었을 수 있습니다.',
    );
    expect(
      mockSmallSampleInsightResult(listedOn('2026-10-18T15:00:00Z'), 'run-1').insight.risk,
    ).toMatch(/수집 7일째라 진열 초기/);
    const later =
      '가상 구매는 실제 결제와 다를 수 있습니다. 표본이 적어 몇 명의 행동만으로도 전환율이 크게 달라질 수 있습니다.';
    expect(
      mockSmallSampleInsightResult(listedOn('2026-10-17T15:00:00Z'), 'run-1').insight.risk,
    ).toBe(later);
    expect(mockSmallSampleInsightResult(metrics, 'run-1').insight.risk).toBe(later);
  });

  it('첫 상품 판정 카드의 가격 근거는 Figma 119:2381 표기(중앙값 대비·25~75% 구간)다', () => {
    const cards = mockProductMetrics(FIRST.id, ALL, 'week')!.proposed?.judgements ?? [];
    expect(cards.find((card) => card.key === 'price')?.basis).toBe(
      '중앙값 대비 +9.4%, 25~75% 구간 안 · ‘비싸다’ 28.8%(응답 52명)',
    );
  });
});

describe('ROC-57 목 상품과 맞물림(병합 후)', () => {
  it('수집 데이터 없음 상품(core 모두 0)은 접수에서 NO_DATA(422)로 거절한다', async () => {
    const [period] = periodOptions(MOCK_NO_DATA_PRODUCT.listedAt, MOCK_TODAY);
    await expect(
      createMockInsightApi().submit({ productId: MOCK_NO_DATA_PRODUCT.id, period }),
    ).rejects.toMatchObject({ status: 422, code: 'NO_DATA' });
  });

  it('판정 보류 상품(23명, 가격 위치 있음)은 Figma 382:4127처럼 중앙값 가격 문장과 판정 카드가 나온다', async () => {
    const [period] = periodOptions(MOCK_HELD_PRODUCT.listedAt, MOCK_TODAY);
    const { jobs } = await pollAll(MOCK_HELD_PRODUCT.id, period);
    const insight = jobs.at(-1)!.result!.insight;
    expect(insight.improve).toBe(
      '테스트 상품 100g당 가격 4,900원은 막국수 100g당 중앙값 4,480원보다 9.4% 높고 25~75% 구간 안에 있습니다. 카테고리 대비 반응을 판정하지 않아 가격 방향은 판단하지 않았습니다.',
    );
    expect(insight.risk).toMatch(/수집 6일째라 진열 초기/);
    const cards = mockProductMetrics(MOCK_HELD_PRODUCT.id, period, 'week')!.proposed?.judgements;
    expect(cards?.find((card) => card.key === 'price')?.basis).toBe(
      '중앙값 대비 +9.4% · 가격 평가 응답 적음',
    );
    expect(cards?.find((card) => card.key === 'trend')?.basis).toBe('수집 6일째 · 표본 부족');
  });
});

describe('ROC-222 목 서버: 오늘 행 여부로 canCreateToday·regenerableAt을 계산하고 같은 날 재요청은 202 COMPLETED로 다시 쓴다', () => {
  /** 2026-10-26 12:00 KST. 첫 상품 전체 기간에 오늘 만든 기록(09:12)이 있다. */
  const TODAY_NOW = () => new Date(MOCK_INSIGHT_NOW);
  /** 다음 날 12:00 KST. 기록은 모두 지난날이다. */
  const NEXT_DAY_NOW = () => new Date('2026-10-27T03:00:00Z');

  it('nextSeoulMidnight: 접수일(한국 시간)의 다음 자정을 ISO UTC로 준다', () => {
    expect(nextSeoulMidnight(new Date('2026-10-26T03:00:00Z'))).toBe('2026-10-26T15:00:00Z');
    // 한국 시간 10-27 00:00:00 정각은 이미 다음 날이다.
    expect(nextSeoulMidnight(new Date('2026-10-26T15:00:00Z'))).toBe('2026-10-27T15:00:00Z');
    expect(nextSeoulMidnight(new Date('2026-10-26T14:59:59Z'))).toBe('2026-10-26T15:00:00Z');
  });

  it('오늘 만든 기록이 있으면 canCreateToday false + 다음 자정의 regenerableAt, 없으면 true이고 regenerableAt 키가 없다', async () => {
    const locked = createMockInsightHistoryApi({
      records: createMockInsightRecords({ now: TODAY_NOW }),
    });
    expect(await locked.list({ productId: FIRST.id, period: ALL })).toMatchObject({
      canCreateToday: false,
      regenerableAt: '2026-10-26T15:00:00Z',
    });

    const open = createMockInsightHistoryApi({
      records: createMockInsightRecords({ now: NEXT_DAY_NOW }),
    });
    const list = await open.list({ productId: FIRST.id, period: ALL });
    expect(list.canCreateToday).toBe(true);
    expect('regenerableAt' in list).toBe(false);
    expect(list.items).toHaveLength(3);
  });

  it('하루 한 번은 상품+기간 단위다: 다른 기간·다른 상품은 오늘 기록이 없어 true', async () => {
    const api = createMockInsightHistoryApi({
      records: createMockInsightRecords({ now: TODAY_NOW }),
    });
    expect((await api.list({ productId: FIRST.id, period: LAST_WEEK })).canCreateToday).toBe(true);
    expect((await api.list({ productId: SECOND.id, period: ALL })).canCreateToday).toBe(true);
  });

  it('오늘 기록이 있는 기간에 접수하면 새로 만들지 않고 202 COMPLETED + regenerableAt이며, 첫 조회에서 바로 그 기록의 결과를 준다', async () => {
    const records = createMockInsightRecords({ now: TODAY_NOW });
    const api = createMockInsightApi({ records });
    const accepted = await api.submit({ productId: FIRST.id, period: ALL });
    expect(accepted).toMatchObject({ type: 'insight', status: 'COMPLETED' });
    expect(accepted.regenerableAt).toBe('2026-10-26T15:00:00Z');

    const job = await api.getJob(accepted.jobId);
    expect(job).toMatchObject({
      status: 'COMPLETED',
      insightId: MOCK_INSIGHT_HISTORY[0].id,
      generatedAt: MOCK_INSIGHT_HISTORY[0].generatedAt,
      regenerableAt: '2026-10-26T15:00:00Z',
    });
    expect(job.result?.insight.summary).toBe(MOCK_INSIGHT_RESULT.insight.summary);
    // 새 기록이 생기지 않는다.
    expect(records.list(FIRST.id, ALL)).toHaveLength(3);
  });

  it('새로 만든 완료 결과는 기록으로 저장되어 목록이 잠기고, 같은 날 다시 접수하면 재사용(COMPLETED)으로 같은 기록을 준다', async () => {
    const records = createMockInsightRecords({ now: NEXT_DAY_NOW });
    const jobApi = createMockInsightApi({ records });
    const historyApi = createMockInsightHistoryApi({ records });
    expect((await historyApi.list({ productId: FIRST.id, period: ALL })).canCreateToday).toBe(true);

    const accepted = await jobApi.submit({ productId: FIRST.id, period: ALL });
    expect(accepted.status).toBe('CREATED');
    expect('regenerableAt' in accepted).toBe(false);
    let job = await jobApi.getJob(accepted.jobId);
    while (job.status === 'RUNNING') job = await jobApi.getJob(accepted.jobId);
    expect(job).toMatchObject({
      status: 'COMPLETED',
      generatedAt: '2026-10-27T03:00:00.000Z',
      regenerableAt: '2026-10-27T15:00:00Z',
    });
    expect(job.insightId).toBeTruthy();
    // 한 번 끝난 작업을 다시 조회해도 기록이 늘지 않는다.
    expect(await jobApi.getJob(accepted.jobId)).toBe(job);

    const list = await historyApi.list({ productId: FIRST.id, period: ALL });
    expect(list).toMatchObject({ canCreateToday: false, regenerableAt: '2026-10-27T15:00:00Z' });
    expect(list.items[0]).toMatchObject({ id: job.insightId, generatedAt: job.generatedAt });
    expect(await historyApi.get({ productId: FIRST.id, insightId: job.insightId! })).toEqual(
      job.result,
    );

    const again = await jobApi.submit({ productId: FIRST.id, period: ALL });
    expect(again).toMatchObject({ status: 'COMPLETED', regenerableAt: '2026-10-27T15:00:00Z' });
    expect(await jobApi.getJob(again.jobId)).toMatchObject({
      status: 'COMPLETED',
      insightId: job.insightId,
    });
    expect(records.list(FIRST.id, ALL)).toHaveLength(4);
  });

  it('실패한 작업은 저장하지 않아 목록은 계속 true다', async () => {
    const records = createMockInsightRecords({ now: NEXT_DAY_NOW });
    const jobApi = createMockInsightApi({ records });
    const historyApi = createMockInsightHistoryApi({ records });
    // 첫 상품의 다른 기간은 검사 실패로 끝난다.
    const { jobs } = await (async () => {
      const accepted = await jobApi.submit({ productId: FIRST.id, period: LAST_WEEK });
      const polled = [];
      for (let i = 0; i < 10; i += 1) {
        const job = await jobApi.getJob(accepted.jobId);
        polled.push(job);
        if (job.status === 'COMPLETED' || job.status === 'FAILED') break;
      }
      return { jobs: polled };
    })();
    expect(jobs.at(-1)?.status).toBe('FAILED');
    const list = await historyApi.list({ productId: FIRST.id, period: LAST_WEEK });
    expect(list).toEqual({ items: [], canCreateToday: true });
  });
});
