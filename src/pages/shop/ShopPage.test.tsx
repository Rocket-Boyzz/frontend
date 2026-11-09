import { fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { ProductCategory, ProductSummary } from '../../components/shop/productTypes';
import { renderInRouter } from '../../test/renderInRouter';
import { SHOP_CATEGORY_MOCKS } from './categoryMocks';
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
    renderInRouter(<ShopPage error={{ requestId: 'req_1' }} onRetry={handleRetry} />);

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

describe('ShopPage 검색 결과·결과 없음 (ROC-35, Figma 97:251)', () => {
  it('ROC-35: 검색어가 있으면 제목을 “검색어” 검색 결과로 바꾸고 상품 수를 제목 아래에 보여 준다', () => {
    renderInRouter(
      <ShopPage categories={CATEGORIES} products={PRODUCTS} keyword="트러플 라면" totalCount={2} />,
    );

    expect(
      screen.getByRole('heading', { level: 1, name: '“트러플 라면” 검색 결과' }),
    ).toBeInTheDocument();
    expect(screen.getByText('상품 2개')).toBeInTheDocument();
    expect(screen.queryByText('분류별로 상품을 둘러보고 비교해 보세요.')).not.toBeInTheDocument();
  });

  it('ROC-35: 띄어쓰기 없는 긴 검색어도 제목이 줄바꿈되어 모바일 화면 밖으로 넘치지 않는다', () => {
    renderInRouter(
      <ShopPage categories={CATEGORIES} products={PRODUCTS} keyword={'a'.repeat(60)} />,
    );

    expect(screen.getByRole('heading', { level: 1 })).toHaveClass('break-words');
  });

  it('ROC-35: 검색어가 없으면 기본 제목과 안내 문구를 그대로 보여 준다', () => {
    renderInRouter(<ShopPage categories={CATEGORIES} products={PRODUCTS} />);

    expect(screen.getByRole('heading', { level: 1, name: '장보기' })).toBeInTheDocument();
    expect(screen.getByText('분류별로 상품을 둘러보고 비교해 보세요.')).toBeInTheDocument();
  });

  it('ROC-35: 검색 결과 없음이면 “조건에 맞는 상품이 없습니다.”와 상품 0개, 분류 바로가기를 보여 준다', () => {
    renderInRouter(<ShopPage categories={CATEGORIES} products={[]} keyword="트러플 라면" />);

    expect(
      screen.getByRole('heading', { level: 1, name: '“트러플 라면” 검색 결과' }),
    ).toBeInTheDocument();
    expect(screen.getByText('상품 0개')).toBeInTheDocument();
    expect(
      screen.getByRole('heading', { name: '조건에 맞는 상품이 없습니다.' }),
    ).toBeInTheDocument();
    expect(screen.getByText('검색어를 바꾸거나 아래 분류에서 둘러보세요.')).toBeInTheDocument();
    expect(screen.queryByText('아직 진열된 상품이 없어요')).not.toBeInTheDocument();

    const shortcuts = within(screen.getByRole('region', { name: '조건에 맞는 상품이 없습니다.' }));
    expect(
      shortcuts.getAllByRole('link').map((link) => [link.textContent, link.getAttribute('href')]),
    ).toEqual([
      ['라면/면류', '/shop?categoryId=1'],
      ['음료', '/shop?categoryId=3'],
      ['전체 상품 보기', '/shop'],
    ]);
  });

  it('ROC-35: 분류만 고른 결과가 없을 때도 같은 결과 없음 안내를 보여 주고 제목은 그대로다', () => {
    renderInRouter(
      <ShopPage categories={CATEGORIES} selectedCategoryId={3} products={[]} totalCount={0} />,
    );

    expect(screen.getByRole('heading', { level: 1, name: '장보기' })).toBeInTheDocument();
    expect(
      screen.getByRole('heading', { name: '조건에 맞는 상품이 없습니다.' }),
    ).toBeInTheDocument();
    expect(screen.queryByText('아직 진열된 상품이 없어요')).not.toBeInTheDocument();
  });

  it('ROC-35: 검색 중 불러오는 동안에는 제목만 보이고 상품 수와 결과 없음 안내는 숨긴다', () => {
    renderInRouter(<ShopPage categories={CATEGORIES} keyword="비빔면" totalCount={0} isLoading />);

    expect(
      screen.getByRole('heading', { level: 1, name: '“비빔면” 검색 결과' }),
    ).toBeInTheDocument();
    expect(screen.queryByText('상품 0개')).not.toBeInTheDocument();
    expect(screen.getByRole('status')).toHaveTextContent('상품 목록을 불러오는 중');
    expect(screen.queryByText('조건에 맞는 상품이 없습니다.')).not.toBeInTheDocument();
  });

  it('ROC-35: 검색 중 조회가 실패하면 결과 없음이 아니라 오류 안내를 보여 준다', () => {
    renderInRouter(<ShopPage categories={CATEGORIES} keyword="비빔면" error={{}} />);

    expect(screen.getByRole('alert')).toHaveTextContent('상품을 불러오지 못했어요.');
    expect(screen.queryByText('조건에 맞는 상품이 없습니다.')).not.toBeInTheDocument();
    expect(screen.queryByText(/^상품 \d+개$/)).not.toBeInTheDocument();
  });
});

describe('ShopPage 모바일 카테고리 전체 화면 (ROC-35, Figma 187:2159)', () => {
  const CATEGORY_ITEMS = SHOP_CATEGORY_MOCKS.items;

  it('ROC-35: 카테고리 칩을 누르면 열어 달라고 알리고, 닫혀 있으면 전체 화면을 그리지 않는다', () => {
    const handleOpenMenu = vi.fn();
    renderInRouter(
      <ShopPage
        categories={CATEGORIES}
        categoryItems={CATEGORY_ITEMS}
        products={PRODUCTS}
        onOpenCategoryMenu={handleOpenMenu}
      />,
    );

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: '카테고리' }));
    expect(handleOpenMenu).toHaveBeenCalledTimes(1);
  });

  it('ROC-35: 열려 있으면 카테고리 전체 화면을 그리고 닫기를 알린다', () => {
    const handleClose = vi.fn();
    renderInRouter(
      <ShopPage
        categories={CATEGORIES}
        categoryItems={CATEGORY_ITEMS}
        products={PRODUCTS}
        isCategoryMenuOpen
        onCloseCategoryMenu={handleClose}
      />,
    );

    expect(screen.getByRole('dialog', { name: '카테고리' })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: '닫기' }));
    expect(handleClose).toHaveBeenCalledTimes(1);
  });
});

describe('ShopPage 분류 목록 로딩·오류 (ROC-36)', () => {
  it('ROC-36: 분류를 불러오는 중이면 분류 칩 자리에 자리표시를 보이고, 전체 칩과 상품 목록은 그대로 쓴다', () => {
    renderInRouter(<ShopPage products={PRODUCTS} categoryLoad={{ isLoading: true }} />);

    expect(screen.getByRole('status')).toHaveTextContent('분류를 불러오는 중');
    const group = screen.getByRole('group', { name: '분류' });
    expect(within(group).getByRole('button', { name: '전체' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /불향 마라 비빔면/ })).toBeInTheDocument();
  });

  it('ROC-36: 분류 칩이 이미 있으면 불러오는 중 상태가 아니어서 자리표시를 그리지 않는다', () => {
    renderInRouter(
      <ShopPage categories={CATEGORIES} products={PRODUCTS} categoryLoad={{ isLoading: false }} />,
    );

    expect(screen.queryByRole('status')).not.toBeInTheDocument();
  });

  it('ROC-36: 분류 조회가 실패하면 칩 줄 아래에 오류 안내를 보이고 다시 시도하면 다시 불러온다. 상품 목록은 그대로다', () => {
    const handleRetry = vi.fn();
    renderInRouter(
      <ShopPage
        products={PRODUCTS}
        categoryLoad={{
          error: { message: '서버와 연결하지 못했어요.', requestId: 'req_9' },
          onRetry: handleRetry,
        }}
      />,
    );

    const alert = screen.getByRole('alert');
    expect(alert).toHaveTextContent('카테고리를 불러오지 못했어요 서버와 연결하지 못했어요.');
    expect(alert).toHaveTextContent('req_9');
    expect(screen.getByRole('link', { name: /불향 마라 비빔면/ })).toBeInTheDocument();
    fireEvent.click(within(alert).getByRole('button', { name: '다시 시도' }));
    expect(handleRetry).toHaveBeenCalledTimes(1);
  });

  it('ROC-36: 모바일 카테고리 전체 화면도 분류를 불러오는 중이면 불러오는 중 안내를 보인다', () => {
    renderInRouter(
      <ShopPage
        products={PRODUCTS}
        categoryItems={[]}
        categoryLoad={{ isLoading: true }}
        isCategoryMenuOpen
      />,
    );

    const dialog = within(screen.getByRole('dialog', { name: '카테고리' }));
    expect(dialog.getByRole('status')).toHaveTextContent('카테고리를 불러오는 중이에요');
  });

  it('ROC-36: 모바일 카테고리 전체 화면도 분류 조회가 실패하면 오류 안내를 보인다', () => {
    renderInRouter(
      <ShopPage
        products={PRODUCTS}
        categoryItems={[]}
        categoryLoad={{ error: { message: '실패' } }}
        isCategoryMenuOpen
      />,
    );

    const dialog = within(screen.getByRole('dialog', { name: '카테고리' }));
    expect(dialog.getByRole('alert')).toHaveTextContent('카테고리를 불러오지 못했어요 실패');
  });
});

describe('ShopPage 소분류 칩 줄 (ROC-232, Figma 544:3191·545:3519)', () => {
  const SUBCATEGORIES: ProductCategory[] = [
    { id: 11, name: '쿠키/비스킷' },
    { id: 12, name: '일반스낵' },
  ];

  it('ROC-232: 소분류가 있으면 분류 칩 줄 아래에 그 중분류의 소분류 칩 줄을 보여 준다(고른 소분류는 "전체" 다음 맨 앞)', () => {
    renderInRouter(
      <ShopPage
        categories={CATEGORIES}
        selectedCategoryId={1}
        subcategories={SUBCATEGORIES}
        selectedSubcategoryId={12}
        products={PRODUCTS}
      />,
    );

    const middleGroup = screen.getByRole('group', { name: '분류' });
    expect(within(middleGroup).getByRole('button', { name: '라면/면류' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    const subGroup = screen.getByRole('group', { name: '라면/면류 소분류' });
    expect(
      within(subGroup)
        .getAllByRole('button')
        .map((button) => [button.textContent, button.getAttribute('aria-pressed')]),
    ).toEqual([
      ['전체', 'false'],
      ['일반스낵', 'true'],
      ['쿠키/비스킷', 'false'],
    ]);
    // 소분류 줄은 분류 칩 줄 다음에 온다.
    expect(
      middleGroup.compareDocumentPosition(subGroup) & Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
  });

  it('ROC-232: 소분류 칩과 "전체"를 누르면 각각 소분류 id와 null을 넘긴다(중분류 칩 선택과 따로)', () => {
    const handleSelectCategory = vi.fn();
    const handleSelectSubcategory = vi.fn();
    renderInRouter(
      <ShopPage
        categories={CATEGORIES}
        selectedCategoryId={1}
        onSelectCategory={handleSelectCategory}
        subcategories={SUBCATEGORIES}
        selectedSubcategoryId={11}
        onSelectSubcategory={handleSelectSubcategory}
        products={PRODUCTS}
      />,
    );

    const subGroup = within(screen.getByRole('group', { name: '라면/면류 소분류' }));
    fireEvent.click(subGroup.getByRole('button', { name: '일반스낵' }));
    fireEvent.click(subGroup.getByRole('button', { name: '전체' }));

    expect(handleSelectSubcategory.mock.calls).toEqual([[12], [null]]);
    expect(handleSelectCategory).not.toHaveBeenCalled();
  });

  it('ROC-232: 소분류가 없거나 고른 중분류가 없으면 소분류 줄을 그리지 않는다', () => {
    const { rerender } = render(
      inRouter({ categories: CATEGORIES, selectedCategoryId: 1, products: PRODUCTS }),
    );
    expect(screen.queryByRole('group', { name: /소분류/ })).not.toBeInTheDocument();

    rerender(
      inRouter({
        categories: CATEGORIES,
        selectedCategoryId: null,
        subcategories: SUBCATEGORIES,
        products: PRODUCTS,
      }),
    );
    expect(screen.queryByRole('group', { name: /소분류/ })).not.toBeInTheDocument();
  });

  it('ROC-232: 분류 목록을 불러오는 중이거나 불러오지 못했을 때는 소분류 줄을 그리지 않는다', () => {
    const { rerender } = render(
      inRouter({
        categories: CATEGORIES,
        selectedCategoryId: 1,
        subcategories: SUBCATEGORIES,
        categoryLoad: { isLoading: true },
        products: PRODUCTS,
      }),
    );
    expect(screen.queryByRole('group', { name: /소분류/ })).not.toBeInTheDocument();

    rerender(
      inRouter({
        categories: CATEGORIES,
        selectedCategoryId: 1,
        subcategories: SUBCATEGORIES,
        categoryLoad: { error: { requestId: 'req_c' }, onRetry: () => {} },
        products: PRODUCTS,
      }),
    );
    expect(screen.queryByRole('group', { name: /소분류/ })).not.toBeInTheDocument();
  });

  it('ROC-232: 상품 수는 데스크톱에서 분류 칩 줄 오른쪽(1행)에, 소분류 줄은 그 아래 전체 너비(2행)에 둔다', () => {
    renderInRouter(
      <ShopPage
        categories={CATEGORIES}
        selectedCategoryId={1}
        subcategories={SUBCATEGORIES}
        products={PRODUCTS}
        totalCount={24}
      />,
    );

    const count = screen.getByText('상품 24개');
    expect(count).toHaveClass('xl:col-start-2', 'xl:row-start-1');
    const subSurface = screen
      .getByRole('group', { name: '라면/면류 소분류' })
      .closest('.bg-sunk') as HTMLElement;
    expect(subSurface.parentElement).toBe(count.parentElement);
    expect(subSurface).toHaveClass('xl:col-span-2', 'xl:row-start-2');
  });
});

describe('ShopPage 선택한 분류 칩 보이기 (ROC-232, 모바일 가로 스크롤)', () => {
  const scrollIntoView = vi.fn();

  beforeEach(() => {
    scrollIntoView.mockClear();
    // jsdom에는 scrollIntoView가 없다.
    Element.prototype.scrollIntoView = scrollIntoView;
  });

  afterEach(() => {
    // @ts-expect-error 테스트에서 붙인 메서드를 지운다.
    delete Element.prototype.scrollIntoView;
  });

  it('ROC-232: 선택한 중분류 칩이 가려지지 않게 그 칩을 가로로 스크롤해 보이게 한다', () => {
    renderInRouter(<ShopPage categories={CATEGORIES} selectedCategoryId={3} products={PRODUCTS} />);

    expect(scrollIntoView).toHaveBeenCalledTimes(1);
    expect(scrollIntoView.mock.contexts[0]).toBe(screen.getByRole('button', { name: '음료' }));
    expect(scrollIntoView).toHaveBeenCalledWith({ inline: 'nearest', block: 'nearest' });
  });

  it('ROC-232: "전체"가 선택된 상태에서는 스크롤하지 않고, 선택이 바뀌면 새 선택 칩으로 스크롤한다', () => {
    const { rerender } = render(
      inRouter({ categories: CATEGORIES, selectedCategoryId: null, products: PRODUCTS }),
    );
    expect(scrollIntoView).not.toHaveBeenCalled();

    rerender(inRouter({ categories: CATEGORIES, selectedCategoryId: 1, products: PRODUCTS }));
    expect(scrollIntoView).toHaveBeenCalledTimes(1);
    expect(scrollIntoView.mock.contexts[0]).toBe(screen.getByRole('button', { name: '라면/면류' }));
  });

  it('ROC-232: 분류가 늦게 도착해 선택 칩이 나중에 생겨도 그때 스크롤한다', () => {
    const { rerender } = render(
      inRouter({ categories: [], selectedCategoryId: 3, products: PRODUCTS }),
    );
    expect(scrollIntoView).not.toHaveBeenCalled();

    rerender(inRouter({ categories: CATEGORIES, selectedCategoryId: 3, products: PRODUCTS }));
    expect(scrollIntoView).toHaveBeenCalledTimes(1);
  });
});
