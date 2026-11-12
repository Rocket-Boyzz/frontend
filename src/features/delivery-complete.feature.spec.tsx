import { describeFeature, loadFeature } from '@amiceli/vitest-cucumber';
import { act, cleanup, screen, within } from '@testing-library/react';
import { expect, vi } from 'vitest';
import type { VirtualOrder } from '../api/virtualOrders';
import { DELIVERY_STAGE_AFTER_MS } from '../pages/my/deliveryStatus';
import { MyPage } from '../pages/my/MyPage';
import { MOCK_VIRTUAL_ORDERS } from '../pages/my/myOrderMocks';
import { ARRIVED_SCENE_HOLD_MS } from '../pages/my/useIsDeliveryProgressHidden';
import { renderInRouter } from '../test/renderInRouter';

const feature = await loadFeature('./delivery-complete.feature');

/** 주문 시각. 한국 시간 14:22(2026-10-28T05:22:00Z)이다. */
const ORDER_CREATED_MS = Date.parse(MOCK_VIRTUAL_ORDERS[0].createdAt);
const SECOND_MS = 1000;

function makeOrder(): VirtualOrder {
  return { ...MOCK_VIRTUAL_ORDERS[0] };
}

/** 주문 시각에서 elapsedMs가 지난 때로 기기 시계를 맞춘다. */
function setClockAfterOrder(elapsedMs: number) {
  vi.useFakeTimers();
  vi.setSystemTime(ORDER_CREATED_MS + elapsedMs);
}

function orderCard(): HTMLElement {
  return screen.getByRole('article');
}

describeFeature(feature, ({ AfterEachScenario, Scenario }) => {
  AfterEachScenario(() => {
    cleanup();
    vi.useRealTimers();
  });

  Scenario(
    '화면을 연 채 도착하면 도착 장면이 약 2초 보인 뒤 배송 진행 영역이 사라진다',
    ({ Given, And, When, Then }) => {
      let order: VirtualOrder;

      Given('소비자 C1이 주문 후 배송 중 단계인 가상 주문 O1이 있고', () => {
        order = makeOrder();
        // 도착 단계 시작 1초 전: 배송 중 단계다.
        setClockAfterOrder(DELIVERY_STAGE_AFTER_MS.arrived - SECOND_MS);
      });

      And('C1이 주문 내역 화면을 연 채로 있고', () => {
        renderInRouter(<MyPage orders={[order]} />);
        expect(within(orderCard()).getByTestId('delivery-progress')).toBeInTheDocument();
      });

      When('O1이 도착 단계에 들어서면', () => {
        act(() => {
          vi.advanceTimersByTime(SECOND_MS);
        });
      });

      Then('O1 카드에 도착 장면이 보이고', () => {
        expect(within(orderCard()).getByTestId('delivery-scene')).toHaveAttribute(
          'data-stage',
          'arrived',
        );
      });

      And('2초가 지나면 O1 카드의 배송 진행 영역이 사라진다', () => {
        act(() => {
          vi.advanceTimersByTime(ARRIVED_SCENE_HOLD_MS - 1);
        });
        expect(within(orderCard()).getByTestId('delivery-scene')).toBeInTheDocument();
        act(() => {
          vi.advanceTimersByTime(1);
        });
        expect(within(orderCard()).queryByTestId('delivery-progress')).not.toBeInTheDocument();
      });
    },
  );

  Scenario(
    '이미 도착한 주문은 들어오자마자 배송 진행 영역 없이 보인다',
    ({ Given, When, Then, And }) => {
      let order: VirtualOrder;

      Given('소비자 C1이 도착 단계가 지난 가상 주문 O1이 있고', () => {
        order = makeOrder();
        setClockAfterOrder(DELIVERY_STAGE_AFTER_MS.arrived + 60 * SECOND_MS);
      });

      When('C1이 주문 내역 화면을 열면', () => {
        renderInRouter(<MyPage orders={[order]} />);
      });

      Then('O1 카드에 도착 장면이 보이지 않고', () => {
        expect(within(orderCard()).queryByTestId('delivery-scene')).not.toBeInTheDocument();
        expect(within(orderCard()).queryByTestId('delivery-progress')).not.toBeInTheDocument();
      });

      And('O1 카드에 주문번호와 결제 금액이 보인다', () => {
        expect(orderCard()).toHaveTextContent(`주문번호 ${order.orderNo}`);
        expect(within(orderCard()).getByText('8,600원')).toBeInTheDocument();
      });
    },
  );
});
