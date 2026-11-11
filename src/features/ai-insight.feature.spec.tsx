import { describeFeature, loadFeature } from '@amiceli/vitest-cucumber';
import { cleanup, fireEvent, screen, waitFor, within } from '@testing-library/react';
import { expect, type MockInstance, vi } from 'vitest';
import { AI_JOB_POLL_INTERVAL_MS } from '../api/aiJobs';
import {
  MOCK_COMPANY_PRODUCTS,
  MOCK_DASHBOARD_PERIODS,
  MOCK_NO_DATA_PRODUCT,
  mockProductMetrics,
} from '../pages/dashboard/dashboardMocks';
import { GENDER_LABEL } from '../pages/dashboard/dashboardGroups';
import type { ProductMetrics, SegmentMetric, TrendUnit } from '../pages/dashboard/dashboardTypes';
import { ADR_061_NORMAL_RESULT } from '../pages/insights/insightExamples';
import {
  createMockInsightRecords,
  MOCK_BUDGET_EXCEEDED,
  MOCK_INSIGHT_HISTORY,
  MOCK_INSIGHT_NOW,
  MOCK_VALIDATION_FAILED,
  mockHistoryResult,
} from '../pages/insights/insightMocks';
import { InsightsTab } from '../pages/insights/InsightsTab';
import type { InsightPanelState, InsightResult } from '../pages/insights/insightTypes';
import { metricsWireBody, serveDashboardMetrics } from '../test/dashboardMetricsApi';
import { errorBody, type MockApiCall, type MockApiReply } from '../test/mockApi';
import { renderInRouter } from '../test/renderInRouter';
import { renderWithRoute, TEST_AUTH_STATES } from '../test/renderWithRoute';

const feature = await loadFeature('./ai-insight.feature');

/** `.feature`의 상품: A는 상품 목록의 첫 상품(화면이 처음 고르는 상품), B는 수집된 반응이 없는 상품, C는 두 번째 상품이다. */
const [PRODUCT_A, PRODUCT_C] = MOCK_COMPANY_PRODUCTS;
const PRODUCTS = { A: PRODUCT_A, B: MOCK_NO_DATA_PRODUCT, C: PRODUCT_C } as const;
const [ALL_PERIOD] = MOCK_DASHBOARD_PERIODS;
const FAILED_JOB_ID = 'job-failed';
const CREATED_TODAY_HINT = '오늘 이미 만들었어요. 자정(00:00) 이후 다시 만들 수 있어요.';
/** 서버 시계가 "오늘"인 날. 생성 기록 목의 오늘 기록(2026-10-26 09:12 KST)이 오늘이 되는 시각이다. */
const SERVER_NOW = () => new Date(MOCK_INSIGHT_NOW);

/** `.feature`의 기간 이름 → 기간 선택지 id(dashboardPeriods). */
const PERIOD_IDS: Record<string, string> = {
  전체: 'all',
  '최근 2주': 'last-2-weeks',
  '최근 1주': 'last-week',
};

type ProductLetter = keyof typeof PRODUCTS;
type ChartKey = 'summary' | 'target' | 'improve' | 'risk' | 'limit';
const CHART_KEYS: readonly ChartKey[] = ['summary', 'target', 'improve', 'risk', 'limit'];

/** 리포트 항목 이름 → 항목 안의 차트 이름(InsightReport.tsx). */
const CHART_ROLES: Record<string, 'group' | 'list'> = {
  '가상 구매 전환율 비교': 'group',
  '고객군별 가상 구매 전환율': 'group',
};

interface AggregateRow {
  지표: string;
  값: string;
}

/** 작업 조회 한 번에 돌려줄 응답. 시나리오가 정한 순서대로 돌려주고 마지막 응답은 되풀이한다. */
type JobReply = { status: string; traceId?: string; error?: unknown };

interface InsightScript {
  /** 접수(POST) 응답. 없으면 202 CREATED. */
  submit?: MockApiReply;
  /** 작업 조회 응답 순서. */
  jobs?: readonly JobReply[];
}

/** 작업 조회가 정한 응답을 돌려주는 인사이트 가짜 서버. 생성 기록은 비어 있어 리포트 만들기 버튼이 보인다. */
function scriptedInsightApi({ submit, jobs = [] }: InsightScript) {
  let polls = 0;
  return function insightApi(call: MockApiCall): MockApiReply | undefined {
    if (call.method === 'POST' && /\/insights$/.test(call.url)) {
      return (
        submit ?? {
          status: 202,
          data: {
            jobId: FAILED_JOB_ID,
            type: 'insight',
            status: 'CREATED',
            statusUrl: `/api/v1/ai-jobs/${FAILED_JOB_ID}`,
          },
        }
      );
    }
    if (call.url === `/ai-jobs/${FAILED_JOB_ID}`) {
      const reply = jobs[Math.min(polls, jobs.length - 1)];
      polls += 1;
      return { status: 200, data: { jobId: FAILED_JOB_ID, type: 'insight', ...reply } };
    }
    const history = /\/insights\?from=([^&]*)&to=([^&]*)/.exec(call.url);
    if (history) {
      return {
        status: 200,
        data: { from: history[1], to: history[2], items: [], canCreateToday: true },
      };
    }
    return undefined;
  };
}

/** 작업이 접수 직후 실패로 조회되는 서버 응답. */
const FAILED_JOB: JobReply = {
  status: 'FAILED',
  traceId: 'trace-001',
  error: MOCK_VALIDATION_FAILED,
};

/** 서버 응답의 오류 본문(접수가 거절되는 경우). */
function rejectedReply(status: number, code: string, message: string): MockApiReply {
  return { status, data: errorBody(code, message) };
}

/** 응답의 항목 하나가 빠졌거나 다르게 온 결과를 만든다(서버 응답은 항목이 빠질 수 있어 느슨하게 덮어쓴다). */
function withInsight(base: InsightResult, patch: Record<string, unknown>): InsightResult {
  return { ...base, insight: { ...base.insight, ...patch } } as unknown as InsightResult;
}

/** 리포트 항목(번호 붙은 제목의 영역). 제목이 "2핵심 타깃"처럼 번호로 시작해 이름 끝으로 찾는다. */
function reportSection(title: string): HTMLElement {
  const heading = screen.getByRole('heading', {
    level: 4,
    name: (name) => name.endsWith(title),
  });
  const section = heading.closest('section');
  if (!section) throw new Error(`항목 영역이 없습니다: ${title}`);
  return section;
}

function reportItem(title: string) {
  return within(reportSection(title));
}

/** 연령대·성별 이름 "20대 여성" → 응답 group "20대·여" */
function groupOf(label: string): string {
  const [age, genderLabel] = label.split(' ');
  const gender = Object.entries(GENDER_LABEL).find(([, text]) => text === genderLabel)?.[0];
  if (!gender) throw new Error(`성별을 알 수 없는 고객군: ${label}`);
  return `${age}·${gender}`;
}

/** "18.0%" → 0.18 */
function ratioOf(percentText: string): number {
  return Number(percentText.replace('%', '')) / 100;
}

function segment(group: string, rate: number): SegmentMetric {
  return {
    group,
    uniqueViewers: 40,
    uniqueBuyers: Math.round(40 * rate),
    rate,
    smallSample: false,
  };
}

describeFeature(feature, ({ AfterEachScenario, Background, Scenario, ScenarioOutline }) => {
  let viewers = 0;
  let buyers = 0;
  let rate = 0;
  let server: ReturnType<typeof serveDashboardMetrics> | undefined;
  let timerSpy: MockInstance<typeof setTimeout> | undefined;
  let records = createMockInsightRecords({ now: SERVER_NOW });
  let result: InsightResult = ADR_061_NORMAL_RESULT;
  let keyTargetGroups: string[] = [];
  let targetRates: number[] = [];

  AfterEachScenario(() => {
    cleanup();
    server?.restore();
    server = undefined;
    timerSpy?.mockRestore();
    timerSpy = undefined;
    records = createMockInsightRecords({ now: SERVER_NOW });
    result = ADR_061_NORMAL_RESULT;
    keyTargetGroups = [];
    targetRates = [];
  });

  Background(({ Given }) => {
    Given('상품 {word}의 집계 결과가 다음과 같고', (_, __: string, table: AggregateRow[]) => {
      const value = (metric: string) => {
        const row = table.find((candidate) => candidate['지표'] === metric);
        if (!row) throw new Error(`집계 결과에 없는 지표: ${metric}`);
        return Number(row['값']);
      };
      viewers = value('고유 조회자 수');
      buyers = value('고유 가상 구매자 수');
      rate = value('가상 구매 전환율(%)');
    });
  });

  /**
   * 작업 조회 간격(2초)만 짧게 줄여 시나리오가 4초씩 기다리지 않게 한다.
   * 간격이 2초인 것은 useInsightJob 단위 테스트가 확인한다(AI_JOB_POLL_INTERVAL_MS).
   */
  function shortenPollInterval() {
    const realSetTimeout = globalThis.setTimeout;
    timerSpy = vi
      .spyOn(globalThis, 'setTimeout')
      .mockImplementation(((handler: TimerHandler, delay?: number, ...args: unknown[]) =>
        realSetTimeout(
          handler,
          delay === AI_JOB_POLL_INTERVAL_MS ? 50 : delay,
          ...args,
        )) as typeof setTimeout);
  }

  /** 지표는 상품 A의 전체 기간 목 값에 집계 결과(Background)를 덮어 쓴다. */
  function aggregatedMetricsReply(request: { from: string; to: string; unit: TrendUnit }) {
    const base = metricsWireBody(PRODUCT_A.id, ALL_PERIOD.from, ALL_PERIOD.to, request.unit);
    if (!base) throw new Error('목 지표가 없습니다');
    return {
      status: 200,
      data: {
        ...base,
        range: { ...base.range, from: request.from, to: request.to },
        core: { ...base.core, uniqueViewers: viewers, uniqueBuyers: buyers },
        conversionRate: rate / 100,
      },
    };
  }

  /**
   * 가짜 서버. AI 작업은 script대로 답한다.
   * 지표는 집계 결과(Background)를 덮어 쓴 상품 A 값이고, hasAggregates가 false면 상품별 목 지표를 그대로 쓴다(상품·기간을 고르는 시나리오).
   */
  function serveInsight(script: InsightScript, { hasAggregates = true } = {}) {
    shortenPollInterval();
    server = serveDashboardMetrics(hasAggregates ? aggregatedMetricsReply : undefined, {
      insights: scriptedInsightApi(script),
    });
  }

  /** 지금 화면의 리포트 칸. 상태가 바뀌면 칸이 새로 그려지므로 쓸 때마다 다시 찾는다. */
  function reportPanel() {
    return within(screen.getByRole('region', { name: 'AI 인사이트 리포트' }));
  }

  /** 생성 기록을 불러와 고른 기록의 리포트까지 그려진 뒤의 새로 만들기 버튼 */
  async function createAgainButton() {
    await screen.findByRole('region', { name: '한 줄 결론' });
    return reportPanel().getByRole('button', { name: '새로 만들기' });
  }

  /** 상품 A의 AI 인사이트 탭을 열고 리포트 만들기를 누른다. */
  async function openInsightsAndCreate() {
    renderWithRoute('/biz/admin?tab=insights', TEST_AUTH_STATES.company);
    fireEvent.click(await screen.findByRole('button', { name: '리포트 만들기' }));
  }

  /** 완료한 결과를 가진 리포트 화면. 지표는 Background의 집계 결과를 덮어 쓴 상품 A 값이다. */
  function renderReport(metrics: ProductMetrics) {
    const state: InsightPanelState = {
      kind: 'job',
      job: { jobId: 'job-1', status: 'COMPLETED', traceId: 'run-1', result },
    };
    renderInRouter(
      <InsightsTab
        products={MOCK_COMPANY_PRODUCTS}
        selectedProductId={PRODUCT_A.id}
        onProductChange={() => {}}
        periods={MOCK_DASHBOARD_PERIODS}
        selectedPeriodId={ALL_PERIOD.id}
        onPeriodChange={() => {}}
        metrics={metrics}
        insight={state}
        onCreateInsight={() => {}}
        onRetryInsight={() => {}}
      />,
    );
  }

  /** Background의 집계 결과를 덮어 쓴 상품 A의 지표. 고객군 전환율을 정한 시나리오는 그 값을 쓴다. */
  function aggregatedMetrics(): ProductMetrics {
    const base = mockProductMetrics(PRODUCT_A.id, ALL_PERIOD, 'week');
    if (!base) throw new Error('목 지표가 없습니다');
    const groups = new Set(keyTargetGroups);
    const targetSegments = keyTargetGroups.map((group, index) =>
      segment(group, targetRates[index]),
    );
    return {
      ...base,
      core: { ...base.core, uniqueViewers: viewers, uniqueBuyers: buyers },
      conversionRate: rate / 100,
      segments: {
        ...base.segments,
        ageGroupGender: [
          ...base.segments.ageGroupGender.filter((item) => !groups.has(item.group)),
          ...targetSegments,
        ],
      },
      proposed: {
        ...base.proposed,
        keyTargetGroups,
        ...(keyTargetGroups.length > 1 && {
          keyTargetGap: {
            first: keyTargetGroups[0],
            second: keyTargetGroups[1],
            diff: 0,
            code: 'close' as const,
          },
        }),
      },
    };
  }

  ScenarioOutline(
    '리포트를 만드는 동안 생성 중 안내와 실행 ID를 보여준다',
    ({ Given, When, Then, And }, variables) => {
      Given(
        '인사이트 작업 조회가 상태 <상태>와 실행 ID {string}을 돌려주고',
        (_, traceId: string) => {
          serveInsight({ jobs: [{ status: variables['상태'], traceId }] });
        },
      );
      When('기업 {word}가 상품 {word}의 AI 인사이트 탭에서 리포트 만들기를 누르면', async () => {
        await openInsightsAndCreate();
      });
      Then('{string}가 보이고', async (_, text: string) => {
        expect(await screen.findByText(text, { exact: false })).toBeInTheDocument();
      });
      And('{string}이 보이고', async (_, text: string) => {
        expect(await screen.findByText(text)).toBeInTheDocument();
      });
      And('{string} 버튼은 누를 수 없다', (_, name: string) => {
        expect(screen.getByRole('button', { name })).toBeDisabled();
      });
    },
  );
  Scenario(
    '인사이트 작업이 실패로 끝나면 생성 중 안내 대신 실패 안내와 실행 ID를 보여준다',
    ({ Given, When, Then, And }) => {
      Given(
        '인사이트 작업 조회가 처음에는 RUNNING을, 다음에는 FAILED와 실행 ID {string}을 돌려주고',
        (_, traceId: string) => {
          serveInsight({
            jobs: [
              { status: 'RUNNING', traceId },
              { ...FAILED_JOB, traceId },
            ],
          });
        },
      );
      When('기업 {word}가 상품 {word}의 AI 인사이트 탭에서 리포트 만들기를 누르면', async () => {
        await openInsightsAndCreate();
      });
      Then('{string}가 보이고', async (_, text: string) => {
        expect(await screen.findByText(text, { exact: false })).toBeInTheDocument();
      });
      And('{string}가 보이고', async (_, text: string) => {
        expect(await screen.findByText(text)).toBeInTheDocument();
      });
      And('{string}는 보이지 않는다', (_, text: string) => {
        expect(screen.queryByText(text, { exact: false })).not.toBeInTheDocument();
      });
    },
  );

  Scenario(
    '인사이트 리포트의 대표 핵심 타깃과 핵심 타깃 막대는 서버가 정한 순위를 따른다',
    ({ Given, And, When, Then }) => {
      Given(
        '서버가 고른 핵심 타깃 후보가 {any}, {any} 순이고',
        (_, first: string, second: string) => {
          keyTargetGroups = [groupOf(first), groupOf(second)];
        },
      );
      And('두 고객군의 가상 구매 전환율이 모두 {any}이고', (_, percent: string) => {
        // 서버가 보내는 값은 소수 셋째 자리까지라 두 값이 정말 같고, 순위는 서버 순서가 정한다.
        // 여기서는 보이는 값만 같게(0.1796·0.1804 → 둘 다 18.0%) 두고 둘째를 아주 조금 높게 둔다.
        // 화면이 전환율을 다시 비교해 고르면 둘째가 앞서 이 시나리오가 실패한다.
        const base = ratioOf(percent);
        targetRates = [base - 0.0004, base + 0.0004];
      });
      When('기업 {word}가 상품 {word}의 AI 인사이트 리포트를 보면', () => {
        renderReport(aggregatedMetrics());
      });
      Then(
        '한 줄 결론 옆 핵심 타깃 수치는 {any} {any}이고',
        (_, label: string, percent: string) => {
          const hero = within(screen.getByRole('region', { name: '한 줄 결론' }));
          const stats = hero.getAllByRole('listitem').map((item) => item.textContent ?? '');
          expect(stats.find((text) => text.startsWith(label))).toContain(percent);
          // 대표 핵심 타깃은 한 줄 결론 옆에 하나만 보인다.
          expect(stats.filter((text) => text.startsWith('30대 여성'))).toHaveLength(0);
        },
      );
      And(
        '{string} 항목의 막대는 {any}, {any} 순서다',
        (_, item: string, first: string, second: string) => {
          const group = reportItem(item).getByRole('group', { name: '고객군별 가상 구매 전환율' });
          const bars = within(group)
            .getAllByRole('listitem')
            .map((bar) => bar.textContent ?? '');
          expect(bars[0].startsWith(first)).toBe(true);
          expect(bars[1].startsWith(second)).toBe(true);
        },
      );
    },
  );

  Scenario(
    '오늘 이미 만든 리포트가 있으면 새로 만들기를 막고 자정 이후 다시 만들 수 있다고 안내한다',
    ({ Given, When, Then, And }) => {
      Given('기업 {word}가 오늘 상품 {word}의 리포트를 이미 만들었고', () => {
        // 서버 시계의 오늘(2026-10-26)에 만든 기록이 있다. 브라우저 시계와 달라도 서버 값만 따른다.
        records = createMockInsightRecords({ now: SERVER_NOW });
        server = serveDashboardMetrics(undefined, { insightRecords: records });
      });
      When('기업 {word}가 같은 기간으로 상품 {word}의 AI 인사이트 탭을 열면', async () => {
        renderWithRoute('/biz/admin?tab=insights', TEST_AUTH_STATES.company);
        await createAgainButton();
      });
      Then('새로 만들기 버튼은 누를 수 없고', () => {
        expect(screen.getByRole('button', { name: '새로 만들기' })).toBeDisabled();
      });
      And('{string}가 보인다', (_, text: string) => {
        expect(screen.getByText(text)).toBeInTheDocument();
      });
    },
  );

  Scenario(
    '화면을 연 뒤 다른 기기에서 오늘 만든 리포트가 있으면 리포트 만들기를 눌렀을 때 그 리포트를 보이고 새로 만들기를 막는다',
    ({ Given, When, Then, And }) => {
      Given(
        '기업 {word}가 상품 {word}의 AI 인사이트 탭을 연 뒤 다른 기기에서 같은 기간의 리포트를 오늘 만들었고',
        async () => {
          // 탭을 열 때는 기록이 없어 리포트 만들기 버튼이 보인다.
          records = createMockInsightRecords({ items: [], now: SERVER_NOW });
          server = serveDashboardMetrics(undefined, { insightRecords: records });
          renderWithRoute('/biz/admin?tab=insights', TEST_AUTH_STATES.company);
          await screen.findByRole('button', { name: '리포트 만들기' });
          // 그 뒤 다른 기기에서 오늘 같은 상품·기간의 리포트를 만들어 서버에 저장됐다.
          const [otherDeviceItem] = MOCK_INSIGHT_HISTORY;
          records.save(
            PRODUCT_A.id,
            ALL_PERIOD,
            otherDeviceItem,
            mockHistoryResult(otherDeviceItem),
          );
        },
      );
      When('기업 {word}가 상품 {word}의 AI 인사이트 탭에서 리포트 만들기를 누르면', () => {
        fireEvent.click(screen.getByRole('button', { name: '리포트 만들기' }));
      });
      Then('다른 기기에서 만든 리포트가 보이고', async () => {
        expect(
          await screen.findByText('3주 동안 조회자 214명 중 71명', { exact: false }),
        ).toBeInTheDocument();
        // 새로 만든 것이 아니라 서버가 같은 날 결과를 다시 줬다: 접수는 한 번이고 기록은 늘지 않는다.
        expect(server?.calls.filter((call) => call.method === 'POST')).toHaveLength(1);
        expect(reportPanel().getAllByRole('option')).toHaveLength(1);
      });
      And('새로 만들기 버튼은 누를 수 없다', async () => {
        await waitFor(() =>
          expect(reportPanel().getByRole('button', { name: '새로 만들기' })).toBeDisabled(),
        );
        expect(reportPanel().getByText(CREATED_TODAY_HINT)).toBeInTheDocument();
      });
    },
  );

  Scenario(
    '조회한 소비자가 없는 상품의 AI 인사이트 탭은 데이터 없음 안내를 보이고 리포트 만들기 버튼을 두지 않는다',
    ({ Given, When, Then, And }) => {
      let productId = '';
      Given(
        '기업 {word}의 상품 {word}는 {any}에 고유 조회자가 0명이고',
        (_, __: string, letter: string) => {
          // 기간 날짜(2026-11-01~2026-11-05)는 가짜 서버의 운영 기간(목 기준일)과 달라 쓰지 않는다.
          // 대신 그 상품의 모든 기간 지표를 조회자 0명으로 돌려준다.
          productId = PRODUCTS[letter as ProductLetter].id;
          server = serveDashboardMetrics(({ productId: id, from, to, unit }) => {
            const base = metricsWireBody(id, from, to, unit);
            if (!base) return undefined;
            return {
              status: 200,
              data: {
                ...base,
                core: { ...base.core, views: 0, purchases: 0, uniqueViewers: 0, uniqueBuyers: 0 },
                conversionRate: null,
              },
            };
          });
        },
      );
      When('기업 {word}가 상품 {word}의 AI 인사이트 탭을 열면', () => {
        renderWithRoute(`/biz/admin?tab=insights&product=${productId}`, TEST_AUTH_STATES.company);
      });
      Then('{string}가 보이고', async (_, text: string) => {
        expect(await screen.findByText(text)).toBeInTheDocument();
      });
      And('리포트 만들기 버튼은 보이지 않는다', () => {
        expect(screen.queryByRole('button', { name: '리포트 만들기' })).not.toBeInTheDocument();
      });
    },
  );

  Scenario(
    '리포트 생성이 실패하면 실패 안내와 함께 대시보드로 가는 링크를 보여준다',
    ({ Given, When, Then, And }) => {
      Given('상품 {word}의 AI 인사이트 작업이 실패하고', () => {
        serveInsight({ jobs: [FAILED_JOB] });
      });
      When('기업 {word}가 상품 {word}의 AI 인사이트 탭에서 리포트 만들기를 누르면', async () => {
        await openInsightsAndCreate();
      });
      Then('{string}가 보이고', async (_, text: string) => {
        expect(await screen.findByText(text, { exact: false })).toBeInTheDocument();
      });
      And('{string} 링크가 보인다', (_, name: string) => {
        expect(screen.getByRole('link', { name })).toHaveAttribute(
          'href',
          '/biz/admin?tab=dashboard',
        );
      });
    },
  );

  Scenario(
    '리포트 생성이 실패한 뒤에도 대시보드 화면에서 지표를 볼 수 있다',
    ({ Given, When, Then, And }) => {
      // 대시보드는 AI 작업 결과를 부르지 않는다. 작업이 실패하는 서버에서 대시보드가 지표를 받는지 본다.
      Given('상품 {word}의 AI 인사이트 작업이 실패했고', () => {
        serveInsight({ jobs: [FAILED_JOB] });
      });
      When('기업 {word}가 상품 {word}의 대시보드 화면을 열면', async () => {
        renderWithRoute('/biz/admin?tab=dashboard', TEST_AUTH_STATES.company);
        await screen.findByRole('group', { name: '가상 구매 전환율' });
      });
      Then('고유 조회자 자리에 {int}명이 보이고', (_, count: number) => {
        // 화면의 고유 조회자 카드 이름은 '조회한 사람 (표본 수)'다(DemandDashboard buildCards).
        expect(screen.getByRole('group', { name: '조회한 사람 (표본 수)' })).toHaveTextContent(
          `${count}명`,
        );
      });
      And('가상 구매 전환율 자리에 {any}가 보인다', (_, text: string) => {
        expect(screen.getByRole('group', { name: '가상 구매 전환율' })).toHaveTextContent(text);
      });
    },
  );

  Scenario(
    '리포트 생성이 실패한 뒤 대시보드 링크를 누르면 보던 상품과 기간의 대시보드가 열린다',
    ({ Given, When, Then }) => {
      Given(
        '기업 {word}가 AI 인사이트 탭에서 상품 목록의 두 번째 상품 {word}와 기간 {any}를 고른 뒤 리포트 생성이 실패했고',
        async (_, __: string, letter: string, periodLabel: string) => {
          // 상품 목록의 첫 상품·기본 기간(전체)이 아닌 선택이라야 기본값으로 열리는 경우와 구별된다.
          serveInsight({ jobs: [FAILED_JOB] }, { hasAggregates: false });
          renderWithRoute('/biz/admin?tab=insights', TEST_AUTH_STATES.company);
          await screen.findByRole('list', { name: '서버 판정' });
          fireEvent.change(screen.getByLabelText('상품'), {
            target: { value: PRODUCTS[letter as ProductLetter].id },
          });
          fireEvent.change(screen.getByLabelText('기간'), {
            target: { value: PERIOD_IDS[periodLabel] },
          });
          fireEvent.click(await screen.findByRole('button', { name: '리포트 만들기' }));
          await screen.findByText('리포트를 만들지 못했어요.', { exact: false });
        },
      );
      When('기업 {word}가 {string} 링크를 누르면', (_, __: string, name: string) => {
        fireEvent.click(screen.getByRole('link', { name }));
      });
      Then(
        '대시보드 화면에서 상품 {word}와 기간 {any}가 선택돼 있다',
        async (_, letter: string, periodLabel: string) => {
          await screen.findByRole('group', { name: '가상 구매 전환율' });
          const product = PRODUCTS[letter as ProductLetter];
          expect(screen.getByRole('heading', { name: product.name })).toBeInTheDocument();
          expect(screen.getByLabelText<HTMLSelectElement>('상품').value).toBe(product.id);
          expect(screen.getByLabelText<HTMLSelectElement>('기간').value).toBe(
            PERIOD_IDS[periodLabel],
          );
        },
      );
    },
  );

  Scenario(
    '예산 상한으로 리포트를 만들지 못하면 일시 중단 안내를 보이고 다시 시도 버튼은 두지 않는다',
    ({ Given, When, Then, And }) => {
      Given('인사이트 요청이 503 AI_BUDGET_EXCEEDED로 거절되고', () => {
        serveInsight({
          submit: rejectedReply(503, MOCK_BUDGET_EXCEEDED.code, MOCK_BUDGET_EXCEEDED.message),
        });
      });
      When('기업 {word}가 상품 {word}의 AI 인사이트 탭에서 리포트 만들기를 누르면', async () => {
        await openInsightsAndCreate();
      });
      Then('{string}가 보이고', async (_, text: string) => {
        expect(await screen.findByText(text, { exact: false })).toBeInTheDocument();
      });
      And('다시 시도 버튼은 보이지 않는다', () => {
        expect(screen.queryByRole('button', { name: '다시 시도' })).not.toBeInTheDocument();
      });
      And('{string} 링크가 보인다', (_, name: string) => {
        expect(screen.getByRole('link', { name })).toBeInTheDocument();
      });
    },
  );
  Scenario(
    '차트 표시 여부가 false인 항목은 인사이트 리포트에서 차트 없이 문장만 보인다',
    ({ Given, When, Then, And }) => {
      Given('인사이트 결과의 charts가 {word}만 false이고 나머지는 true이고', (_, key: ChartKey) => {
        const charts = Object.fromEntries(CHART_KEYS.map((chart) => [chart, chart !== key]));
        result = withInsight(ADR_061_NORMAL_RESULT, { charts });
      });
      When('기업 {word}가 상품 {word}의 AI 인사이트 리포트를 보면', () => {
        renderReport(aggregatedMetrics());
      });
      Then('{string} 항목에 {string} 차트가 보이지 않고', (_, item: string, chart: string) => {
        expect(reportItem(item).queryByRole(CHART_ROLES[chart], { name: chart })).toBeNull();
      });
      And('{string} 항목에 {string} 차트가 보인다', (_, item: string, chart: string) => {
        expect(reportItem(item).getByRole(CHART_ROLES[chart], { name: chart })).toBeVisible();
      });
    },
  );

  Scenario(
    '인사이트 결과의 한 항목만 잘못 오면 그 항목만 대체 문구로 보이고 나머지 항목은 그대로 보인다',
    ({ Given, When, Then, And }) => {
      Given('검사를 모두 통과한 인사이트 결과에서 {word} 항목이 빠져 있고', (_, key: string) => {
        result = withInsight(ADR_061_NORMAL_RESULT, { [key]: undefined });
      });
      When('기업 {word}가 상품 {word}의 AI 인사이트 리포트를 보면', () => {
        renderReport(aggregatedMetrics());
      });
      Then('{string} 항목에 {string}가 보이고', (_, item: string, text: string) => {
        expect(reportItem(item).getByText(text)).toBeVisible();
      });
      And('{string} 항목에 결과의 {word} 문장이 보인다', (_, item: string, key: ChartKey) => {
        const sentence = result.insight[key];
        if (typeof sentence !== 'string') throw new Error(`결과에 ${key} 문장이 없습니다.`);
        // 강조 표기(**…**)는 화면에서 굵은 글씨로 바뀌어 별표 없이 보인다.
        expect(reportSection(item)).toHaveTextContent(sentence.replaceAll('**', ''));
      });
    },
  );
});
