import { describe, expect, it } from 'vitest';
import { buildFunnel, funnelLost } from './dashboardFunnel';
import {
  MOCK_COMPANY_PRODUCTS,
  MOCK_DASHBOARD_PERIODS,
  mockProductMetrics,
} from './dashboardMocks';
import type { ProductMetrics } from './dashboardTypes';

/*
 * ROC-200 핵심 퍼널 값 계산. 기준 값은 Figma 117:2024(노출 780 → 조회 214 → 구매 71, 이탈 566·143).
 * TC 시나리오 없음: ROC-200 — 노출 → 조회 → 가상 구매 퍼널의 이탈 계산(음수 없음, 노출 없음 처리)
 */

const [FIRST] = MOCK_COMPANY_PRODUCTS;
const [ALL] = MOCK_DASHBOARD_PERIODS;

function metricsWith(
  core: Partial<ProductMetrics['core']>,
  impression: { uniqueImpressed: number; viewRate: number | null } | undefined,
  conversionRate: number | null = 0.332,
): ProductMetrics {
  const base = mockProductMetrics(FIRST.id, ALL, 'week')!;
  const proposed = { ...base.proposed };
  if (impression) proposed.impression = impression;
  else delete proposed.impression;
  return { ...base, core: { ...base.core, ...core }, conversionRate, proposed };
}

describe('ROC-200 funnelLost', () => {
  it('앞 단계에서 뒤 단계를 뺀 사람 수다', () => {
    expect(funnelLost(780, 214)).toBe(566);
    expect(funnelLost(214, 71)).toBe(143);
  });

  it('뒤 단계가 더 많아도(조회 없이 구매, ADR-050) 음수가 되지 않고 0이다', () => {
    expect(funnelLost(10, 12)).toBe(0);
  });
});

describe('ROC-200 buildFunnel', () => {
  it('Figma 값: 노출 780 → 조회 214 → 구매 71, 이탈 566·143, 가장 많이 빠지는 구간은 노출 → 조회', () => {
    const funnel = buildFunnel(
      metricsWith(
        { uniqueViewers: 214, uniqueBuyers: 71 },
        { uniqueImpressed: 780, viewRate: 0.274 },
      ),
    );

    expect(funnel).toMatchObject({ impressed: 780, viewers: 214, buyers: 71, scale: 780 });
    expect(funnel.viewRate).toBe(0.274);
    expect(funnel.drops).toEqual([
      { key: 'impression-to-view', rate: 0.274, lost: 566, isWorst: true },
      { key: 'view-to-purchase', rate: 0.332, lost: 143, isWorst: false },
    ]);
  });

  it('조회 → 구매 이탈이 더 크면 그 구간이 가장 많이 빠지는 구간이다', () => {
    const funnel = buildFunnel(
      metricsWith(
        { uniqueViewers: 300, uniqueBuyers: 20 },
        { uniqueImpressed: 400, viewRate: 0.75 },
      ),
    );

    expect(funnel.drops.map((drop) => [drop.key, drop.lost, drop.isWorst])).toEqual([
      ['impression-to-view', 100, false],
      ['view-to-purchase', 280, true],
    ]);
  });

  it('이탈 수가 같으면 앞 구간만 강조한다', () => {
    const funnel = buildFunnel(
      metricsWith({ uniqueViewers: 60, uniqueBuyers: 10 }, { uniqueImpressed: 110, viewRate: 0.5 }),
    );
    expect(funnel.drops.map((drop) => drop.isWorst)).toEqual([true, false]);
  });

  it('이탈이 모두 0명이면 강조하지 않는다', () => {
    const funnel = buildFunnel(
      metricsWith({ uniqueViewers: 10, uniqueBuyers: 10 }, { uniqueImpressed: 10, viewRate: 1 }, 1),
    );
    expect(funnel.drops.map((drop) => [drop.lost, drop.isWorst])).toEqual([
      [0, false],
      [0, false],
    ]);
  });

  it('구매자가 조회자보다 많으면 조회 → 구매 이탈은 0명이고 막대 기준은 가장 큰 단계다', () => {
    const funnel = buildFunnel(
      metricsWith(
        { uniqueViewers: 5, uniqueBuyers: 9 },
        { uniqueImpressed: 20, viewRate: 0.25 },
        1.8,
      ),
    );

    expect(funnel.drops[1]).toMatchObject({ lost: 0, isWorst: false });
    expect(funnel.scale).toBe(20);
  });

  it('조회자가 노출자보다 많아도 노출 → 조회 이탈은 0명이다', () => {
    const funnel = buildFunnel(
      metricsWith({ uniqueViewers: 30, uniqueBuyers: 3 }, { uniqueImpressed: 25, viewRate: 0.8 }),
    );
    expect(funnel.drops[0].lost).toBe(0);
    expect(funnel.scale).toBe(30);
  });

  it('노출 데이터가 없으면 노출자·노출 → 조회 이탈이 없고 조회 → 구매 이탈만 남아 조회자가 막대 기준이다', () => {
    const funnel = buildFunnel(metricsWith({ uniqueViewers: 214, uniqueBuyers: 71 }, undefined));

    expect(funnel.impressed).toBeNull();
    expect(funnel.viewRate).toBeNull();
    expect(funnel.scale).toBe(214);
    expect(funnel.drops).toEqual([
      { key: 'view-to-purchase', rate: 0.332, lost: 143, isWorst: true },
    ]);
  });
});
