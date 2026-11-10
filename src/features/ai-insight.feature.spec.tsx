import { describeFeature, loadFeature } from '@amiceli/vitest-cucumber';
import { cleanup, fireEvent, screen } from '@testing-library/react';
import { expect, test } from 'vitest';
import { MOCK_COMPANY_PRODUCTS } from '../pages/dashboard/dashboardMocks';
import { MOCK_VALIDATION_FAILED } from '../pages/insights/insightMocks';
import { metricsWireBody, serveDashboardMetrics } from '../test/dashboardMetricsApi';
import type { MockApiCall, MockApiReply } from '../test/mockApi';
import { renderWithRoute, TEST_AUTH_STATES } from '../test/renderWithRoute';

const feature = await loadFeature('./ai-insight.feature');

/** `.feature`의 상품 A: 상품 목록의 첫 상품. 화면이 처음 고르는 상품이다. */
const [PRODUCT_A] = MOCK_COMPANY_PRODUCTS;
const ALL_PERIOD = { from: '2026-10-05', to: '2026-10-25' };
const FAILED_JOB_ID = 'job-failed';
const FAILED_TRACE_ID = 'trace-001';

interface AggregateRow {
  지표: string;
  값: string;
}

/** 작업은 접수 직후 실패로 조회된다. 생성 기록은 비어 있어 리포트 만들기 버튼이 보인다. */
function failingInsightApi(call: MockApiCall): MockApiReply | undefined {
  if (call.method === 'POST' && /\/insights$/.test(call.url)) {
    return {
      status: 202,
      data: {
        jobId: FAILED_JOB_ID,
        type: 'insight',
        status: 'CREATED',
        statusUrl: `/api/v1/ai-jobs/${FAILED_JOB_ID}`,
      },
    };
  }
  if (call.url === `/ai-jobs/${FAILED_JOB_ID}`) {
    return {
      status: 200,
      data: {
        jobId: FAILED_JOB_ID,
        type: 'insight',
        status: 'FAILED',
        traceId: FAILED_TRACE_ID,
        error: MOCK_VALIDATION_FAILED,
      },
    };
  }
  const history = /\/insights\?from=([^&]*)&to=([^&]*)/.exec(call.url);
  if (history) {
    return {
      status: 200,
      data: { from: history[1], to: history[2], items: [], canCreateToday: true },
    };
  }
  return undefined;
}

// 시나리오가 모두 @todo면 describeFeature가 빈 묶음을 만들어 Vitest가 실패한다.
// @todo가 빠진 시나리오가 하나라도 생기면 describeFeature를 실행하고, 이 파일에 구현하지 않았으면 red가 된다.
if (feature.scenarii.every((scenario) => scenario.tags.has('todo'))) {
  test.todo(`${feature.name}: 모든 시나리오가 @todo`);
} else {
  describeFeature(feature, ({ AfterEachScenario, Background, Scenario }) => {
    let viewers = 0;
    let buyers = 0;
    let rate = 0;
    let server: ReturnType<typeof serveDashboardMetrics> | undefined;

    AfterEachScenario(() => {
      cleanup();
      server?.restore();
      server = undefined;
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

    /** 가짜 서버. 지표는 상품 A의 전체 기간 목 값에 집계 결과(Background)를 덮어 쓰고, AI 작업은 실패로 답한다. */
    function serveFailingInsight() {
      server = serveDashboardMetrics(
        ({ from, to, unit }) => {
          const base = metricsWireBody(PRODUCT_A.id, ALL_PERIOD.from, ALL_PERIOD.to, unit);
          if (!base) throw new Error('목 지표가 없습니다');
          return {
            status: 200,
            data: {
              ...base,
              range: { ...base.range, from, to },
              core: { ...base.core, uniqueViewers: viewers, uniqueBuyers: buyers },
              conversionRate: rate / 100,
            },
          };
        },
        { insights: failingInsightApi },
      );
    }

    Scenario(
      '리포트 생성이 실패하면 실패 안내와 함께 대시보드로 가는 링크를 보여준다',
      ({ Given, When, Then, And }) => {
        Given('상품 {word}의 AI 인사이트 작업이 실패하고', () => {
          serveFailingInsight();
        });

        When('기업 {word}가 상품 {word}의 AI 인사이트 탭에서 리포트 만들기를 누르면', async () => {
          renderWithRoute('/biz/admin?tab=insights', TEST_AUTH_STATES.company);
          fireEvent.click(await screen.findByRole('button', { name: '리포트 만들기' }));
        });

        Then('{string}가 보이고', async (_, text: string) => {
          // 작업 조회는 2초 간격 폴링이라 첫 응답까지 기다린다.
          expect(
            await screen.findByText(new RegExp(text), {}, { timeout: 4000 }),
          ).toBeInTheDocument();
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
          serveFailingInsight();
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
  });
}
