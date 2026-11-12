import { act, fireEvent, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { VirtualOrder } from '../../api/virtualOrders';
import { MemoryRouter } from 'react-router';
import { renderInRouter } from '../../test/renderInRouter';
import { DELIVERY_STAGE_AFTER_MS } from './deliveryStatus';
import { MyPage } from './MyPage';
import { MOCK_VIRTUAL_ORDERS } from './myOrderMocks';
import { ARRIVED_SCENE_HOLD_MS } from './useIsDeliveryProgressHidden';

const PROFILE = {
  nickname: '장보는곰',
  ageGroup: '20대',
  gender: '여',
  loginMethod: '카카오 로그인',
};

/** 목 데이터 첫 주문(2026-10-28 14:22 KST) 기준으로 나중 시각을 만든다. */
const FIRST_CREATED_MS = Date.parse(MOCK_VIRTUAL_ORDERS[0].createdAt);
const NOW_DELIVERED = FIRST_CREATED_MS + DELIVERY_STAGE_AFTER_MS.arrived + 1;

function orderCards() {
  return screen.getAllByRole('article');
}

describe('MyPage(SCR-011, ROC-39) 내 정보', () => {
  it('마이페이지 제목과 내 정보(닉네임·연령대·성별·로그인 방식)를 보여 준다', () => {
    renderInRouter(<MyPage profile={PROFILE} orders={[]} />);

    expect(screen.getByRole('heading', { level: 1, name: '마이페이지' })).toBeInTheDocument();
    const profile = screen.getByRole('region', { name: '내 정보' });
    expect(within(profile).getByText('장보는곰 님')).toBeInTheDocument();
    expect(within(profile).getByText('20대 · 여 · 카카오 로그인')).toBeInTheDocument();
  });

  it('값이 없는 항목은 빼고 이어 쓴다', () => {
    renderInRouter(<MyPage profile={{ ageGroup: '30대', gender: '남' }} orders={[]} />);

    const profile = screen.getByRole('region', { name: '내 정보' });
    expect(within(profile).getByText('30대 · 남')).toBeInTheDocument();
    expect(within(profile).queryByText(/님$/)).not.toBeInTheDocument();
  });

  it('로그아웃 버튼은 콜백을 부르고, 정보 수정 링크는 두지 않는다(사용자 결정, ROC-202 닫음)', () => {
    const onLogout = vi.fn();
    renderInRouter(<MyPage profile={PROFILE} orders={[]} onLogout={onLogout} />);

    expect(screen.queryByText('정보 수정')).not.toBeInTheDocument();
    expect(screen.queryByRole('link', { name: /정보 수정/ })).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: '로그아웃' }));
    expect(onLogout).toHaveBeenCalledTimes(1);
  });
});

describe('MyPage(SCR-011, ROC-39) 주문 목록', () => {
  it('제목·설명·건수와 주문 카드를 받은 순서(최신순) 그대로 보여 준다', () => {
    renderInRouter(<MyPage profile={PROFILE} orders={MOCK_VIRTUAL_ORDERS} now={NOW_DELIVERED} />);

    expect(screen.getByRole('heading', { level: 2, name: /가상 주문 내역/ })).toBeInTheDocument();
    expect(
      screen.getByText('주문 당시 상품명·가격·수량이 그대로 남아요. 내 주문만 보여요.'),
    ).toBeInTheDocument();
    expect(screen.getByText('2건')).toBeInTheDocument();

    const cards = orderCards();
    expect(cards).toHaveLength(2);
    expect(cards[0]).toHaveTextContent('주문번호 20261028-000002');
    expect(cards[1]).toHaveTextContent('주문번호 20261028-000001');
  });

  it('카드에 주문 시각(한국 시각)·결제 수단(가상)·상품 줄(이름·개당 가격 × 수량·소계)·합계를 보여 준다', () => {
    renderInRouter(<MyPage profile={PROFILE} orders={MOCK_VIRTUAL_ORDERS} now={NOW_DELIVERED} />);

    const [first, second] = orderCards();
    expect(first).toHaveTextContent('2026.10.28 14:22 · 새벽카드 (가상)');
    // 도착한 주문은 배송 완료 모습이라 품목이 상품 줄(Order Item Row)로 보인다(ROC-296).
    const rows = within(first).getAllByRole('listitem');
    expect(rows).toHaveLength(3);
    expect(rows[0]).toHaveTextContent('콜라향 제로 탄산수1,500원 × 2개3,000원');
    expect(rows[1]).toHaveTextContent('버터꿀 감자칩1,700원 × 1개1,700원');
    expect(rows[2]).toHaveTextContent('떡갈비 냉동 김밥3,900원 × 1개3,900원');
    expect(within(first).getByText('결제 금액 (가상) · 실제 지출 0원')).toBeInTheDocument();
    expect(within(first).getByText('8,600원')).toBeInTheDocument();
    expect(second).toHaveTextContent('2026.10.28 13:01 · 간편결제 (가상)');
    expect(within(second).getAllByRole('listitem')[1]).toHaveTextContent(
      '버터꿀 감자칩1,700원 × 2개3,400원',
    );
    expect(within(second).getByText('8,300원')).toBeInTheDocument();
  });

  it('payLabel이 없으면 결제 수단 부분을 빼고 빈 (가상)이 남지 않는다', () => {
    const order: VirtualOrder = { ...MOCK_VIRTUAL_ORDERS[0], payLabel: null };
    renderInRouter(<MyPage profile={PROFILE} orders={[order]} now={NOW_DELIVERED} />);

    const [card] = orderCards();
    expect(card).toHaveTextContent('2026.10.28 14:22');
    expect(card).not.toHaveTextContent('2026.10.28 14:22 ·');
    expect(card).not.toHaveTextContent('14:22 (가상)');
    // 결제 금액 줄의 (가상)은 그대로다.
    expect(within(card).getByText('결제 금액 (가상) · 실제 지출 0원')).toBeInTheDocument();
  });

  it('UTC 주문 시각을 Asia/Seoul로 바꿔 날짜가 하루 넘어가는 경우도 보여 준다', () => {
    const order: VirtualOrder = { ...MOCK_VIRTUAL_ORDERS[0], createdAt: '2026-10-28T16:30:00Z' };
    renderInRouter(<MyPage profile={PROFILE} orders={[order]} now={NOW_DELIVERED} />);

    expect(orderCards()[0]).toHaveTextContent('2026.10.29 01:30');
  });

  it('주문 상세 화면으로 가는 링크는 만들지 않고(상품 줄 링크는 상품 상세로 간다), 더 보기 버튼은 다음 페이지가 있을 때만 둔다', () => {
    renderInRouter(<MyPage profile={PROFILE} orders={MOCK_VIRTUAL_ORDERS} now={NOW_DELIVERED} />);

    expect(screen.queryByRole('link', { name: /주문번호/ })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /더 보기/ })).not.toBeInTheDocument();
  });
});

describe('MyPage(SCR-011, ROC-39·ROC-293) 가상 배송 진행(공통 ADR-051, Figma 조합안 681:427)', () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  /** 카드 배송 진행의 제목(지금 단계). 장면 아래 문구의 첫 줄이다. */
  function stageTitle(card: HTMLElement) {
    return within(within(card).getByTestId('delivery-copy')).getAllByText(/.+/)[0].textContent;
  }

  it.each([
    ['주문 직후', 0, '주문 완료'],
    ['6초 이상', DELIVERY_STAGE_AFTER_MS.packing, '상품 담는 중'],
    ['14초 이상', DELIVERY_STAGE_AFTER_MS.departed, '배송 출발'],
    ['24초 이상', DELIVERY_STAGE_AFTER_MS.shipping, '배송 중'],
  ])(
    '주문 후 %s이면 카드가 %s 단계 장면이고 진행 막대의 지금 단계에 aria-current가 붙는다',
    (_name, elapsed, label) => {
      renderInRouter(
        <MyPage
          profile={PROFILE}
          orders={[MOCK_VIRTUAL_ORDERS[0]]}
          now={FIRST_CREATED_MS + elapsed}
        />,
      );

      const [card] = orderCards();
      expect(stageTitle(card)).toBe(label);
      expect(within(card).getByTestId('delivery-scene')).toBeInTheDocument();
      const progress = within(card).getByRole('list', { name: '배송 진행' });
      const current = progress.querySelector('[aria-current="step"]');
      expect(current).toHaveTextContent(label);
      // 상태 배지·체험용 안내 문구는 두지 않는다(ADR-051 결정 1·5).
      expect(screen.queryByText('가상 주문 완료')).not.toBeInTheDocument();
      expect(screen.queryByText(/체험용|가상 배송/)).not.toBeInTheDocument();
    },
  );

  it('ROC-293: 처음 그릴 때 이미 도착한 주문 카드는 배송 진행 없이 주문 내역만 보인다', () => {
    const now = FIRST_CREATED_MS + DELIVERY_STAGE_AFTER_MS.packing + 2000;
    renderInRouter(<MyPage profile={PROFILE} orders={MOCK_VIRTUAL_ORDERS} now={now} />);

    const [first, second] = orderCards();
    expect(stageTitle(first)).toBe('상품 담는 중');
    // 둘째 주문(1시간 넘게 전)은 이미 도착했다.
    expect(within(second).queryByTestId('delivery-scene')).not.toBeInTheDocument();
    expect(within(second).queryByTestId('delivery-copy')).not.toBeInTheDocument();
    expect(within(second).queryByRole('list', { name: '배송 진행' })).not.toBeInTheDocument();
    expect(
      within(second).queryByText('문 앞에 도착했어요. 실제로 나간 돈은 0원이에요.'),
    ).not.toBeInTheDocument();
    // 곧바로 배송 완료 모습이다(ROC-296). 머리 줄·상품 줄·금액은 그대로 보인다(FR-049).
    expect(second).toHaveTextContent('주문번호 20261028-000001');
    expect(within(second).getByText('배송 완료')).toBeInTheDocument();
    expect(within(second).getAllByRole('listitem')[1]).toHaveTextContent(
      '버터꿀 감자칩1,700원 × 2개3,400원',
    );
    expect(within(second).getByText('8,300원')).toBeInTheDocument();
  });

  it('now를 넘기지 않으면 화면을 연 채로 전환 시각에 맞춰 단계가 바뀌고, 연 채로 도착하면 도착 장면을 2초 보인 뒤 배송 진행이 사라지고 타이머가 멈춘다', () => {
    vi.useFakeTimers();
    vi.setSystemTime(FIRST_CREATED_MS + 1500);
    const order: VirtualOrder = { ...MOCK_VIRTUAL_ORDERS[0] };
    renderInRouter(<MyPage profile={PROFILE} orders={[order]} />);
    expect(stageTitle(orderCards()[0])).toBe('주문 완료');

    // 전환(주문 후 3.5초)보다 1ms 이르면 그대로이고, 전환 시각에 바로 바뀐다(1초 주기였다면 최대 1초 늦는다).
    act(() => {
      vi.advanceTimersByTime(DELIVERY_STAGE_AFTER_MS.packing - 1500 - 1);
    });
    expect(stageTitle(orderCards()[0])).toBe('주문 완료');
    act(() => {
      vi.advanceTimersByTime(1);
    });
    expect(stageTitle(orderCards()[0])).toBe('상품 담는 중');

    // 전환마다 새 타이머가 걸리므로(React가 갱신을 반영한 뒤) 전환 시각까지 한 칸씩 진행한다.
    const { packing, departed, shipping, arrived } = DELIVERY_STAGE_AFTER_MS;
    [departed - packing, shipping - departed, arrived - shipping].forEach((step) => {
      act(() => {
        vi.advanceTimersByTime(step);
      });
    });
    const [card] = orderCards();
    expect(stageTitle(card)).toBe('도착');
    expect(within(card).getByTestId('delivery-scene')).toHaveAttribute('data-stage', 'arrived');
    expect(
      within(card).getByText('문 앞에 도착했어요. 실제로 나간 돈은 0원이에요.'),
    ).toBeInTheDocument();
    // 도착 장면은 ARRIVED_SCENE_HOLD_MS(2초) 동안 보인 뒤 배송 진행 영역이 사라진다(ROC-296, 공통 ADR-071 결정 1).
    act(() => {
      vi.advanceTimersByTime(ARRIVED_SCENE_HOLD_MS - 1);
    });
    expect(within(orderCards()[0]).getByTestId('delivery-progress')).toBeInTheDocument();
    act(() => {
      vi.advanceTimersByTime(1);
    });
    expect(within(orderCards()[0]).queryByTestId('delivery-progress')).not.toBeInTheDocument();
    expect(orderCards()[0]).toHaveTextContent('주문번호 20261028-000002');
    // 숨긴 뒤에는 남는 타이머가 없다.
    expect(vi.getTimerCount()).toBe(0);
  });

  it('ROC-293: 화면을 연 채 도착해 도착 장면을 본 주문도 마이페이지에 다시 들어오면(다시 마운트) 배송 진행이 숨겨진다', () => {
    vi.useFakeTimers();
    vi.setSystemTime(FIRST_CREATED_MS + DELIVERY_STAGE_AFTER_MS.arrived - 1000);
    const orders = [MOCK_VIRTUAL_ORDERS[0]];
    const first = renderInRouter(<MyPage profile={PROFILE} orders={orders} />);
    expect(stageTitle(orderCards()[0])).toBe('배송 중');

    act(() => {
      vi.advanceTimersByTime(1000);
    });
    expect(within(orderCards()[0]).getByTestId('delivery-scene')).toHaveAttribute(
      'data-stage',
      'arrived',
    );
    first.unmount();

    renderInRouter(<MyPage profile={PROFILE} orders={orders} />);

    const [card] = orderCards();
    expect(within(card).queryByTestId('delivery-scene')).not.toBeInTheDocument();
    expect(within(card).queryByTestId('delivery-progress')).not.toBeInTheDocument();
    expect(within(card).queryByRole('list', { name: '배송 진행' })).not.toBeInTheDocument();
    // 주문 내역은 그대로다.
    expect(card).toHaveTextContent('주문번호 20261028-000002');
    expect(within(card).getByText('8,600원')).toBeInTheDocument();
  });

  it('ROC-293: 도착한 주문만 있어 타이머가 꺼진 채 오래 열려 있다가 이미 도착한 새 주문이 들어와도 그 카드는 배송 진행을 한 번도 그리지 않는다', () => {
    vi.useFakeTimers();
    vi.setSystemTime(FIRST_CREATED_MS + 3_600_000);
    const old: VirtualOrder = { ...MOCK_VIRTUAL_ORDERS[0] };
    const { rerender } = renderInRouter(<MyPage profile={PROFILE} orders={[old]} />);
    expect(vi.getTimerCount()).toBe(0);

    // 30분 뒤 다시 불러온 목록에 20초 전 주문(이미 도착)이 들어온다. 화면의 현재 시각이 마운트 때에 멈춰 있으면
    // 새 카드가 첫 그림에서 주문 완료로 그려졌다가 도착 장면이 남는다.
    vi.setSystemTime(FIRST_CREATED_MS + 3_600_000 + 30 * 60_000);
    const fresh: VirtualOrder = {
      ...MOCK_VIRTUAL_ORDERS[1],
      id: 'fresh-order',
      orderNo: '20261111-000001',
      createdAt: new Date(Date.now() - 20_000).toISOString(),
    };
    rerender(
      <MemoryRouter>
        <MyPage profile={PROFILE} orders={[fresh, old]} />
      </MemoryRouter>,
    );

    const [freshCard] = orderCards();
    expect(freshCard).toHaveTextContent('주문번호 20261111-000001');
    expect(within(freshCard).queryByTestId('delivery-scene')).not.toBeInTheDocument();
    expect(within(freshCard).queryByTestId('delivery-progress')).not.toBeInTheDocument();
    expect(vi.getTimerCount()).toBe(0);
  });

  it('now를 넘기면 타이머를 돌리지 않는다', () => {
    vi.useFakeTimers();
    renderInRouter(
      <MyPage
        profile={PROFILE}
        orders={MOCK_VIRTUAL_ORDERS}
        now={FIRST_CREATED_MS + DELIVERY_STAGE_AFTER_MS.shipping}
      />,
    );

    expect(vi.getTimerCount()).toBe(0);
  });
});

describe('MyPage(SCR-011, ROC-39) 주문 더 보기(Figma 452:4048, 규칙 메모 452:4043)', () => {
  it('다음 페이지가 있으면 목록 아래에 "주문 더 보기" 버튼을 두고, 누르면 콜백을 부른다', () => {
    const onLoadMore = vi.fn();
    renderInRouter(
      <MyPage
        profile={PROFILE}
        orders={MOCK_VIRTUAL_ORDERS}
        now={NOW_DELIVERED}
        hasMore
        onLoadMore={onLoadMore}
      />,
    );

    const button = screen.getByRole('button', { name: '주문 더 보기' });
    // 목록 아래에 온다.
    const lastCard = orderCards()[1];
    expect(
      lastCard.compareDocumentPosition(button) & Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
    expect(button).not.toHaveAttribute('aria-disabled', 'true');
    fireEvent.click(button);
    expect(onLoadMore).toHaveBeenCalledTimes(1);
  });

  it('더 불러올 주문이 남아 있는 동안은 건수(N건)를 숨긴다', () => {
    renderInRouter(
      <MyPage profile={PROFILE} orders={MOCK_VIRTUAL_ORDERS} now={NOW_DELIVERED} hasMore />,
    );

    // 전체 건수를 모르므로 데스크톱 오른쪽 건수도, 모바일 제목 옆 건수도 보이지 않는다.
    expect(screen.queryByText(/\d+건/)).not.toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 2, name: '가상 주문 내역' })).toBeInTheDocument();
  });

  it('모두 불러온 뒤에는 버튼이 없고 건수가 보인다', () => {
    renderInRouter(
      <MyPage profile={PROFILE} orders={MOCK_VIRTUAL_ORDERS} now={NOW_DELIVERED} hasMore={false} />,
    );

    expect(screen.queryByRole('button', { name: '주문 더 보기' })).not.toBeInTheDocument();
    expect(screen.getByText('2건')).toBeInTheDocument();
  });

  it('불러오는 중에는 버튼을 막고(disabled) aria-busy로 알린다', () => {
    const onLoadMore = vi.fn();
    renderInRouter(
      <MyPage
        profile={PROFILE}
        orders={MOCK_VIRTUAL_ORDERS}
        now={NOW_DELIVERED}
        hasMore
        isLoadingMore
        onLoadMore={onLoadMore}
      />,
    );

    const button = screen.getByRole('button', { name: '주문 더 보기' });
    expect(button).toHaveAttribute('aria-disabled', 'true');
    expect(button).toHaveAttribute('aria-busy', 'true');
    fireEvent.click(button);
    expect(onLoadMore).not.toHaveBeenCalled();
  });

  it('주문이 없거나 불러오는 중·오류일 때는 더 보기 버튼을 그리지 않는다', () => {
    const { rerender } = renderInRouter(<MyPage profile={PROFILE} orders={[]} hasMore />);
    expect(screen.queryByRole('button', { name: '주문 더 보기' })).not.toBeInTheDocument();

    rerender(
      <MemoryRouter>
        <MyPage profile={PROFILE} isLoading hasMore />
      </MemoryRouter>,
    );
    expect(screen.queryByRole('button', { name: '주문 더 보기' })).not.toBeInTheDocument();

    rerender(
      <MemoryRouter>
        <MyPage profile={PROFILE} error={{}} hasMore />
      </MemoryRouter>,
    );
    expect(screen.queryByRole('button', { name: '주문 더 보기' })).not.toBeInTheDocument();
  });

  it('ROC-40: 더 보기가 실패하면 받은 주문은 그대로 두고 목록 아래에 안내를 보이며 더 보기 버튼으로 다시 시도한다', () => {
    const onLoadMore = vi.fn();
    renderInRouter(
      <MyPage
        profile={PROFILE}
        orders={MOCK_VIRTUAL_ORDERS}
        now={NOW_DELIVERED}
        hasMore
        loadMoreError={{ message: '잠시 후 다시 시도해 주세요.' }}
        onLoadMore={onLoadMore}
      />,
    );

    expect(orderCards()).toHaveLength(2);
    expect(screen.getByText('주문을 더 불러오지 못했어요')).toBeInTheDocument();
    expect(screen.getByText('잠시 후 다시 시도해 주세요.')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: '주문 더 보기' }));
    expect(onLoadMore).toHaveBeenCalledTimes(1);
  });
});

describe('MyPage(SCR-011, ROC-39) 상태', () => {
  it('주문이 없으면 안내와 장보기 시작 링크를 보여 주고 건수는 보이지 않는다', () => {
    renderInRouter(<MyPage profile={PROFILE} orders={[]} />);

    expect(screen.getByRole('heading', { name: '아직 주문이 없어요.' })).toBeInTheDocument();
    expect(screen.getByText('장바구니에 담고 가상 결제를 해 보세요.')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: '장보기 시작' })).toHaveAttribute('href', '/shop');
    expect(screen.queryByText(/\d+건/)).not.toBeInTheDocument();
    expect(screen.queryByRole('article')).not.toBeInTheDocument();
    // 주문 없음에서도 내 정보 카드는 그대로다.
    expect(screen.getByRole('region', { name: '내 정보' })).toBeInTheDocument();
  });

  it('불러오는 중에는 자리표시와 안내만 보이고 내 정보는 그대로다', () => {
    renderInRouter(<MyPage profile={PROFILE} isLoading />);

    expect(screen.getByRole('status')).toHaveTextContent('주문 내역을 불러오는 중');
    expect(screen.queryByText('아직 주문이 없어요.')).not.toBeInTheDocument();
    expect(screen.getByRole('region', { name: '내 정보' })).toBeInTheDocument();
  });

  it('조회에 실패하면 오류와 다시 시도를 보이고, 누르면 콜백을 부른다', () => {
    const onRetry = vi.fn();
    renderInRouter(
      <MyPage
        profile={PROFILE}
        error={{ message: '서버 오류 문구', requestId: 'req_7f3c21' }}
        onRetry={onRetry}
      />,
    );

    expect(screen.getByText('서버 오류 문구')).toBeInTheDocument();
    expect(screen.getByText(/req_7f3c21/)).toBeInTheDocument();
    expect(screen.queryByText('아직 주문이 없어요.')).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: '다시 시도' }));
    expect(onRetry).toHaveBeenCalledTimes(1);
  });

  it('오류 문구가 없으면 주문 내역 기본 문구를 쓴다', () => {
    renderInRouter(<MyPage profile={PROFILE} error={{}} />);

    expect(screen.getByText(/주문 내역을 불러오지 못했어요/)).toBeInTheDocument();
  });
});

describe('MyPage 내려간 상품 안내(ROC-296 사용자 결정: Toast, Figma 내려간 상품 안내 753:4752)', () => {
  function orderWithHiddenFirstItem(): VirtualOrder {
    const base = MOCK_VIRTUAL_ORDERS[0];
    return {
      ...base,
      items: base.items.map((item, index) =>
        index === 0 ? { ...item, productStatus: 'hidden' as const } : item,
      ),
    };
  }

  it('내려간 상품 줄을 누르면 이동하지 않고 "지금은 판매하지 않는 상품이에요"를 알린다', async () => {
    const user = userEvent.setup();
    renderInRouter(
      <MyPage profile={PROFILE} orders={[orderWithHiddenFirstItem()]} now={NOW_DELIVERED} />,
    );
    // 알림 영역은 항상 있고 처음에는 비어 있다.
    expect(screen.getByRole('status')).toBeEmptyDOMElement();
    const rows = within(screen.getByRole('list', { name: '주문 상품' })).getAllByRole('listitem');

    await user.click(within(rows[0]).getByRole('button'));

    expect(screen.getByRole('status')).toHaveTextContent('지금은 판매하지 않는 상품이에요');
    // 진열 중인 나머지 줄은 링크로 남아 있다.
    expect(within(rows[1]).getByRole('link')).toBeInTheDocument();
    // 이미지·이름·가격·수량은 그대로 보인다.
    expect(rows[0]).toHaveTextContent('콜라향 제로 탄산수1,500원 × 2개3,000원');
  });

  it('진열 중인 상품만 있으면 안내는 뜨지 않는다', async () => {
    const user = userEvent.setup();
    renderInRouter(
      <MyPage profile={PROFILE} orders={[MOCK_VIRTUAL_ORDERS[0]]} now={NOW_DELIVERED} />,
    );

    await user.click(within(orderCards()[0]).getAllByRole('link')[0]);

    expect(screen.getByRole('status')).toBeEmptyDOMElement();
  });
});
