import { describeFeature, loadFeature } from '@amiceli/vitest-cucumber';
import { cleanup, screen, within } from '@testing-library/react';
import { expect } from 'vitest';
import { MOCK_COMPANY_PRODUCTS } from '../pages/dashboard/dashboardMocks';
import type { ProductMetrics } from '../pages/dashboard/dashboardTypes';
import { metricsWireBody, serveDashboardMetrics } from '../test/dashboardMetricsApi';
import { renderWithRoute, TEST_AUTH_STATES } from '../test/renderWithRoute';

const feature = await loadFeature('./dashboard.feature');

/**
 * `.feature`의 상품 A. 상품 목록은 아직 목(ROC-54)이라 화면이 처음 고르는 목 상품이 상품 A다.
 * 지표는 가짜 서버가 이 상품 id의 실제 API 응답 모양으로 돌려준다.
 */
const [PRODUCT_A] = MOCK_COMPANY_PRODUCTS;
const ALL_PERIOD = { from: '2026-10-05', to: '2026-10-25' };
const DASHBOARD_PATH = '/biz/admin?tab=dashboard';

/** 시나리오가 정한 지표 값. 정하지 않은 값은 목 지표 그대로다. */
interface Scene {
  listedAt: string;
  uniqueViewers?: number;
  uniqueBuyers?: number;
  /** 가상 구매를 여러 번 한 소비자 수와 그 구매 횟수 */
  repeatBuyers?: { count: number; times: number };
  conversionRate?: number | null;
}

/** 'Asia/Seoul 2026-10-26 00:00'은 UTC로 전날 15:00이다. */
function listedAtOf(kstDate: string): string {
  const start = Date.parse(`${kstDate}T00:00:00+09:00`);
  return new Date(start).toISOString().replace('.000Z', 'Z');
}

/** 비율 → 서버가 내려 주는 모양(소수 셋째 자리). 가짜 서버가 실제 서버의 값 모양을 흉내 낼 때만 쓴다. */
function serverRatio(buyers: number, viewers: number): number | null {
  return viewers === 0 ? null : Math.round((buyers / viewers) * 1000) / 1000;
}

/** 시나리오 값으로 서버 응답 본문을 만든다. 조회자 0명이면 서버처럼 core 0·빈 trend·빈 segments다. */
function metricsBody(scene: Scene): ProductMetrics {
  const base = metricsWireBody(PRODUCT_A.id, ALL_PERIOD.from, ALL_PERIOD.to, 'week');
  if (!base) throw new Error('상품 A의 목 지표가 없음');
  const collection = { ...base.collection, listedAt: scene.listedAt };
  if (scene.uniqueViewers === 0) {
    return {
      ...base,
      range: { ...base.range, from: '2026-10-26', to: '2026-10-31' },
      collection,
      core: { views: 0, purchases: 0, uniqueViewers: 0, uniqueBuyers: 0, smallSample: true },
      conversionRate: null,
      trend: [],
      segments: { ageGroup: [], gender: [], ageGroupGender: [] },
    };
  }
  const uniqueViewers = scene.uniqueViewers ?? base.core.uniqueViewers;
  const uniqueBuyers = scene.uniqueBuyers ?? base.core.uniqueBuyers;
  const extraPurchases = scene.repeatBuyers
    ? scene.repeatBuyers.count * (scene.repeatBuyers.times - 1)
    : 0;
  return {
    ...base,
    collection,
    core: {
      ...base.core,
      uniqueViewers,
      uniqueBuyers,
      purchases:
        scene.uniqueBuyers === undefined ? base.core.purchases : uniqueBuyers + extraPurchases,
      smallSample: uniqueViewers < 30,
    },
    conversionRate:
      scene.conversionRate !== undefined
        ? scene.conversionRate
        : serverRatio(uniqueBuyers, uniqueViewers),
  };
}

describeFeature(feature, ({ AfterEachScenario, Background, Scenario, ScenarioOutline }) => {
  let scene: Scene = { listedAt: listedAtOf('2026-10-26') };
  let server: ReturnType<typeof serveDashboardMetrics> | undefined;

  AfterEachScenario(() => {
    cleanup();
    server?.restore();
    server = undefined;
    scene = { listedAt: listedAtOf('2026-10-26') };
  });

  /** 지금 시나리오 값으로 대시보드를 열고 지표를 다 불러올 때까지 기다린다. */
  async function openDashboard() {
    server = serveDashboardMetrics(() => ({ status: 200, data: metricsBody(scene) }));
    renderWithRoute(DASHBOARD_PATH, TEST_AUTH_STATES.company);
    await screen.findByRole('heading', { name: PRODUCT_A.name });
  }

  const conversionCard = () => within(screen.getByRole('group', { name: '가상 구매 전환율' }));

  Background(({ Given }) => {
    Given(
      '기업 {word}의 상품 {word}가 {any}부터 진열 중이다',
      (_, __: string, ___: string, date: string) => {
        scene.listedAt = listedAtOf(date);
      },
    );
  });

  Scenario('고유 조회자 100명 중 15명이 구매하면 전환율은 15%다', ({ Given, When, Then, And }) => {
    Given('상품 {word}의 고유 조회자가 {int}명이고', (_, __: string, viewers: number) => {
      scene.uniqueViewers = viewers;
    });

    And('그중 {int}명이 가상 구매를 했고', (_, buyers: number) => {
      scene.uniqueBuyers = buyers;
    });

    And('그중 {int}명은 가상 구매를 {int}번 했다', (_, count: number, times: number) => {
      scene.repeatBuyers = { count, times };
    });

    When('기업 {word}가 상품 {word}의 대시보드를 조회하면', async () => {
      await openDashboard();
      await screen.findByRole('group', { name: '가상 구매 전환율' });
    });

    Then('가상 구매 전환율은 {int}%다', (_, percent: number) => {
      expect(conversionCard().getByText(`${percent}.0%`)).toBeInTheDocument();
    });
  });

  Scenario(
    '고유 조회자가 0명이면 지표 카드 대신 수집 데이터 없음 안내를 보여준다',
    ({ Given, When, Then, And }) => {
      Given('상품 {word}의 고유 조회자가 {int}명이고', (_, __: string, viewers: number) => {
        scene.uniqueViewers = viewers;
      });

      When('기업 {word}가 상품 {word}의 대시보드 화면을 열면', async () => {
        await openDashboard();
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

  ScenarioOutline(
    '화면은 전환율을 다시 반올림하지 않고 퍼센트 소수 첫째 자리로 보여준다',
    ({ Given, When, Then }, variables) => {
      Given('상품 {word}의 가상 구매 전환율이 <전환율>이고', () => {
        scene.conversionRate = Number(variables['전환율']);
      });

      When('기업 {word}가 상품 {word}의 대시보드 화면을 열면', async () => {
        await openDashboard();
        await screen.findByRole('group', { name: '가상 구매 전환율' });
      });

      Then('가상 구매 전환율 자리에 <표시>가 보인다', () => {
        expect(conversionCard().getByText(String(variables['표시']))).toBeInTheDocument();
      });
    },
  );
});
