import { describeFeature, loadFeature } from '@amiceli/vitest-cucumber';
import { cleanup, screen } from '@testing-library/react';
import { expect, test } from 'vitest';
import { MOCK_COMPANY_PRODUCTS } from '../pages/dashboard/dashboardMocks';
import { metricsWireBody, serveDashboardMetrics } from '../test/dashboardMetricsApi';
import { renderWithRoute, TEST_AUTH_STATES } from '../test/renderWithRoute';

const feature = await loadFeature('./dashboard.feature');

/**
 * `.feature`의 상품 A. 상품 목록은 가짜 서버가 목 상품을 서버 응답 모양으로 돌려주고, 화면이 처음 고르는 첫 상품(최근 진열)이 상품 A다.
 * 지표는 가짜 서버가 이 상품 id의 실제 API 응답 모양으로 돌려준다.
 */
const [PRODUCT_A] = MOCK_COMPANY_PRODUCTS;
const ALL_PERIOD = { from: '2026-10-05', to: '2026-10-25' };
const DASHBOARD_PATH = '/biz/admin?tab=dashboard';

/** 'Asia/Seoul 2026-10-26 00:00'은 UTC로 전날 15:00이다. */
function listedAtOf(kstDate: string): string {
  const start = Date.parse(`${kstDate}T00:00:00+09:00`);
  return new Date(start).toISOString().replace('.000Z', 'Z');
}

// 시나리오가 모두 @todo면 describeFeature가 빈 묶음을 만들어 Vitest가 실패한다.
// @todo가 빠진 시나리오가 하나라도 생기면 describeFeature를 실행하고, 이 파일에 구현하지 않았으면 red가 된다.
if (feature.scenarii.every((scenario) => scenario.tags.has('todo'))) {
  test.todo(`${feature.name}: 모든 시나리오가 @todo`);
} else {
  describeFeature(feature, ({ AfterEachScenario, Background, Scenario }) => {
    let listedAt = listedAtOf('2026-10-26');
    let uniqueViewers = 0;
    let server: ReturnType<typeof serveDashboardMetrics> | undefined;

    AfterEachScenario(() => {
      cleanup();
      server?.restore();
      server = undefined;
    });

    Background(({ Given }) => {
      Given(
        '기업 {word}의 상품 {word}가 {any}부터 진열 중이다',
        (_, __: string, ___: string, date: string) => {
          listedAt = listedAtOf(date);
        },
      );
    });

    Scenario(
      '고유 조회자가 0명이면 지표 카드 대신 수집 데이터 없음 안내를 보여준다',
      ({ Given, When, Then, And }) => {
        Given('상품 {word}의 고유 조회자가 {int}명이고', (_, __: string, viewers: number) => {
          uniqueViewers = viewers;
        });

        When('기업 {word}가 상품 {word}의 대시보드 화면을 열면', async () => {
          // 서버는 진열일 이전부터 고른 기간을 운영 기간으로 잘라 range를 돌려주고, 조회자 0명이면 core가 모두 0이다.
          // segments는 서버처럼 빈 배열 세 개다.
          const base = metricsWireBody(PRODUCT_A.id, ALL_PERIOD.from, ALL_PERIOD.to, 'week');
          if (!base || uniqueViewers !== 0) throw new Error('이 시나리오는 조회자 0명만 다룬다');
          server = serveDashboardMetrics(() => ({
            status: 200,
            data: {
              ...base,
              range: { ...base.range, from: '2026-10-26', to: '2026-10-31' },
              collection: { ...base.collection, listedAt },
              core: {
                views: 0,
                purchases: 0,
                uniqueViewers: 0,
                uniqueBuyers: 0,
                smallSample: true,
              },
              conversionRate: null,
              trend: [],
              segments: { ageGroup: [], gender: [], ageGroupGender: [] },
            },
          }));
          renderWithRoute(DASHBOARD_PATH, TEST_AUTH_STATES.company);
          await screen.findByRole('heading', { name: PRODUCT_A.name });
          await screen.findByText('아직 수집된 반응이 없습니다.');
        });

        Then('{string}가 보이고', (_, text: string) => {
          expect(screen.getByText(text)).toBeInTheDocument();
        });

        And('진열 상태와 수집 시작일 {string}이 보이고', (_, date: string) => {
          expect(screen.getByText(new RegExp(`진열 중 · 수집 시작 ${date}`))).toBeInTheDocument();
        });

        And('가상 구매 전환율 카드는 보이지 않는다', () => {
          expect(screen.queryByRole('group', { name: '가상 구매 전환율' })).not.toBeInTheDocument();
        });

        And('화면에 0.0%는 보이지 않는다', () => {
          expect(screen.queryByText('0.0%')).not.toBeInTheDocument();
        });
      },
    );
  });
}
