import { act, render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { MOCK_VIRTUAL_ORDERS } from './myOrderMocks';
import { OrderCard } from './OrderCard';
import { DELIVERY_STAGE_AFTER_MS } from './deliveryStatus';
import { ARRIVED_SCENE_HOLD_MS } from './useIsDeliveryProgressHidden';

const ORDER = MOCK_VIRTUAL_ORDERS[0];
const CREATED_MS = Date.parse(ORDER.createdAt);

function renderCard(stage: 'ordered' | 'shipping' | 'arrived') {
  return render(
    <MemoryRouter>
      <OrderCard
        order={ORDER}
        stage={stage}
        fixedNow={CREATED_MS + (stage === 'shipping' ? DELIVERY_STAGE_AFTER_MS.shipping : 0)}
      />
    </MemoryRouter>,
  );
}

/** 문서 순서에서 a가 b보다 앞인지. */
function isBefore(a: Element, b: Element) {
  return Boolean(a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING);
}

describe('OrderCard 데스크톱 카드 안 2단 배치(ROC-293 사용자 결정, Figma 프레임 없음)', () => {
  it('배송 진행이 있는 카드는 xl(1280px) 이상에서 왼쪽 장면 480px, 오른쪽 나머지 폭의 격자다', () => {
    renderCard('ordered');

    const card = screen.getByRole('article');
    // 480px = 30rem. 오른쪽 단은 minmax(0,1fr)이라 긴 품목 줄이 넘치지 않는다.
    expect(card).toHaveClass('xl:grid', 'xl:grid-cols-[30rem_minmax(0,1fr)]');
    // 머리 줄은 두 단을 가로지른다(카드 폭 전체).
    expect(card.querySelector('h3')?.parentElement).toHaveClass('xl:col-span-full');
  });

  it('장면은 왼쪽 단, 제목·설명·진행 막대·품목 줄·결제 금액 줄은 오른쪽 단에 위에서부터 쌓는다', () => {
    renderCard('ordered');

    const card = screen.getByRole('article');
    const sceneSlot = screen.getByTestId('delivery-scene').parentElement;
    expect(sceneSlot).toHaveClass('xl:col-start-1', 'xl:self-start');
    const right = [
      screen.getByTestId('delivery-copy'),
      screen.getByRole('list', { name: '배송 진행' }),
      within(card)
        .getByText(/× 2 · 3,000원/)
        .closest('ul'),
      within(card).getByText('결제 금액 (가상) · 실제 지출 0원').parentElement,
    ];
    right.forEach((element) => expect(element).toHaveClass('xl:col-start-2'));
    // 오른쪽 단 행 번호가 위에서 아래로 늘어난다.
    const rows = right.map((element) =>
      [...(element?.classList ?? [])].find((name) => /^xl:row-start-\d$/.test(name)),
    );
    expect(rows).toEqual(['xl:row-start-2', 'xl:row-start-3', 'xl:row-start-4', 'xl:row-start-5']);
  });

  it('문서 순서는 모바일 읽기 순서(장면 → 제목·설명 → 막대 → 품목 → 금액)와 같다', () => {
    renderCard('shipping');

    const card = screen.getByRole('article');
    const order = [
      screen.getByTestId('delivery-scene'),
      screen.getByTestId('delivery-copy'),
      screen.getByRole('list', { name: '배송 진행' }),
      within(card).getByText(/× 2 · 3,000원/),
      within(card).getByText('결제 금액 (가상) · 실제 지출 0원'),
    ];
    order.slice(1).forEach((element, index) => expect(isBefore(order[index], element)).toBe(true));
  });

  it('접근성 구조는 그대로다(장면 aria-hidden, 진행 막대 aria-current="step")', () => {
    renderCard('shipping');

    expect(screen.getByTestId('delivery-scene')).toHaveAttribute('aria-hidden', 'true');
    expect(
      within(screen.getByRole('list', { name: '배송 진행' })).getAllByRole('listitem')[3],
    ).toHaveAttribute('aria-current', 'step');
  });

  it('배송 진행을 숨기는 카드(처음부터 도착)는 격자를 쓰지 않고 한 단으로 주문 내역만 보인다', () => {
    renderCard('arrived');

    const card = screen.getByRole('article');
    expect(card.className).not.toMatch(/xl:grid/);
    expect(screen.queryByTestId('delivery-progress')).not.toBeInTheDocument();
    expect(within(card).getByRole('list', { name: '주문 상품' }).className).not.toMatch(/xl:col-/);
  });

  it('xl 미만은 위아래로 쌓고 진행 블록 최대 폭 560(max-w-140) 가운데 정렬을 유지한다', () => {
    renderCard('ordered');

    const block = screen.getByTestId('delivery-progress');
    expect(block).toHaveClass('mx-auto', 'w-full', 'max-w-140');
    // xl부터는 블록 상자 없이 자식(장면·문구·막대)이 카드 격자에 바로 놓인다.
    expect(block).toHaveClass('xl:contents');
    expect(screen.getByRole('article')).toHaveClass('flex', 'flex-col');
  });

  it('긴 품목 줄은 오른쪽 단 안에서 줄바꿈한다(넘치지 않게 min-w-0, break-words)', () => {
    render(
      <MemoryRouter>
        <OrderCard
          order={{
            ...ORDER,
            items: [{ ...ORDER.items[0], productName: 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.repeat(6) }],
          }}
          stage="ordered"
          fixedNow={CREATED_MS}
        />
      </MemoryRouter>,
    );

    const list = screen.getByRole('article').querySelector('ul');
    expect(list).toHaveClass('min-w-0', 'break-words');
  });
});

describe('OrderCard 배송 완료 모습(ROC-296, 공통 ADR-071, Figma Order Card · 배송 완료 753:274)', () => {
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it('"배송 완료"(status/ok 초록)와 도착 날짜(주문 날짜)를 머리 줄 아래에 보인다', () => {
    renderCard('arrived');

    const label = screen.getByText('배송 완료');
    expect(label).toHaveClass('text-panel', 'text-ok');
    const date = screen.getByText(/10\.28 도착/);
    expect(date.tagName).toBe('TIME');
    // 2026-10-28 05:22:00Z = 한국 10.28. 도착 날짜는 주문 날짜 그대로다.
    expect(date).toHaveAttribute('dateTime', '2026-10-28');
    // 연도는 모바일(xl 미만)에서 뺀다. 머리 줄 날짜와 같은 규칙이다(시안 "2026.10.28 도착" / "10.28 도착").
    expect(within(date).getByText('2026.')).toHaveClass('max-xl:hidden');
    expect(date).toHaveTextContent('2026.10.28 도착');
  });

  it('주문 시각을 읽을 수 없으면 도착 날짜만 빼고 "배송 완료"는 보인다', () => {
    render(
      <MemoryRouter>
        <OrderCard order={{ ...ORDER, createdAt: 'not-a-date' }} stage="arrived" />
      </MemoryRouter>,
    );

    expect(screen.getByText('배송 완료')).toBeInTheDocument();
    expect(screen.queryByText(/도착$/)).not.toBeInTheDocument();
  });

  it('상품마다 한 줄이고 글자 품목 줄("상품명 × 수량 · 금액")은 이 목록으로 합쳐진다', () => {
    renderCard('arrived');

    const list = screen.getByRole('list', { name: '주문 상품' });
    expect(within(list).getAllByRole('listitem')).toHaveLength(ORDER.items.length);
    expect(screen.queryByText(/× 2 · 3,000원/)).not.toBeInTheDocument();
    expect(within(list).getAllByRole('link')).toHaveLength(ORDER.items.length);
  });

  it('순서는 머리 줄 → 배송 완료 → 상품 목록 → 결제 금액 줄(목록 아래 그대로)이다', () => {
    renderCard('arrived');

    const order = [
      screen.getByRole('heading', { level: 3 }),
      screen.getByText('배송 완료'),
      screen.getByRole('list', { name: '주문 상품' }),
      screen.getByText('결제 금액 (가상) · 실제 지출 0원'),
    ];
    order.slice(1).forEach((element, index) => expect(isBefore(order[index], element)).toBe(true));
    expect(screen.getByText('8,600원')).toBeInTheDocument();
  });

  it('배송 진행 중인 카드는 상품 줄이 아니라 기존 글자 품목 줄이다(시안 Order Card 세트)', () => {
    renderCard('shipping');

    expect(screen.queryByText('배송 완료')).not.toBeInTheDocument();
    expect(screen.queryByRole('list', { name: '주문 상품' })).not.toBeInTheDocument();
    expect(screen.getByText(/× 2 · 3,000원/)).toBeInTheDocument();
    expect(screen.queryByRole('link')).not.toBeInTheDocument();
  });

  it('처음 그릴 때 이미 도착한 카드는 나타나는 애니메이션 없이 곧바로 보인다', () => {
    renderCard('arrived');

    expect(screen.getByTestId('delivered-block').className).not.toMatch(/animate/);
  });

  function renderThenArrive(isReducedMotion: boolean) {
    vi.useFakeTimers();
    vi.stubGlobal(
      'matchMedia',
      vi.fn().mockImplementation((query: string) => ({
        matches: isReducedMotion && query.includes('prefers-reduced-motion'),
        media: query,
        addEventListener: vi.fn(),
        removeEventListener: vi.fn(),
      })),
    );
    const view = render(
      <MemoryRouter>
        <OrderCard order={ORDER} stage="shipping" fixedNow={CREATED_MS} />
      </MemoryRouter>,
    );
    view.rerender(
      <MemoryRouter>
        <OrderCard order={ORDER} stage="arrived" fixedNow={CREATED_MS} />
      </MemoryRouter>,
    );
    // 도착 장면을 보는 동안에는 아직 배송 진행이 있다.
    expect(screen.getByTestId('delivery-progress')).toBeInTheDocument();
    act(() => {
      vi.advanceTimersByTime(ARRIVED_SCENE_HOLD_MS);
    });
  }

  it('화면을 연 채 도착하면 2초 뒤 배송 완료 모습이 부드럽게 나타난다(motion-safe:animate-delivered-in)', () => {
    renderThenArrive(false);

    expect(screen.queryByTestId('delivery-progress')).not.toBeInTheDocument();
    expect(screen.getByTestId('delivered-block')).toHaveClass('motion-safe:animate-delivered-in');
  });

  it('동작 줄이기 설정이면 애니메이션 없이 바로 바뀐다', () => {
    renderThenArrive(true);

    expect(screen.queryByTestId('delivery-progress')).not.toBeInTheDocument();
    expect(screen.getByText('배송 완료')).toBeInTheDocument();
    expect(screen.getByTestId('delivered-block').className).not.toMatch(/animate/);
  });
});

// TC 시나리오 없음: ROC-332 — singleColumn 주문 카드는 데스크톱 너비에서도 한 단 모바일 모양(연도·"(가상)" 없음)이다.
describe('OrderCard singleColumn(ROC-332, 랜딩 이용 방법 03 장식 카드)', () => {
  it('ROC-332: singleColumn이면 xl에서도 2단 격자와 데스크톱 전용 표기 없이 한 단 모바일 모양이다', () => {
    render(
      <MemoryRouter>
        <OrderCard
          order={ORDER}
          stage="shipping"
          fixedNow={CREATED_MS + DELIVERY_STAGE_AFTER_MS.shipping}
          singleColumn
        />
      </MemoryRouter>,
    );

    const card = screen.getByRole('article');
    expect(card.className).not.toMatch(/xl:/);
    expect(screen.getByTestId('delivery-scene').parentElement?.className ?? '').not.toMatch(/xl:/);
    expect(screen.getByTestId('delivery-copy').className).not.toMatch(/xl:/);
    expect(screen.getByRole('list', { name: '배송 진행' }).className).not.toMatch(/xl:/);
    // 연도·"(가상)"은 모바일 표기처럼 어느 너비에서도 보이지 않는다(hidden).
    const time = card.querySelector('time');
    expect(time?.querySelector('span')).toHaveClass('hidden');
    expect(time?.querySelector('span')?.className).not.toMatch(/max-xl/);
  });
});
