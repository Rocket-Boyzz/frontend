import { screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { renderInRouter } from '../../test/renderInRouter';
import { SCREEN_STATES } from './screenStates';

describe('화면 상태 미리보기 목록', () => {
  it('상태 id가 겹치지 않는다', () => {
    const ids = SCREEN_STATES.map((state) => state.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it.each(SCREEN_STATES.map((state) => [state.id, state] as const))(
    '%s 상태를 화면 ID와 h1이 있는 화면으로 그린다',
    (_id, state) => {
      const { container } = renderInRouter(<>{state.render()}</>);

      expect(container.querySelector(`[data-screen-id="${state.screenId}"]`)).toBeInTheDocument();
      expect(screen.getByRole('heading', { level: 1 })).toBeInTheDocument();
    },
  );

  // TC 시나리오 없음: ROC-328 — 결제 수단 상세 미리보기는 고른 수단의 상세(결제 앱 3칸·은행 3칸)가 펼쳐진 모습을 그린다.
  it('ROC-328 checkout-easy-pay·checkout-bank-transfer 상태는 Figma 프레임 순서대로 고른 수단의 상세를 펼쳐 그린다', () => {
    const find = (id: string) => SCREEN_STATES.find((item) => item.id === id);
    expect(find('checkout-easy-pay')?.figmaNodes).toEqual(['831:5609', '831:6033']);
    expect(find('checkout-bank-transfer')?.figmaNodes).toEqual(['831:5816', '831:6080']);

    const easyPay = renderInRouter(<>{find('checkout-easy-pay')?.render()}</>);
    expect(screen.getByRole('radio', { name: /간편결제/ })).toBeChecked();
    expect(screen.getByRole('group', { name: '결제 앱 고르기' })).toBeInTheDocument();
    easyPay.unmount();

    renderInRouter(<>{find('checkout-bank-transfer')?.render()}</>);
    expect(screen.getByRole('radio', { name: /무통장 입금/ })).toBeChecked();
    expect(screen.getByRole('group', { name: '은행 고르기' })).toBeInTheDocument();
  });

  // TC 시나리오 없음: ROC-315 — 가격 평가 미리보기는 첫째 카드 하단에 테스트 상품 두 줄을, 주문 완료 모달 미리보기는 가격 평가 없이 그린다.
  it('ROC-315 my-page-price-rating 상태는 카드 하단 가격 평가 두 줄을 그리고, order-complete 상태에는 가격 평가가 없다', () => {
    const find = (id: string) => SCREEN_STATES.find((item) => item.id === id);
    expect(find('my-page-price-rating')?.figmaNodes).toEqual([
      '787:4863',
      '787:5171',
      '787:5015',
      '787:5301',
    ]);
    const my = renderInRouter(<>{find('my-page-price-rating')?.render()}</>);
    const section = screen.getByRole('group', { name: /이 가격, 어떠세요/ });
    expect(within(section).getAllByRole('group')).toHaveLength(2);
    expect(within(section).getByRole('group', { name: '콜라향 제로 탄산수' })).toBeInTheDocument();
    expect(within(section).getByRole('group', { name: '떡갈비 냉동 김밥' })).toBeInTheDocument();
    my.unmount();

    expect(find('order-complete-rated')).toBeUndefined();
    renderInRouter(<>{find('order-complete')?.render()}</>);
    expect(screen.getByRole('dialog', { name: '가상 주문이 완료됐어요' })).toBeInTheDocument();
    expect(screen.queryByText(/가격 평가|이 가격, 어떠세요/)).not.toBeInTheDocument();
  });

  it('ROC-315 my-page-price-rating-many 상태는 가격 평가 묶음 6개를 한 가로 스크롤 영역 안에 그린다', () => {
    const state = SCREEN_STATES.find((item) => item.id === 'my-page-price-rating-many');
    expect(state?.figmaNodes).toEqual(['791:5560']);
    renderInRouter(<>{state?.render()}</>);

    const area = screen.getByRole('group', { name: /이 가격, 어떠세요/ });
    expect(area).toHaveClass('overflow-x-auto');
    expect(within(area).getAllByRole('group')).toHaveLength(6);
  });

  it('ROC-247 admin-review-detail 상태는 테스트 가격 줄에 판매 가격만 보인다(Figma 143:221)', () => {
    const state = SCREEN_STATES.find((item) => item.id === 'admin-review-detail');
    expect(state?.figmaNodes).toEqual(['143:166']);
    renderInRouter(<>{state?.render()}</>);
    const row = screen.getByText('테스트 가격').closest('div') as HTMLElement;
    expect(within(row).getByRole('definition').textContent).toBe('3,900원');
    expect(row).not.toHaveTextContent(/중앙값|25~75|%|가격 참고/);
  });

  it('ROC-247 운영자 심사 상세에는 가격 참고 상태 미리보기가 없다', () => {
    const ids = SCREEN_STATES.filter((item) => item.screenId === 'SCR-026').map((item) => item.id);
    expect(ids.filter((id) => id.includes('price'))).toEqual([]);
  });

  it('ROC-181 biz-dashboard-no-data-in-period 상태는 고른 기간 반응 없음 안내를 그린다', () => {
    const state = SCREEN_STATES.find((item) => item.id === 'biz-dashboard-no-data-in-period');
    expect(state?.figmaNodes).toEqual(['399:4055']);
    renderInRouter(<>{state?.render()}</>);
    expect(screen.getByText('고른 기간에 수집된 반응이 없습니다.')).toBeInTheDocument();
  });

  it('ROC-229 biz-insights-no-data-in-period 상태는 데이터 없음 안내(Figma 511:4970)를 그린다', () => {
    const state = SCREEN_STATES.find((item) => item.id === 'biz-insights-no-data-in-period');
    expect(state?.figmaNodes).toEqual(['511:4970']);
    renderInRouter(<>{state?.render()}</>);
    expect(screen.getByText('아직 이 기간에 조회한 소비자가 없어요')).toBeInTheDocument();
  });

  it('ROC-220 biz-insights-generation-failed·no-data-job-failed 상태는 두 갈래 안내를 서로 다르게 그린다', () => {
    const find = (id: string) => SCREEN_STATES.find((item) => item.id === id);
    const failed = renderInRouter(<>{find('biz-insights-generation-failed')?.render()}</>);
    expect(screen.getByRole('alert')).toHaveTextContent(
      '리포트를 만들지 못했어요. 생성 중 오류가 발생했어요. 잠시 후 다시 시도해 주세요.',
    );
    expect(screen.queryByText(/실행 ID|운영자/)).not.toBeInTheDocument();
    failed.unmount();
    renderInRouter(<>{find('biz-insights-no-data-job-failed')?.render()}</>);
    expect(screen.getByText('아직 이 기간에 조회한 소비자가 없어요')).toBeInTheDocument();
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: '다시 만들기' })).toBeEnabled();
  });

  it('ROC-64 biz-insights-failed-retry-wait 상태는 다시 시도를 막고 "잠시 후 다시 시도해 주세요."를 한 번만 보인다', () => {
    const state = SCREEN_STATES.find((item) => item.id === 'biz-insights-failed-retry-wait');
    renderInRouter(<>{state?.render()}</>);
    const panel = within(screen.getByRole('region', { name: 'AI 인사이트 리포트' }));
    expect(panel.getAllByText(/잠시 후 다시 시도해 주세요\./)).toHaveLength(1);
    for (const retry of panel.getAllByRole('button', { name: '다시 시도' })) {
      expect(retry).toBeDisabled();
    }
  });

  it('ROC-63 biz-insights-history-failed 상태는 지난 리포트·기록 고르기를 두고 머리 아래에 실패 안내를 그린다', () => {
    const state = SCREEN_STATES.find((item) => item.id === 'biz-insights-history-failed');
    renderInRouter(<>{state?.render()}</>);
    const panel = within(screen.getByRole('region', { name: 'AI 인사이트 리포트' }));
    expect(panel.getByLabelText('생성 기록')).toBeInTheDocument();
    expect(panel.getByRole('button', { name: '새로 만들기' })).toBeEnabled();
    expect(panel.getByRole('alert')).toHaveTextContent(
      '새 리포트를 만들지 못했어요. 아래는 지난 리포트예요.',
    );
    expect(panel.getByRole('button', { name: '다시 시도' })).toBeEnabled();
  });

  it('ROC-63 biz-insights-history-paused 상태는 지난 리포트 위에 일시 중단 안내만 그린다(다시 시도 없음)', () => {
    const state = SCREEN_STATES.find((item) => item.id === 'biz-insights-history-paused');
    renderInRouter(<>{state?.render()}</>);
    const panel = within(screen.getByRole('region', { name: 'AI 인사이트 리포트' }));
    expect(panel.getByLabelText('생성 기록')).toBeInTheDocument();
    expect(panel.getByText(/^리포트 생성을 일시 중단했어요\./)).toBeInTheDocument();
    expect(panel.queryByRole('button', { name: '다시 시도' })).not.toBeInTheDocument();
  });

  it('ROC-232 소분류 패널 상태 3개는 Figma 프레임에 대응하고 칩 글자·패널 열림을 그린다', () => {
    const find = (id: string) => SCREEN_STATES.find((item) => item.id === id);
    expect(find('shop-subcategory-closed')?.figmaNodes).toEqual(['544:3191', '545:3519']);
    expect(find('shop-subcategory-open')?.figmaNodes).toEqual(['545:3295', '545:3605']);
    expect(find('shop-subcategory-many')?.figmaNodes).toEqual(['545:3400']);

    const closed = renderInRouter(<>{find('shop-subcategory-closed')?.render()}</>);
    const chip = within(screen.getByRole('group', { name: '분류' })).getByRole('button', {
      name: '스낵/과자 쿠키/비스킷',
    });
    expect(chip).toHaveAttribute('aria-expanded', 'false');
    expect(screen.queryByRole('group', { name: '스낵/과자 소분류' })).not.toBeInTheDocument();
    closed.unmount();

    const open = renderInRouter(<>{find('shop-subcategory-open')?.render()}</>);
    const panel = within(screen.getByRole('group', { name: '스낵/과자 소분류' }));
    // 첫 칩은 중분류 이름 칩(일반 상태)이고 소분류 12개가 이어진다. 고른 소분류가 그다음 맨 앞이다.
    expect(panel.getAllByRole('button')).toHaveLength(13);
    expect(panel.getAllByRole('button')[0]).toHaveTextContent(/^스낵\/과자$/);
    expect(panel.getAllByRole('button')[1]).toHaveTextContent(/^쿠키\/비스킷$/);
    expect(panel.getByRole('button', { name: '쿠키/비스킷' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    expect(panel.getByRole('button', { name: '스낵/과자 전체' })).toHaveAttribute(
      'aria-pressed',
      'false',
    );
    open.unmount();

    renderInRouter(<>{find('shop-subcategory-many')?.render()}</>);
    const many = within(screen.getByRole('group', { name: '냉동/간편조리식품 소분류' }));
    // 중분류 칩 + 소분류 19개를 모두 보이고, 소분류를 고르지 않아 중분류 칩이 선택 상태다(Figma 559:3646).
    expect(many.getAllByRole('button')).toHaveLength(20);
    expect(many.getAllByRole('button', { pressed: true }).map((b) => b.textContent)).toEqual([
      '냉동/간편조리식품',
    ]);
  });
});
