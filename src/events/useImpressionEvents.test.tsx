import { renderHook } from '@testing-library/react';
import { StrictMode } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { getTrackingConsumerId, trackEvents } from './trackEvent';
import { useImpressionEvents } from './useImpressionEvents';

vi.mock('./trackEvent', () => ({
  getTrackingConsumerId: vi.fn(),
  trackEvents: vi.fn(),
}));

const getConsumerId = vi.mocked(getTrackingConsumerId);
const track = vi.mocked(trackEvents);

type Product = { id: string; price: number };

const P1: Product = { id: 'p-1', price: 1000 };
const P2: Product = { id: 'p-2', price: 2000 };
const P3: Product = { id: 'p-3', price: 3000 };

interface HookProps {
  screen?: string;
  condition?: Record<string, string | number | null>;
  products: readonly Product[];
}

function renderImpressions(initial: HookProps, options: { isStrictMode?: boolean } = {}) {
  return renderHook(
    ({ screen = 'shop', condition = { categoryId: null, keyword: '' }, products }: HookProps) =>
      useImpressionEvents({ screen, condition, products }),
    {
      initialProps: initial,
      ...(options.isStrictMode && { wrapper: StrictMode }),
    },
  );
}

/** trackEvents가 받은 (종류, [{productId, presentedPrice}]) 호출을 상품 id 목록으로 줄인다. */
function trackedIds(): string[][] {
  return track.mock.calls.map(([, items]) => items.map((item) => item.productId));
}

beforeEach(() => {
  window.sessionStorage.clear();
  getConsumerId.mockReturnValue('consumer-a');
});

afterEach(() => {
  window.sessionStorage.clear();
  vi.clearAllMocks();
});

describe('useImpressionEvents (ROC-76)', () => {
  it('ROC-76: 그려진 상품을 impression으로 한 번에 넣는다. 가격은 카드에 보여 준 price다', () => {
    renderImpressions({ products: [P1, P2] });

    expect(track).toHaveBeenCalledTimes(1);
    expect(track).toHaveBeenCalledWith('impression', [
      { productId: 'p-1', presentedPrice: 1000 },
      { productId: 'p-2', presentedPrice: 2000 },
    ]);
  });

  it('ROC-76: 로딩·오류·빈 결과처럼 그려진 상품이 없으면 보내지 않는다', () => {
    renderImpressions({ products: [] });

    expect(track).not.toHaveBeenCalled();
  });

  it('ROC-76: 같은 상품 목록으로 다시 그려도(참조만 바뀜) 다시 보내지 않는다', () => {
    const { rerender } = renderImpressions({ products: [P1, P2] });

    rerender({ products: [{ ...P1 }, { ...P2 }] });
    rerender({ products: [P1, P2] });

    expect(trackedIds()).toEqual([['p-1', 'p-2']]);
  });

  it('ROC-76: StrictMode의 effect 이중 실행에도 한 번만 보낸다', () => {
    renderImpressions({ products: [P1, P2] }, { isStrictMode: true });

    expect(trackedIds()).toEqual([['p-1', 'p-2']]);
  });

  it('ROC-76: 더 보기로 상품이 붙으면 새로 붙은 상품만 보낸다', () => {
    const { rerender } = renderImpressions({ products: [P1, P2] });

    rerender({ products: [P1, P2, P3] });

    expect(trackedIds()).toEqual([['p-1', 'p-2'], ['p-3']]);
  });

  it('ROC-76: 목록 조건이 바뀌면 같은 상품도 다시 센다. 같은 조건으로 돌아와도 다시 세지 않는다', () => {
    const all = { categoryId: null, keyword: '' };
    const noodle = { categoryId: null, keyword: '라면' };
    const { rerender } = renderImpressions({ condition: all, products: [P1, P2] });

    rerender({ condition: noodle, products: [P1] });
    rerender({ condition: all, products: [P1, P2] });
    rerender({ condition: noodle, products: [P1] });

    expect(trackedIds()).toEqual([['p-1', 'p-2'], ['p-1']]);
  });

  it('ROC-76: 새 조건을 불러오는 동안(상품 0개)에는 보내지 않고, 불러온 뒤 보낸다', () => {
    const { rerender } = renderImpressions({
      condition: { categoryId: null, keyword: '' },
      products: [P1],
    });

    rerender({ condition: { categoryId: 3, keyword: '' }, products: [] });
    expect(track).toHaveBeenCalledTimes(1);
    rerender({ condition: { categoryId: 3, keyword: '' }, products: [P2] });

    expect(trackedIds()).toEqual([['p-1'], ['p-2']]);
  });

  it('ROC-76: 화면 이름이 다르면 같은 조건·상품도 따로 센다', () => {
    renderImpressions({ screen: 'shop', products: [P1] });
    renderImpressions({ screen: 'home', products: [P1] });

    expect(trackedIds()).toEqual([['p-1'], ['p-1']]);
  });

  it('ROC-76: 같은 화면의 같은 상품이 여러 목록에 있어도 1건이다(홈 섹션)', () => {
    renderImpressions({ products: [P1, P2, P1] });

    expect(trackedIds()).toEqual([['p-1', 'p-2']]);
  });

  it('ROC-76: 로그인한 소비자가 아니면 보내지 않고, 보낸 것으로 기록하지도 않는다', () => {
    getConsumerId.mockReturnValue(null);
    const { unmount } = renderImpressions({ products: [P1] });
    expect(track).not.toHaveBeenCalled();
    unmount();

    // 같은 탭에서 소비자가 로그인해 같은 화면을 열면 센다.
    getConsumerId.mockReturnValue('consumer-a');
    renderImpressions({ products: [P1] });

    expect(trackedIds()).toEqual([['p-1']]);
  });

  it('ROC-76: 새로고침(화면을 새로 그림)해도 같은 조건의 보낸 상품은 다시 보내지 않는다', () => {
    const first = renderImpressions({ products: [P1, P2] });
    first.unmount();

    renderImpressions({ products: [P1, P2, P3] });

    expect(trackedIds()).toEqual([['p-1', 'p-2'], ['p-3']]);
  });

  it('ROC-76: 계정이 다르면 같은 탭에서도 따로 센다', () => {
    renderImpressions({ products: [P1] }).unmount();
    getConsumerId.mockReturnValue('consumer-b');

    renderImpressions({ products: [P1] });

    expect(trackedIds()).toEqual([['p-1'], ['p-1']]);
  });
});
