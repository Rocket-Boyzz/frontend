import { act, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { VirtualOrder } from '../../api/virtualOrders';
import { renderInRouter } from '../../test/renderInRouter';
import { MyPage } from './MyPage';
import { MOCK_VIRTUAL_ORDERS } from './myOrderMocks';
import { DELIVERY_STAGE_AFTER_MS } from './deliveryStatus';

/*
 * 단계 전환 때 갱신(공통 ADR-051 결정 3, 전환 시각에 맞춘 갱신은 ROC-293) 프로필 카드까지 다시 그려지지 않는지 확인한다.
 * 렌더 횟수를 직접 셀 수 없어서, 프로필 카드가 쓰는 공통 Button(로그아웃)과 카드 안 DeliveryProgress를 감싸
 * 함수가 불린 횟수를 센다. 프로필 카드가 다시 그려지면 로그아웃 Button 함수가 다시 불린다.
 */
const renderCounts = vi.hoisted(() => ({ logoutButton: 0, deliveryProgress: 0 }));

vi.mock('../../components/ui', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../components/ui')>();
  return {
    ...actual,
    Button: (props: React.ComponentProps<typeof actual.Button>) => {
      renderCounts.logoutButton += 1;
      return <actual.Button {...props} />;
    },
  };
});

vi.mock('./DeliveryProgress', async (importOriginal) => {
  const actual = await importOriginal<typeof import('./DeliveryProgress')>();
  return {
    DeliveryProgress: (props: React.ComponentProps<typeof actual.DeliveryProgress>) => {
      renderCounts.deliveryProgress += 1;
      return <actual.DeliveryProgress {...props} />;
    },
  };
});

const NOW = Date.parse('2026-10-28T05:22:00.000Z');
const SECOND = 1000;

function order(id: string, secondsAgo: number): VirtualOrder {
  return {
    ...MOCK_VIRTUAL_ORDERS[0],
    id,
    orderNo: id,
    createdAt: new Date(NOW - secondsAgo * SECOND).toISOString(),
  };
}

/** 카드마다 배송 진행 제목(지금 단계). 처음부터 도착한 카드는 배송 진행이 없어 빈 문자열이다(ROC-293). */
function cardTitles(): string[] {
  return screen.getAllByRole('article').map((card) => {
    const copy = within(card).queryByTestId('delivery-copy');
    return copy ? (within(copy).getAllByText(/.+/)[0].textContent ?? '') : '';
  });
}

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(NOW);
  renderCounts.logoutButton = 0;
  renderCounts.deliveryProgress = 0;
});

afterEach(() => {
  vi.useRealTimers();
});

describe('MyPage 단계 갱신 때 다시 그리는 범위(ROC-39·ROC-293)', () => {
  it('단계가 바뀌지 않는 동안에는 프로필 카드와 주문 카드가 다시 그려지지 않는다', () => {
    // 첫 주문은 방금 주문(주문 완료), 둘째 주문은 한참 전이라 이미 도착해서 배송 진행을 그리지 않는다.
    renderInRouter(
      <MyPage profile={{ nickname: '장보는곰' }} orders={[order('a', 0), order('b', 3600)]} />,
    );
    expect(cardTitles()).toEqual(['주문 완료', '']);
    const profileRenders = renderCounts.logoutButton;
    const progressRenders = renderCounts.deliveryProgress;
    expect(progressRenders).toBe(1);

    // 1초씩 3번: 첫 주문은 아직 상품 담는 중(3.5초) 전이라 단계가 그대로다.
    for (let second = 1; second <= 3; second += 1) {
      act(() => {
        vi.advanceTimersByTime(SECOND);
      });
    }

    expect(cardTitles()).toEqual(['주문 완료', '']);
    expect(renderCounts.logoutButton).toBe(profileRenders);
    expect(renderCounts.deliveryProgress).toBe(progressRenders);
  });

  it('단계가 바뀌면 그 카드만 다시 그려지고 프로필 카드는 그대로다', () => {
    renderInRouter(
      <MyPage profile={{ nickname: '장보는곰' }} orders={[order('a', 0), order('b', 3600)]} />,
    );
    const profileRenders = renderCounts.logoutButton;
    const progressRenders = renderCounts.deliveryProgress;

    act(() => {
      vi.advanceTimersByTime(DELIVERY_STAGE_AFTER_MS.packing);
    });

    expect(cardTitles()).toEqual(['상품 담는 중', '']);
    // 단계가 바뀐 첫 주문 카드의 DeliveryProgress만 한 번 더 그려진다.
    expect(renderCounts.deliveryProgress).toBe(progressRenders + 1);
    expect(renderCounts.logoutButton).toBe(profileRenders);
  });

  it('ROC-293: 배송 중 지도의 트럭이 움직이는 동안에도 카드(DeliveryProgress)는 다시 그려지지 않는다', () => {
    renderInRouter(
      <MyPage profile={{ nickname: '장보는곰' }} orders={[order('a', 11), order('b', 11.5)]} />,
    );
    expect(cardTitles()).toEqual(['배송 중', '배송 중']);
    const progressRenders = renderCounts.deliveryProgress;
    const marker = () =>
      screen
        .getAllByRole('article')[0]
        .querySelector('[data-map-marker]')
        ?.getAttribute('transform');
    const before = marker();

    act(() => {
      vi.advanceTimersByTime(SECOND);
    });

    // 1초 사이에 단계는 그대로(배송 중, 도착은 14초)이고, 트럭은 장면 안에서만 옮긴다.
    expect(marker()).not.toBe(before);
    expect(renderCounts.deliveryProgress).toBe(progressRenders);
  });
});
