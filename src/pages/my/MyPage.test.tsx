import { fireEvent, screen, within } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import type { VirtualOrder } from '../../api/virtualOrders';
import { renderInRouter } from '../../test/renderInRouter';
import { DELIVERED_AFTER_MS, SHIPPING_AFTER_MS } from './deliveryStatus';
import { MyPage } from './MyPage';
import { MOCK_VIRTUAL_ORDERS } from './myOrderMocks';

const PROFILE = {
  nickname: '장보는곰',
  ageGroup: '20대',
  gender: '여',
  loginMethod: '카카오 로그인',
};

/** 목 데이터 첫 주문(2026-10-28 14:22 KST) 기준으로 나중 시각을 만든다. */
const FIRST_CREATED_MS = Date.parse(MOCK_VIRTUAL_ORDERS[0].createdAt);
const NOW_DELIVERED = FIRST_CREATED_MS + DELIVERED_AFTER_MS + 1;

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

  it('카드에 주문 시각(한국 시각)·결제 수단(가상)·품목 줄·합계를 보여 준다', () => {
    renderInRouter(<MyPage profile={PROFILE} orders={MOCK_VIRTUAL_ORDERS} now={NOW_DELIVERED} />);

    const [first, second] = orderCards();
    expect(first).toHaveTextContent('2026.10.28 14:22 · 새벽카드 (가상)');
    expect(within(first).getByText('콜라향 제로 탄산수 × 2 · 3,000원')).toBeInTheDocument();
    expect(within(first).getByText('버터꿀 감자칩 × 1 · 1,700원')).toBeInTheDocument();
    expect(within(first).getByText('떡갈비 냉동 김밥 × 1 · 3,900원')).toBeInTheDocument();
    expect(within(first).getByText('결제 금액 (가상) · 실제 지출 0원')).toBeInTheDocument();
    expect(within(first).getByText('8,600원')).toBeInTheDocument();
    expect(second).toHaveTextContent('2026.10.28 13:01 · 간편결제 (가상)');
    expect(within(second).getByText('버터꿀 감자칩 × 2 · 3,400원')).toBeInTheDocument();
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

  it('상세 화면으로 가는 링크나 더 보기 버튼은 만들지 않는다(Figma에 없음)', () => {
    renderInRouter(<MyPage profile={PROFILE} orders={MOCK_VIRTUAL_ORDERS} now={NOW_DELIVERED} />);

    expect(screen.queryByRole('link', { name: /주문번호/ })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /더 보기/ })).not.toBeInTheDocument();
  });
});

describe('MyPage(SCR-011, ROC-39) 가상 배송 상태(사용자 결정, Figma에 없음)', () => {
  it.each([
    ['1시간 미만', FIRST_CREATED_MS + SHIPPING_AFTER_MS - 1, '결제 완료'],
    ['1시간 이상 24시간 미만', FIRST_CREATED_MS + SHIPPING_AFTER_MS, '배송 중'],
    ['24시간 이상', FIRST_CREATED_MS + DELIVERED_AFTER_MS, '배송 완료'],
  ])('주문 후 %s이면 카드 배지가 %s이다', (_name, now, label) => {
    renderInRouter(<MyPage profile={PROFILE} orders={[MOCK_VIRTUAL_ORDERS[0]]} now={now} />);

    expect(within(orderCards()[0]).getByText(label)).toBeInTheDocument();
    // "가상 주문 완료" 배지 자리를 배송 상태가 대신한다. 체험용 안내 문구도 두지 않는다.
    expect(screen.queryByText('가상 주문 완료')).not.toBeInTheDocument();
    expect(screen.queryByText(/체험용/)).not.toBeInTheDocument();
  });

  it('주문마다 자기 주문 시각으로 단계를 정한다', () => {
    // 첫 주문(14:22)은 30분, 둘째 주문(13:01)은 1시간 51분 지난 시각.
    const now = FIRST_CREATED_MS + 30 * 60 * 1000;
    renderInRouter(<MyPage profile={PROFILE} orders={MOCK_VIRTUAL_ORDERS} now={now} />);

    const [first, second] = orderCards();
    expect(within(first).getByText('결제 완료')).toBeInTheDocument();
    expect(within(second).getByText('배송 중')).toBeInTheDocument();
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
