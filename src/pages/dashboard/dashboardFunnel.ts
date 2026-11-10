import type { ProductMetrics, Ratio } from './dashboardTypes';

/*
 * SCR-023 핵심 퍼널 · 노출 → 조회 → 가상 구매(ROC-200, Figma 117:2024 · 모바일 123:2472)의 값 계산.
 * 노출자는 proposed.impression.uniqueImpressed, 조회자·구매자는 core, 단계 전환율은 서버가 준 viewRate·conversionRate다.
 * 화면에서 비율을 다시 계산하지 않는다(ADR-040). 막대 길이와 이탈 사람 수만 여기서 구한다.
 */

/** 이탈이 어느 단계 사이인지. 노출 → 상세 조회, 상세 조회 → 가상 구매 */
export type FunnelDropKey = 'impression-to-view' | 'view-to-purchase';

export interface FunnelDrop {
  key: FunnelDropKey;
  /** 서버가 준 단계 전환율(0~1). 없으면 null */
  rate: Ratio | null;
  /** 이 단계에서 빠진 사람 수(음수가 되지 않는다) */
  lost: number;
  /** 두 이탈 중 가장 많이 빠지는 구간이면 true(Figma 설명 "빨간 글씨가 가장 많이 빠지는 구간"). 모두 0명이면 없다. */
  isWorst: boolean;
}

export interface Funnel {
  /** 고유 노출자. 고른 기간에 노출자가 0명이면 서버가 impression을 주지 않아 null이다. */
  impressed: number | null;
  viewers: number;
  buyers: number;
  /** 막대가 100%인 사람 수. 세 단계 중 가장 큰 값이라 어떤 막대도 트랙을 넘지 않는다. */
  scale: number;
  /** 노출 대비 조회율(서버 값). 노출 데이터가 없으면 null */
  viewRate: Ratio | null;
  /** 노출 → 조회 이탈은 노출 데이터가 있을 때만 있다. */
  drops: FunnelDrop[];
}

/**
 * 빠진 사람 수. 조회 없이 구매한 사람 때문에 구매자가 조회자보다 많을 수 있어(ADR-050) 음수는 0으로 둔다.
 * 노출 → 조회도 같다: 조회자는 노출 기록이 없는 사람을 포함할 수 있다.
 */
export function funnelLost(from: number, to: number): number {
  return Math.max(0, from - to);
}

export function buildFunnel(metrics: ProductMetrics): Funnel {
  const { uniqueViewers: viewers, uniqueBuyers: buyers } = metrics.core;
  const impression = metrics.proposed?.impression;
  const impressed = impression?.uniqueImpressed ?? null;
  const drops: Omit<FunnelDrop, 'isWorst'>[] = [];
  if (impression) {
    drops.push({
      key: 'impression-to-view',
      rate: impression.viewRate,
      lost: funnelLost(impression.uniqueImpressed, viewers),
    });
  }
  drops.push({
    key: 'view-to-purchase',
    rate: metrics.conversionRate,
    lost: funnelLost(viewers, buyers),
  });
  // 같은 수면 앞 단계를 고른다.
  const worst = drops.reduce((top, drop) => (drop.lost > top.lost ? drop : top));
  return {
    impressed,
    viewers,
    buyers,
    scale: Math.max(impressed ?? 0, viewers, buyers),
    viewRate: impression?.viewRate ?? null,
    drops: drops.map((drop) => ({ ...drop, isWorst: drop === worst && drop.lost > 0 })),
  };
}
