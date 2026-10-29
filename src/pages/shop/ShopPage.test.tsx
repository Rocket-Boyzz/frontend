import { fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { describe, expect, it, vi } from 'vitest';
import type { ProductCategory, ProductSummary } from '../../components/shop/productTypes';
import { renderInRouter } from '../../test/renderInRouter';
import { ShopPage, type ShopPageProps } from './ShopPage';

function inRouter(props: ShopPageProps) {
  return (
    <MemoryRouter>
      <ShopPage {...props} />
    </MemoryRouter>
  );
}

const CATEGORIES: ProductCategory[] = [
  { id: 1, name: '라면/면류' },
  { id: 3, name: '음료' },
];

const PRODUCTS: ProductSummary[] = [
  {
    id: 'p-1',
    name: '불향 마라 비빔면',
    price: 4900,
    unitLabel: '130g×4',
    imageUrl: '',
    categoryId: 1,
  },
  {
    id: 'p-2',
    name: '콜라향 제로 탄산수',
    price: 1500,
    unitLabel: '500ml',
    imageUrl: '',
    categoryId: 3,
  },
];

describe('ShopPage(SCR-006)', () => {
  it('상품 카드에 이름·용량·가격을 보여 주고 상세 페이지로 연결한다(브랜드·유형 배지 없음)', () => {
    renderInRouter(<ShopPage categories={CATEGORIES} products={PRODUCTS} totalCount={24} />);

    expect(screen.getByRole('heading', { level: 1, name: '장보기' })).toBeInTheDocument();
    expect(screen.getByText('상품 24개')).toBeInTheDocument();
    const card = screen.getByRole('link', { name: /불향 마라 비빔면/ });
    expect(card).toHaveAttribute('href', '/shop/products/p-1');
    expect(within(card).getByText('130g×4')).toBeInTheDocument();
    expect(within(card).getByText('4,900원')).toBeInTheDocument();
    expect(screen.queryByText(/출시 예정/)).not.toBeInTheDocument();
    // 정렬 UI를 두지 않는다(Figma 97:175는 결정에 따라 제외).
    expect(screen.queryByText('신상 먼저')).not.toBeInTheDocument();
    expect(screen.queryByRole('combobox')).not.toBeInTheDocument();
  });

  it('분류 칩은 고른 칩을 표시하고, 누르면 분류 id(전체는 null)를 넘긴다', () => {
    const handleSelect = vi.fn();
    const handleOpenMenu = vi.fn();
    renderInRouter(
      <ShopPage
        categories={CATEGORIES}
        products={PRODUCTS}
        selectedCategoryId={3}
        onSelectCategory={handleSelect}
        onOpenCategoryMenu={handleOpenMenu}
      />,
    );

    const group = screen.getByRole('group', { name: '분류' });
    expect(within(group).getByRole('button', { name: '음료' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    expect(within(group).getByRole('button', { name: '전체' })).toHaveAttribute(
      'aria-pressed',
      'false',
    );

    fireEvent.click(within(group).getByRole('button', { name: '라면/면류' }));
    fireEvent.click(within(group).getByRole('button', { name: '전체' }));
    expect(handleSelect.mock.calls).toEqual([[1], [null]]);

    fireEvent.click(screen.getByRole('button', { name: '카테고리' }));
    expect(handleOpenMenu).toHaveBeenCalledTimes(1);
  });

  it('모바일 분류 칩 줄은 가로로 스크롤하되 스크롤바를 숨긴다(Figma 102:1075에 스크롤바 없음)', () => {
    renderInRouter(<ShopPage categories={CATEGORIES} products={PRODUCTS} />);

    const chipRow = screen.getByRole('button', { name: '카테고리' }).parentElement;
    expect(chipRow).toHaveClass('overflow-x-auto', 'scrollbar-none');
  });

  it('불러오는 중에는 자리표시와 안내를 보여 주고 상품 수는 숨긴다', () => {
    renderInRouter(<ShopPage categories={CATEGORIES} totalCount={24} isLoading />);

    expect(screen.getByRole('status')).toHaveTextContent('상품 목록을 불러오는 중');
    expect(screen.queryByText('상품 24개')).not.toBeInTheDocument();
  });

  it('조회 오류면 기본 문구와 다시 시도 버튼을 보여 준다', () => {
    const handleRetry = vi.fn();
    renderInRouter(<ShopPage errorMessage="" requestId="req_1" onRetry={handleRetry} />);

    expect(screen.getByRole('alert')).toHaveTextContent('상품을 불러오지 못했어요.');
    expect(screen.getByText('req_1')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: '다시 시도' }));
    expect(handleRetry).toHaveBeenCalledTimes(1);
  });

  it('진열 상품이 없으면 빈 목록 안내를 보여 준다', () => {
    renderInRouter(<ShopPage categories={CATEGORIES} products={[]} />);

    expect(screen.getByRole('heading', { name: '아직 진열된 상품이 없어요' })).toBeInTheDocument();
  });

  it('다음 페이지가 있으면 더 보기 버튼, 불러오는 중이면 자리표시, 끝이면 둘 다 없다', () => {
    const handleLoadMore = vi.fn();
    const { rerender } = render(
      inRouter({ products: PRODUCTS, hasMore: true, onLoadMore: handleLoadMore }),
    );
    fireEvent.click(screen.getByRole('button', { name: '상품 더 보기' }));
    expect(handleLoadMore).toHaveBeenCalledTimes(1);

    rerender(inRouter({ products: PRODUCTS, hasMore: true, isLoadingMore: true }));
    expect(screen.queryByRole('button', { name: '상품 더 보기' })).not.toBeInTheDocument();
    expect(screen.getByRole('status')).toHaveTextContent('상품을 더 불러오는 중');

    rerender(inRouter({ products: PRODUCTS, hasMore: false }));
    expect(screen.queryByRole('button', { name: '상품 더 보기' })).not.toBeInTheDocument();
    expect(screen.queryByRole('status')).not.toBeInTheDocument();
  });
});
