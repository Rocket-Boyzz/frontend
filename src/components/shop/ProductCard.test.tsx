import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { describe, expect, it } from 'vitest';
import { ProductCard } from './ProductCard';
import type { ProductSummary } from './productTypes';

const PRODUCT: ProductSummary = {
  id: 'p-1',
  name: '감자칩 스낵 박스',
  price: 9900,
  unitLabel: '200g · 1봉',
  imageUrl: '',
  categoryId: 1,
};

function renderCard(compact?: boolean) {
  return render(
    <MemoryRouter>
      <ProductCard product={PRODUCT} compact={compact} />
    </MemoryRouter>,
  );
}

describe('ProductCard', () => {
  it('기본은 xl(1280px)부터 L 글자 크기(이름 14·가격 18)로 바뀐다', () => {
    renderCard();

    expect(screen.getByText('감자칩 스낵 박스')).toHaveClass('xl:text-body');
    expect(screen.getByText('9,900원')).toHaveClass('xl:text-h3');
  });

  // TC 시나리오 없음: ROC-332 — 랜딩 이용 방법 02의 축소 상품 카드는 데스크톱 너비에서도 S 글자 크기여야 한다.
  it('ROC-332: compact면 어느 너비에서도 S 글자 크기(이름 13·가격 14)를 쓴다', () => {
    renderCard(true);

    expect(screen.getByText('감자칩 스낵 박스').className).not.toMatch(/xl:/);
    expect(screen.getByText('9,900원').className).not.toMatch(/xl:/);
  });
});
