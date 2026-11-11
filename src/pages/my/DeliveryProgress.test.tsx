import { act, render, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { DELIVERY_STAGE_AFTER_MS, DELIVERY_STAGES, type DeliveryStage } from './deliveryStatus';
import { DeliveryProgress } from './DeliveryProgress';

const CREATED_AT = '2026-10-28T05:22:00.000Z';
const CREATED_MS = Date.parse(CREATED_AT);
const SECOND = 1000;

const { shipping: SHIPPING_MS, arrived: ARRIVED_MS } = DELIVERY_STAGE_AFTER_MS;
/** 배송 중 단계 길이(3.5초). 지도 트럭이 이 동안 경로의 10%에서 95%까지 간다. */
const SHIPPING_SPAN_MS = ARRIVED_MS - SHIPPING_MS;

/** 단계마다 그 단계 안의 고정 시각(주문 후 경과). 배송 중은 시작 1.5초 뒤라 남은 시간이 2초다. */
const FIXED_NOW: Record<DeliveryStage, number> = {
  ordered: CREATED_MS + 1 * SECOND,
  packing: CREATED_MS + 5 * SECOND,
  departed: CREATED_MS + 8 * SECOND,
  shipping: CREATED_MS + SHIPPING_MS + 1.5 * SECOND,
  arrived: CREATED_MS + ARRIVED_MS + SECOND,
};

function renderStage(stage: DeliveryStage) {
  return render(
    <DeliveryProgress stage={stage} createdAt={CREATED_AT} fixedNow={FIXED_NOW[stage]} />,
  );
}

function scene() {
  return screen.getByTestId('delivery-scene');
}

function steps() {
  return within(screen.getByRole('list', { name: '배송 진행' })).getAllByRole('listitem');
}

/** prefers-reduced-motion 결과를 흉내 낸다. jsdom에는 matchMedia가 없다. */
function stubReducedMotion(matches: boolean) {
  vi.stubGlobal(
    'matchMedia',
    vi.fn((query: string) => ({
      matches: query.includes('prefers-reduced-motion') && matches,
      media: query,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
    })),
  );
}

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe('DeliveryProgress 장면·문구·진행 막대(ROC-293, Figma 조합안 681:427)', () => {
  it.each(DELIVERY_STAGES.map((info, index) => [info.stage, info, index] as const))(
    '%s 단계는 그 단계 장면 아래에 제목·설명을 두고 진행 막대를 그 칸까지 채운다',
    (_stage, { stage, label, message }, index) => {
      renderStage(stage);

      expect(scene()).toHaveAttribute('data-stage', stage);
      const copy = screen.getByTestId('delivery-copy');
      expect(within(copy).getByText(label)).toBeInTheDocument();
      expect(within(copy).getByText(message)).toBeInTheDocument();
      // 문구는 장면 아래에 있다(장면 안이 아니다).
      expect(scene().compareDocumentPosition(copy)).toBe(Node.DOCUMENT_POSITION_FOLLOWING);
      expect(scene()).not.toHaveTextContent(message);

      expect(steps().map((step) => step.textContent)).toEqual(DELIVERY_STAGES.map((s) => s.label));
      steps().forEach((step, stepIndex) => {
        expect(step.querySelector('[data-bar]')).toHaveClass(
          stepIndex <= index ? 'bg-point' : 'bg-line',
        );
      });
    },
  );

  it('지금 단계는 aria-current="step"이고 이름만 Bold다', () => {
    renderStage('departed');

    expect(steps().filter((step) => step.getAttribute('aria-current') === 'step')).toHaveLength(1);
    expect(steps()[2]).toHaveAttribute('aria-current', 'step');
    steps().forEach((step, index) => {
      const name = step.querySelector('[data-step-name]');
      if (index === 2) expect(name).toHaveClass('font-bold');
      else expect(name).not.toHaveClass('font-bold');
      if (index > 2) expect(name).toHaveClass('text-cap');
      else expect(name).toHaveClass('text-fg');
    });
  });

  it('단계 이름은 단어 단위로 줄바꿈한다(좁은 폭에서 "배송 출발"이 단어 중간에서 끊기지 않게)', () => {
    renderStage('ordered');

    steps().forEach((step) =>
      expect(step.querySelector('[data-step-name]')).toHaveClass('break-keep'),
    );
  });

  it.each(DELIVERY_STAGES.map(({ stage }) => [stage]))(
    '%s 장면은 꾸밈이라 화면 읽기 프로그램에서 숨기고 live region을 쓰지 않는다',
    (stage) => {
      const { container } = renderStage(stage);

      expect(scene()).toHaveAttribute('aria-hidden', 'true');
      expect(container.querySelector('[aria-live], [role="status"], [role="alert"]')).toBeNull();
    },
  );

  it('장면은 360×200 비율을 지키며 블록 폭만큼 커진다(장면 자체에는 폭 제한이 없고 컨테이너 단위 기준)', () => {
    renderStage('ordered');

    expect(scene()).toHaveClass('@container', 'aspect-360/200', 'w-full');
    expect(scene().className).not.toMatch(/max-w-/);
  });

  it('ROC-293 사용자 피드백: 배송 진행 블록(장면·문구·진행 막대)은 최대 560px이고 카드 안에서 가운데에 둔다', () => {
    renderStage('ordered');

    const block = screen.getByTestId('delivery-progress');
    // 560px = max-w-140(35rem). 안쪽 폭이 더 좁으면 w-full로 폭 전체를 쓴다(모바일은 그대로).
    expect(block).toHaveClass('mx-auto', 'w-full', 'max-w-140');
    // 장면·문구·진행 막대가 모두 이 블록 안에 있어 같은 폭을 쓴다.
    expect(block).toContainElement(scene());
    expect(block).toContainElement(screen.getByTestId('delivery-copy'));
    expect(block).toContainElement(screen.getByRole('list', { name: '배송 진행' }));
  });
});

describe('DeliveryProgress 단계별 장면 내용(ROC-293)', () => {
  it('주문 완료·배송 출발은 큰 제목이 글자마다 따로 움직이고 번호 표기가 없다', () => {
    const { rerender } = renderStage('ordered');
    const orderedTitle = scene().querySelector('[data-scene-title]');
    expect(orderedTitle?.textContent).toBe('주문 완료');
    expect(orderedTitle?.querySelectorAll('span')).toHaveLength('주문 완료'.length);
    expect(scene()).not.toHaveTextContent(/0\d\s*\/\s*05/);

    rerender(
      <DeliveryProgress stage="departed" createdAt={CREATED_AT} fixedNow={FIXED_NOW.departed} />,
    );
    const departedTitle = scene().querySelector(
      '[data-scene-layer][data-stage="departed"] [data-scene-title]',
    );
    expect(departedTitle?.textContent).toBe('배송 출발');
    expect(scene()).not.toHaveTextContent(/0\d\s*\/\s*05/);
  });

  it('배송 출발 트럭은 두 번만 지나가고(반복 2회) 속도선은 그 뒤 사라진다', () => {
    renderStage('departed');

    const truck = scene().querySelector('[data-truck-pass]');
    expect(truck).toHaveClass('animate-scene-pass');
    expect(scene().querySelector('[data-speed-lines]')).toHaveClass('animate-scene-lines-out');
    // 반복 횟수(2회)와 끝 모습 유지(both)는 테마 토큰(--animate-scene-pass)에 있다. jsdom은 CSS 애니메이션을 계산하지 않아
    // 실제 반복 횟수는 브라우저에서 확인한다(getAnimations()의 iterations). 바퀴도 두 번 지나가는 동안(3초)만 돈다.
    expect(truck?.querySelector('[data-wheel]')).toHaveClass('animate-scene-wheel-pass');
  });

  it('배송 중 지도에는 "가상 지도" 칩과, 집 핀을 가리지 않게 오른쪽 아래에 남은 시간 칩이 있다', () => {
    renderStage('shipping');

    expect(within(scene()).getByText('가상 지도')).toHaveClass('top-1/20', 'left-1/36');
    const eta = within(scene()).getByText('약 2초 뒤 도착');
    expect(eta).toHaveClass('right-1/36', 'bottom-1/20');
    // 집 핀은 지도 오른쪽 위(304,50)에 있다.
    expect(scene().querySelector('[data-map-home]')).toHaveAttribute(
      'transform',
      'translate(304 50)',
    );
  });

  it('배송 중 트럭 마커와 지나온 길은 주문 후 경과 시간 위치에 그린다', () => {
    renderStage('shipping');

    // 배송 중 단계(3.5초)의 1.5초 지점 → 경로의 0.1 + 0.85 × 1.5/3.5.
    const progress = 0.1 + (0.85 * 1500) / SHIPPING_SPAN_MS;
    const traveled = scene().querySelector('[data-map-traveled]');
    expect(Number(traveled?.getAttribute('stroke-dashoffset'))).toBeCloseTo(1 - progress, 5);
    expect(scene().querySelector('[data-map-marker]')?.getAttribute('transform')).toMatch(
      /^translate\(\d+(\.\d+)? \d+(\.\d+)?\)$/,
    );
  });

  it('도착 장면에는 0원 태그가 없다', () => {
    renderStage('arrived');

    expect(scene()).toHaveAttribute('data-stage', 'arrived');
    expect(scene()).not.toHaveTextContent(/0원/);
  });

  it('트럭은 모든 단계에서 같은 그림이고, 바퀴는 타이어와 가운데 허브 원뿐이다(스포크 없음)', () => {
    const shapes = (['departed', 'shipping', 'arrived'] as const).map((stage) => {
      const { unmount } = renderStage(stage);
      const truck = scene().querySelector('[data-truck]');
      expect(truck).not.toBeNull();
      truck?.querySelectorAll('[data-wheel]').forEach((wheel) => {
        expect(wheel.children).toHaveLength(2);
        expect([...wheel.children].every((part) => part.tagName === 'circle')).toBe(true);
      });
      // 바퀴 회전 클래스만 단계마다 다르다.
      const shape = truck?.cloneNode(true) as Element;
      shape.querySelectorAll('[data-wheel]').forEach((wheel) => wheel.removeAttribute('class'));
      unmount();
      return shape.innerHTML;
    });

    expect(new Set(shapes).size).toBe(1);
  });
});

describe('DeliveryProgress 단계 전환과 동작 줄이기(ROC-293)', () => {
  it('단계가 바뀌면 새 장면이 이전 장면 위에 나타나고, 0.72초 뒤 이전 장면을 치운다', () => {
    vi.useFakeTimers();
    const { rerender } = renderStage('packing');

    rerender(
      <DeliveryProgress stage="departed" createdAt={CREATED_AT} fixedNow={FIXED_NOW.departed} />,
    );
    const layers = scene().querySelectorAll('[data-scene-layer]');
    expect([...layers].map((layer) => layer.getAttribute('data-stage'))).toEqual([
      'packing',
      'departed',
    ]);
    // 모션 그래픽은 원형으로 닦이며, 그림 장면은 페이드로 들어온다.
    expect(layers[1]).toHaveClass('animate-scene-wipe');

    act(() => {
      vi.advanceTimersByTime(720);
    });
    expect(
      [...scene().querySelectorAll('[data-scene-layer]')].map((layer) =>
        layer.getAttribute('data-stage'),
      ),
    ).toEqual(['departed']);

    rerender(
      <DeliveryProgress stage="shipping" createdAt={CREATED_AT} fixedNow={FIXED_NOW.shipping} />,
    );
    expect(scene().querySelector('[data-stage="shipping"][data-scene-layer]')).toHaveClass(
      'animate-scene-fade',
    );
  });

  it('동작 줄이기 설정이면 장면 안 모든 애니메이션을 끄고 전환 때 이전 장면을 남기지 않는다', () => {
    stubReducedMotion(true);
    vi.useFakeTimers();
    const { rerender } = renderStage('packing');

    expect(scene()).toHaveClass('motion-reduce:[&_*]:animate-none');
    rerender(
      <DeliveryProgress stage="departed" createdAt={CREATED_AT} fixedNow={FIXED_NOW.departed} />,
    );
    expect(scene().querySelectorAll('[data-scene-layer]')).toHaveLength(1);
    expect(vi.getTimerCount()).toBe(0);
  });

  it('지도는 시각이 고정이 아니면 장면 안에서만 매 프레임 트럭을 옮기고, 동작 줄이기면 1초마다 옮긴다', () => {
    vi.useFakeTimers();
    vi.setSystemTime(CREATED_MS + SHIPPING_MS);
    const { unmount } = render(<DeliveryProgress stage="shipping" createdAt={CREATED_AT} />);
    const traveled = () =>
      Number(scene().querySelector('[data-map-traveled]')?.getAttribute('stroke-dashoffset'));
    expect(traveled()).toBeCloseTo(0.9, 5);
    // 배송 중이 시작될 때 3.5초 남아 "약 4초"다.
    expect(within(scene()).getByText('약 4초 뒤 도착')).toBeInTheDocument();

    // 2초 뒤: 배송 중 단계의 2/3.5 지점, 1.5초 남아 "약 2초". 프레임(16ms) 단위라 소수 둘째 자리까지 본다.
    act(() => {
      vi.advanceTimersByTime(2 * SECOND);
    });
    expect(traveled()).toBeCloseTo(1 - (0.1 + (0.85 * 2000) / SHIPPING_SPAN_MS), 2);
    expect(within(scene()).getByText('약 2초 뒤 도착')).toBeInTheDocument();
    unmount();
    expect(vi.getTimerCount()).toBe(0);

    stubReducedMotion(true);
    vi.setSystemTime(CREATED_MS + SHIPPING_MS);
    render(<DeliveryProgress stage="shipping" createdAt={CREATED_AT} />);
    const rafSpy = vi.spyOn(window, 'requestAnimationFrame');
    act(() => {
      vi.advanceTimersByTime(SECOND);
    });
    expect(rafSpy).not.toHaveBeenCalled();
    // 1초 뒤 2.5초 남아 "약 3초".
    expect(within(scene()).getByText('약 3초 뒤 도착')).toBeInTheDocument();
  });

  it('시각을 고정하면(미리보기·테스트) 지도 타이머를 돌리지 않는다', () => {
    vi.useFakeTimers();
    renderStage('shipping');

    expect(vi.getTimerCount()).toBe(0);
  });
});
