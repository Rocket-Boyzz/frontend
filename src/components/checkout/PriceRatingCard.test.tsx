import { fireEvent, render, screen, within } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { PriceRatingCard, type PriceRatingCardProps } from './PriceRatingCard';

function renderCard(props: Partial<PriceRatingCardProps> = {}) {
  const onSelect = vi.fn();
  render(
    <PriceRatingCard
      productName="콜라향 제로 탄산수"
      value={null}
      onSelect={onSelect}
      {...props}
    />,
  );
  return { onSelect, row: screen.getByRole('group', { name: '콜라향 제로 탄산수' }) };
}

// TC 시나리오 없음: ROC-315 — 가격 평가 묶음(상품 이름 + 답 3개)의 모양과 상태. 흐름(제출·확인·사라짐·가로 나열)은 price-rating.feature가 확인한다.
describe('PriceRatingCard 가격 평가 묶음(ROC-315)', () => {
  it('상품 이름과 답 3개(비싸요·적당해요·싸요)만 보인다', () => {
    const { row } = renderCard();

    expect(within(row).getByText('콜라향 제로 탄산수')).toBeInTheDocument();
    expect(
      within(row)
        .getAllByRole('button')
        .map((button) => button.textContent),
    ).toEqual(['비싸요', '적당해요', '싸요']);
    within(row)
      .getAllByRole('button')
      .forEach((button) => expect(button).toHaveAttribute('aria-pressed', 'false'));
  });

  it('"응답하지 않아도 주문은 완료돼요. 응답은 이름 없이 집계돼요." 안내가 없다', () => {
    renderCard();

    expect(screen.queryByText(/이름 없이 집계/)).not.toBeInTheDocument();
    expect(screen.queryByText(/응답하지 않아도/)).not.toBeInTheDocument();
  });

  it('답을 누르면 그 답으로 onSelect를 부른다', () => {
    const { onSelect, row } = renderCard();

    fireEvent.click(within(row).getByRole('button', { name: '싸요' }));

    expect(onSelect).toHaveBeenCalledExactlyOnceWith('cheap');
  });

  it('고른 답은 눌린 모양이다', () => {
    const { row } = renderCard({ value: 'fair' });

    expect(within(row).getByRole('button', { name: '적당해요' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    expect(within(row).getByRole('button', { name: '싸요' })).toHaveAttribute(
      'aria-pressed',
      'false',
    );
  });

  it('보내는 중에는 안내를 보이고 칩은 aria-disabled(포커스 유지)라 눌러도 다시 보내지 않는다', () => {
    const { onSelect, row } = renderCard({ value: 'expensive', status: 'submitting' });

    expect(row).toHaveAttribute('aria-busy', 'true');
    expect(within(row).getByText('보내는 중…')).toBeInTheDocument();
    const chip = within(row).getByRole('button', { name: '싸요' });
    expect(chip).toHaveAttribute('aria-disabled', 'true');
    expect(chip).not.toBeDisabled();
    fireEvent.click(chip);
    expect(onSelect).not.toHaveBeenCalled();
  });

  it('저장됐다는 확인은 알림 영역(aria-live)에 체크 아이콘과 함께 보이고 칩을 다시 누를 수 없다', () => {
    const { onSelect, row } = renderCard({ value: 'fair', status: 'confirmed' });

    const confirm = within(row).getByText('응답했어요');
    expect(confirm.closest('[aria-live="polite"]')).not.toBeNull();
    expect(confirm.querySelector('[data-icon="check"]')).not.toBeNull();
    fireEvent.click(within(row).getByRole('button', { name: '싸요' }));
    expect(onSelect).not.toHaveBeenCalled();
  });

  it('저장하지 못하면 알림(role=alert)을 보이고 칩은 다시 누를 수 있다', () => {
    const { onSelect, row } = renderCard({
      status: 'error',
      errorMessage: '저장하지 못했어요. 잠시 후 다시 골라 주세요.',
    });

    expect(within(row).getByRole('alert')).toHaveTextContent('저장하지 못했어요');
    fireEvent.click(within(row).getByRole('button', { name: '적당해요' }));
    expect(onSelect).toHaveBeenCalledExactlyOnceWith('fair');
  });

  it('안내가 없을 때도 안내 자리(최소 높이 18)를 남겨 안내가 나타나도 묶음 높이가 바뀌지 않는다', () => {
    const { row } = renderCard();

    const live = row.querySelector('[aria-live="polite"]') as HTMLElement;
    expect(live).toBeEmptyDOMElement();
    expect(live.parentElement).toHaveClass('min-h-4.5');
  });

  it('묶음은 폭 240(w-60)으로 줄어들지 않는 타일이라 가로 나열에 쓸 수 있다', () => {
    const { row } = renderCard();

    expect(row).toHaveClass('w-60', 'shrink-0', 'bg-sunk', 'rounded-md', 'p-3');
  });
});
