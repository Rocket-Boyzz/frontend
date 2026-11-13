import { act, fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { ProductCategory, ProductSummary } from '../../components/shop/productTypes';
import { renderInRouter } from '../../test/renderInRouter';
import { SHOP_CATEGORY_MOCKS } from './categoryMocks';
import { ShopPage, type ShopPageProps } from './ShopPage';
import { visibleText } from '../../test/visibleText';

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

  it('다음 페이지가 있으면 더 보기 버튼이 있고, 불러오는 중이면 자리표시를 더하며, 끝이면 버튼이 없다', () => {
    const handleLoadMore = vi.fn();
    const { rerender } = render(
      inRouter({ products: PRODUCTS, hasMore: true, onLoadMore: handleLoadMore }),
    );
    fireEvent.click(screen.getByRole('button', { name: '상품 더 보기' }));
    expect(handleLoadMore).toHaveBeenCalledTimes(1);

    rerender(inRouter({ products: PRODUCTS, hasMore: true, isLoadingMore: true }));
    expect(screen.getByRole('status')).toHaveTextContent('상품을 더 불러오는 중');

    rerender(inRouter({ products: PRODUCTS, hasMore: false }));
    expect(screen.queryByRole('button', { name: '상품 더 보기' })).not.toBeInTheDocument();
  });

  // TC 시나리오 없음: ROC-273 — 상품 더 보기를 누른 뒤에도 포커스가 버튼에 남고, 결과를 알림 영역으로 알린다(WCAG 2.4.3·4.1.3)
  it('ROC-273: 불러오는 동안에도 더 보기 버튼을 유지하고(aria-disabled·aria-busy) 포커스를 잃지 않으며 다시 눌러도 요청하지 않는다', () => {
    const handleLoadMore = vi.fn();
    const { rerender } = render(
      inRouter({ products: PRODUCTS, hasMore: true, onLoadMore: handleLoadMore }),
    );
    const button = screen.getByRole('button', { name: '상품 더 보기' });
    button.focus();
    fireEvent.click(button);
    expect(handleLoadMore).toHaveBeenCalledTimes(1);

    rerender(
      inRouter({
        products: PRODUCTS,
        hasMore: true,
        isLoadingMore: true,
        onLoadMore: handleLoadMore,
      }),
    );
    const sameButton = screen.getByRole('button', { name: '상품 더 보기' });
    expect(sameButton).toBe(button);
    expect(sameButton).toHaveFocus();
    expect(sameButton).toHaveAttribute('aria-disabled', 'true');
    expect(sameButton).toHaveAttribute('aria-busy', 'true');
    fireEvent.click(sameButton);
    expect(handleLoadMore).toHaveBeenCalledTimes(1);
  });

  it('ROC-273: 알림 영역(status)은 처음부터 비어 있는 채로 그려 두고, 불러오는 중 → "N개 더 불러왔어요"로 문구만 바꾼다', () => {
    const more: ProductSummary[] = [
      {
        id: 'p-3',
        name: '크림 파스타',
        price: 5200,
        unitLabel: '1인분',
        imageUrl: '',
        categoryId: 1,
      },
      { id: 'p-4', name: '꿀 땅콩', price: 3000, unitLabel: '200g', imageUrl: '', categoryId: 1 },
      {
        id: 'p-5',
        name: '토마토 수프',
        price: 2800,
        unitLabel: '300g',
        imageUrl: '',
        categoryId: 1,
      },
    ];
    const { rerender } = render(inRouter({ products: PRODUCTS, hasMore: true }));
    const status = screen.getByRole('status');
    expect(status).toBeEmptyDOMElement();

    rerender(inRouter({ products: PRODUCTS, hasMore: true, isLoadingMore: true }));
    expect(screen.getByRole('status')).toBe(status);
    expect(status).toHaveTextContent('상품을 더 불러오는 중');

    rerender(inRouter({ products: [...PRODUCTS, ...more], hasMore: true }));
    expect(screen.getByRole('status')).toBe(status);
    expect(status).toHaveTextContent('3개 더 불러왔어요');
  });

  it('ROC-273: 마지막 쪽을 불러와 더 보기 버튼이 사라지면 새로 붙은 첫 상품으로 포커스를 옮긴다', () => {
    const more: ProductSummary[] = [
      {
        id: 'p-3',
        name: '크림 파스타',
        price: 5200,
        unitLabel: '1인분',
        imageUrl: '',
        categoryId: 1,
      },
    ];
    const { rerender } = render(
      inRouter({ products: PRODUCTS, hasMore: true, onLoadMore: () => {} }),
    );
    const button = screen.getByRole('button', { name: '상품 더 보기' });
    button.focus();
    fireEvent.click(button);
    rerender(
      inRouter({ products: PRODUCTS, hasMore: true, isLoadingMore: true, onLoadMore: () => {} }),
    );
    rerender(inRouter({ products: [...PRODUCTS, ...more], hasMore: false }));

    expect(screen.queryByRole('button', { name: '상품 더 보기' })).not.toBeInTheDocument();
    expect(screen.getByRole('link', { name: /크림 파스타/ })).toHaveFocus();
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

    // 상품 목록의 "더 보기" 알림 영역(비어 있음)도 status라 문구로 찾는다.
    expect(screen.getAllByRole('status').map((status) => status.textContent)).toContain(
      '분류를 불러오는 중',
    );
    const group = screen.getByRole('group', { name: '분류' });
    expect(within(group).getByRole('button', { name: '전체' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /불향 마라 비빔면/ })).toBeInTheDocument();
  });

  it('ROC-36: 분류 칩이 이미 있으면 불러오는 중 상태가 아니어서 자리표시를 그리지 않는다', () => {
    renderInRouter(
      <ShopPage categories={CATEGORIES} products={PRODUCTS} categoryLoad={{ isLoading: false }} />,
    );

    // 분류 자리표시 알림은 없고, 상품 목록의 "더 보기" 알림 영역만 비어 있는 채로 있다.
    expect(screen.getAllByRole('status').map((status) => status.textContent)).toEqual(['']);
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

describe('ShopPage 소분류 패널 (ROC-232, Figma 544:3191·545:3295·545:3519·545:3605)', () => {
  const SUBCATEGORIES: ProductCategory[] = [
    { id: 11, name: '쿠키/비스킷' },
    { id: 12, name: '일반스낵' },
    { id: 13, name: '파이/케익' },
  ];

  function renderPanelPage(props: Partial<ShopPageProps> = {}) {
    const onSelectCategory = vi.fn();
    const onSelectSubcategory = vi.fn();
    const view = renderInRouter(
      <ShopPage
        categories={CATEGORIES}
        selectedCategoryId={1}
        subcategories={SUBCATEGORIES}
        onSelectCategory={onSelectCategory}
        onSelectSubcategory={onSelectSubcategory}
        products={PRODUCTS}
        {...props}
      />,
    );
    return { ...view, onSelectCategory, onSelectSubcategory };
  }

  // 선택한 중분류 칩(패널을 여닫는 버튼). 소분류가 있으면 이름 끝에 소분류가 붙는다.
  function trigger(name: string | RegExp = '라면/면류') {
    return within(screen.getByRole('group', { name: '분류' })).getByRole('button', { name });
  }

  function panel() {
    return screen.queryByRole('group', { name: '라면/면류 소분류' });
  }

  function pressedPanelChips() {
    return within(panel() as HTMLElement)
      .getAllByRole('button', { pressed: true })
      .map((button) => button.textContent);
  }

  function panelChipNames() {
    return within(panel() as HTMLElement)
      .getAllByRole('button')
      .map((button) => button.textContent);
  }

  describe('선택한 중분류 칩 글자', () => {
    it('ROC-232: 소분류를 골랐으면 "중분류 › 소분류 ▾"로 쓰고, 접근성 이름은 보이는 글자(› ▾ 제외) "중분류 소분류"다(aria-label로 덮지 않는다)', () => {
      renderPanelPage({ selectedSubcategoryId: 11 });

      const chip = trigger('라면/면류 쿠키/비스킷');
      expect(chip).toHaveAttribute('aria-pressed', 'true');
      expect(chip).toHaveAttribute('aria-expanded', 'false');
      expect(chip).not.toHaveAttribute('aria-haspopup');
      expect(chip).not.toHaveAttribute('aria-label');
      expect(visibleText(chip)).toBe('라면/면류 › 쿠키/비스킷 ▾');
      expect(chip.querySelector('[data-icon]')).not.toBeNull();
    });

    it('ROC-232: 소분류를 고르지 않았으면 중분류 이름만 쓰고 ▾를 붙인다', () => {
      renderPanelPage();

      const chip = trigger('라면/면류');
      expect(visibleText(chip)).toBe('라면/면류 ▾');
      expect(chip).toHaveAttribute('aria-expanded', 'false');
    });

    it('ROC-232: 고른 소분류가 소분류 목록에 없으면(준비 중 소분류) 칩에는 중분류 이름만 쓰고 패널에서는 중분류 칩이 선택 상태다', () => {
      renderPanelPage({ selectedSubcategoryId: 99999 });

      const chip = trigger('라면/면류');
      expect(visibleText(chip)).toBe('라면/면류 ▾');
      fireEvent.click(chip, { detail: 1 });
      expect(pressedPanelChips()).toEqual(['라면/면류']);
    });

    it('ROC-232: 화살표는 선택한 칩에만 두고, 다른 중분류 칩과 "전체"에는 없다', () => {
      renderPanelPage();

      const chips = within(screen.getByRole('group', { name: '분류' }));
      expect(chips.getByRole('button', { name: '음료' })).toHaveTextContent(/^음료$/);
      expect(chips.getByRole('button', { name: '전체' })).toHaveTextContent(/^전체$/);
      expect(chips.getByRole('button', { name: '음료' })).not.toHaveAttribute('aria-expanded');
    });

    it('ROC-232: 소분류가 없는 중분류, 중분류를 고르지 않은 경우는 화살표도 패널도 없고 선택한 칩은 지금처럼 누르면 이동한다', () => {
      const { onSelectCategory, rerender } = renderPanelPage({ subcategories: [] });

      const chip = trigger('라면/면류');
      expect(chip).toHaveTextContent(/^라면\/면류$/);
      expect(chip).not.toHaveAttribute('aria-expanded');
      fireEvent.click(chip, { detail: 1 });
      expect(onSelectCategory).toHaveBeenCalledWith(1);
      expect(panel()).not.toBeInTheDocument();

      rerender(
        inRouter({
          categories: CATEGORIES,
          selectedCategoryId: null,
          subcategories: SUBCATEGORIES,
          products: PRODUCTS,
        }),
      );
      expect(document.querySelector('.size-4[data-icon="chevDown"]')).toBeNull();
    });

    it('ROC-232: 분류를 불러오는 중이거나 불러오지 못했을 때는 화살표와 패널을 두지 않는다', () => {
      const { rerender } = renderPanelPage({ categoryLoad: { isLoading: true } });
      expect(document.querySelector('.size-4[data-icon="chevDown"]')).toBeNull();
      expect(panel()).not.toBeInTheDocument();

      rerender(
        inRouter({
          categories: CATEGORIES,
          selectedCategoryId: 1,
          subcategories: SUBCATEGORIES,
          categoryLoad: { error: { requestId: 'req_c' }, onRetry: () => {} },
          products: PRODUCTS,
          isSubcategoryPanelDefaultOpen: true,
        }),
      );
      expect(document.querySelector('.size-4[data-icon="chevDown"]')).toBeNull();
      expect(panel()).not.toBeInTheDocument();
    });

    it('ROC-232: 선택하지 않은 중분류 칩은 누르면 바로 그 중분류로 이동하고 패널은 없다', () => {
      const { onSelectCategory } = renderPanelPage();

      fireEvent.click(
        within(screen.getByRole('group', { name: '분류' })).getByRole('button', { name: '음료' }),
        { detail: 1 },
      );

      expect(onSelectCategory).toHaveBeenCalledWith(3);
      expect(panel()).not.toBeInTheDocument();
    });
  });

  describe('누름(클릭·탭·키보드)으로 열고 닫기', () => {
    it('ROC-232: 선택한 칩을 누르면 패널이 열리고 ▴로 바뀌며, 다시 누르면 닫힌다. 이동하지 않는다', () => {
      const { onSelectCategory } = renderPanelPage({ selectedSubcategoryId: 11 });

      expect(panel()).not.toBeInTheDocument();
      fireEvent.click(trigger(/라면\/면류/), { detail: 1 });

      const group = panel() as HTMLElement;
      expect(group).toBeInTheDocument();
      const chip = trigger(/라면\/면류/);
      expect(chip).toHaveAttribute('aria-expanded', 'true');
      expect(chip).toHaveAttribute('aria-controls', group.id);
      expect(visibleText(chip)).toContain('▴');
      expect(onSelectCategory).not.toHaveBeenCalled();

      fireEvent.click(chip, { detail: 1 });
      expect(panel()).not.toBeInTheDocument();
      expect(trigger(/라면\/면류/)).toHaveAttribute('aria-expanded', 'false');
      expect(visibleText(trigger(/라면\/면류/))).toContain('▾');
    });

    it('ROC-232: 키보드(Enter·Space)로 열면 패널의 첫 칩(중분류 칩)으로 포커스가 가고, 마우스·탭으로 열면 포커스를 옮기지 않는다', () => {
      renderPanelPage({ selectedSubcategoryId: 12 });

      // 키보드 누름의 click은 detail이 0이다.
      fireEvent.click(trigger(/라면\/면류/), { detail: 0 });
      expect(
        within(panel() as HTMLElement).getByRole('button', { name: '라면/면류 전체' }),
      ).toHaveFocus();

      fireEvent.click(trigger(/라면\/면류/), { detail: 1 });
      expect(panel()).not.toBeInTheDocument();
      trigger(/라면\/면류/).blur();
      fireEvent.click(trigger(/라면\/면류/), { detail: 1 });
      expect(panel()).toBeInTheDocument();
      expect(document.body).toHaveFocus();
    });

    it('ROC-232: Esc를 누르면 패널이 닫히고 포커스가 선택한 칩으로 돌아온다', () => {
      renderPanelPage({ selectedSubcategoryId: 12 });
      fireEvent.click(trigger(/라면\/면류/), { detail: 0 });
      expect(
        within(panel() as HTMLElement).getByRole('button', { name: '라면/면류 전체' }),
      ).toHaveFocus();

      fireEvent.keyDown(document.activeElement as Element, { key: 'Escape' });

      expect(panel()).not.toBeInTheDocument();
      expect(trigger(/라면\/면류/)).toHaveFocus();
      expect(trigger(/라면\/면류/)).toHaveAttribute('aria-expanded', 'false');
    });

    it('ROC-232: 포커스가 칩·패널 밖으로 나가면 닫히고, 칩과 패널 사이를 오가는 포커스·포커스 없는 빈 곳 누름(relatedTarget 없음)은 닫지 않는다', () => {
      renderPanelPage({ selectedSubcategoryId: 12 });
      fireEvent.click(trigger(/라면\/면류/), { detail: 0 });
      const first = within(panel() as HTMLElement).getByRole('button', { name: '라면/면류 전체' });
      const outside = screen.getByRole('link', { name: /불향 마라 비빔면/ });

      fireEvent.focusOut(first, { relatedTarget: trigger(/라면\/면류/) });
      fireEvent.focusOut(trigger(/라면\/면류/), { relatedTarget: first });
      fireEvent.focusOut(first, { relatedTarget: null });
      expect(panel()).toBeInTheDocument();

      fireEvent.focusOut(first, { relatedTarget: outside });
      expect(panel()).not.toBeInTheDocument();
    });

    it('ROC-232: 선택한 칩에서 포커스가 다른 칩으로 나가도 닫힌다(마우스로 열어 둔 경우 포함)', () => {
      renderPanelPage();
      fireEvent.click(trigger(), { detail: 1 });

      fireEvent.focusOut(trigger(), {
        relatedTarget: within(screen.getByRole('group', { name: '분류' })).getByRole('button', {
          name: '음료',
        }),
      });

      expect(panel()).not.toBeInTheDocument();
    });

    it('ROC-232: 패널 첫 칩에서 Shift+Tab은 선택한 칩으로 돌아가고(패널은 열린 채), 마지막 칩에서 Tab은 선택한 칩 다음 칩으로 가며 패널을 닫는다', () => {
      renderPanelPage();
      fireEvent.click(trigger(), { detail: 0 });
      const buttons = within(panel() as HTMLElement).getAllByRole('button');

      buttons[0].focus();
      fireEvent.keyDown(buttons[0], { key: 'Tab', shiftKey: true });
      expect(trigger()).toHaveFocus();
      expect(panel()).toBeInTheDocument();

      buttons.at(-1)?.focus();
      fireEvent.keyDown(buttons.at(-1) as Element, { key: 'Tab' });
      expect(
        within(screen.getByRole('group', { name: '분류' })).getByRole('button', { name: '음료' }),
      ).toHaveFocus();
      expect(panel()).not.toBeInTheDocument();

      // 중간 칩의 Tab·첫 칩의 일반 Tab은 브라우저 기본 이동에 맡긴다.
      fireEvent.click(trigger(), { detail: 0 });
      const again = within(panel() as HTMLElement).getAllByRole('button');
      fireEvent.keyDown(again[0], { key: 'Tab' });
      expect(panel()).toBeInTheDocument();
    });

    it('ROC-232: 열어 둔 채 다른 중분류로 갔다 돌아와도 패널이 저절로 열려 있지 않다', () => {
      const { rerender } = renderPanelPage();
      fireEvent.click(trigger(), { detail: 1 });
      expect(panel()).toBeInTheDocument();

      rerender(
        inRouter({
          categories: CATEGORIES,
          selectedCategoryId: 3,
          subcategories: SUBCATEGORIES,
          products: PRODUCTS,
        }),
      );
      rerender(
        inRouter({
          categories: CATEGORIES,
          selectedCategoryId: 1,
          subcategories: SUBCATEGORIES,
          products: PRODUCTS,
        }),
      );

      expect(panel()).not.toBeInTheDocument();
      expect(trigger()).toHaveAttribute('aria-expanded', 'false');
    });

    it('ROC-232: 패널 바깥을 누르면 닫히고, 패널 안이나 선택한 칩을 누를 때는 이 규칙으로 닫히지 않는다', () => {
      renderPanelPage();
      fireEvent.click(trigger(), { detail: 1 });

      fireEvent.pointerDown(
        within(panel() as HTMLElement).getByRole('button', { name: '일반스낵' }),
      );
      expect(panel()).toBeInTheDocument();
      fireEvent.pointerDown(trigger());
      expect(panel()).toBeInTheDocument();

      fireEvent.pointerDown(screen.getByRole('heading', { level: 1, name: '장보기' }));
      expect(panel()).not.toBeInTheDocument();
    });

    it('ROC-232: 선택한 중분류가 바뀌면 열려 있던 패널은 닫힌다', () => {
      const { rerender } = renderPanelPage();
      fireEvent.click(trigger(), { detail: 1 });
      expect(panel()).toBeInTheDocument();

      rerender(
        inRouter({
          categories: CATEGORIES,
          selectedCategoryId: 3,
          subcategories: SUBCATEGORIES,
          products: PRODUCTS,
        }),
      );
      expect(screen.queryByRole('group', { name: /소분류/ })).not.toBeInTheDocument();
    });
  });

  describe('데스크톱 hover', () => {
    beforeEach(() => {
      vi.useFakeTimers();
    });

    afterEach(() => {
      vi.useRealTimers();
    });

    function advance(ms: number) {
      act(() => {
        vi.advanceTimersByTime(ms);
      });
    }

    it('ROC-232: 선택한 칩에 마우스를 올리면 패널이 열리고, 칩과 패널 밖으로 나가면 닫힌다', () => {
      renderPanelPage();

      fireEvent.pointerEnter(trigger(), { pointerType: 'mouse' });
      expect(panel()).toBeInTheDocument();

      fireEvent.pointerLeave(trigger(), { pointerType: 'mouse' });
      advance(300);
      expect(panel()).not.toBeInTheDocument();
    });

    it('ROC-232: 칩에서 패널로 옮겨 가는 동안(칩 밖으로 나간 뒤 지연 안에 패널로 들어오면) 닫히지 않고, 패널 밖으로 나가면 닫힌다', () => {
      renderPanelPage();
      fireEvent.pointerEnter(trigger(), { pointerType: 'mouse' });

      fireEvent.pointerLeave(trigger(), { pointerType: 'mouse' });
      advance(50);
      fireEvent.pointerEnter(panel() as HTMLElement, { pointerType: 'mouse' });
      advance(500);
      expect(panel()).toBeInTheDocument();

      fireEvent.pointerLeave(panel() as HTMLElement, { pointerType: 'mouse' });
      advance(50);
      expect(panel()).toBeInTheDocument();
      advance(300);
      expect(panel()).not.toBeInTheDocument();
    });

    it('ROC-232: hover로 열린 칩을 처음 클릭하면 닫지 않고 고정한다. 고정되면 마우스가 나가도 열려 있고, 칩을 다시 클릭하면 닫힌다', () => {
      renderPanelPage();

      fireEvent.pointerEnter(trigger(), { pointerType: 'mouse' });
      expect(panel()).toBeInTheDocument();

      fireEvent.click(trigger(), { detail: 1 });
      expect(panel()).toBeInTheDocument();
      expect(trigger()).toHaveAttribute('aria-expanded', 'true');

      fireEvent.pointerLeave(trigger(), { pointerType: 'mouse' });
      advance(500);
      expect(panel()).toBeInTheDocument();
      fireEvent.pointerEnter(panel() as HTMLElement, { pointerType: 'mouse' });
      fireEvent.pointerLeave(panel() as HTMLElement, { pointerType: 'mouse' });
      advance(500);
      expect(panel()).toBeInTheDocument();

      fireEvent.click(trigger(), { detail: 1 });
      expect(panel()).not.toBeInTheDocument();
    });

    it('ROC-232: 고정된 패널도 바깥 누름과 Esc, 포커스 이탈로 닫히고, 닫은 뒤 다시 hover하면 고정 없이 hover 규칙으로 열린다', () => {
      renderPanelPage();
      fireEvent.pointerEnter(trigger(), { pointerType: 'mouse' });
      fireEvent.click(trigger(), { detail: 1 });

      fireEvent.pointerDown(screen.getByRole('heading', { level: 1, name: '장보기' }));
      expect(panel()).not.toBeInTheDocument();

      // 다시 hover하면 고정되지 않은 hover 상태라 마우스가 나가면 닫힌다.
      fireEvent.pointerEnter(trigger(), { pointerType: 'mouse' });
      fireEvent.pointerLeave(trigger(), { pointerType: 'mouse' });
      advance(300);
      expect(panel()).not.toBeInTheDocument();

      fireEvent.pointerEnter(trigger(), { pointerType: 'mouse' });
      fireEvent.click(trigger(), { detail: 1 });
      fireEvent.keyDown(document.body, { key: 'Escape' });
      expect(panel()).not.toBeInTheDocument();

      fireEvent.pointerEnter(trigger(), { pointerType: 'mouse' });
      fireEvent.click(trigger(), { detail: 1 });
      fireEvent.focusOut(trigger(), {
        relatedTarget: screen.getByRole('link', { name: /불향 마라 비빔면/ }),
      });
      expect(panel()).not.toBeInTheDocument();
    });

    it('ROC-232: 터치(탭)로는 hover 열기가 일어나지 않고 누름으로만 연다', () => {
      renderPanelPage();

      fireEvent.pointerEnter(trigger(), { pointerType: 'touch' });
      expect(panel()).not.toBeInTheDocument();

      fireEvent.click(trigger(), { detail: 1 });
      expect(panel()).toBeInTheDocument();
      fireEvent.pointerLeave(trigger(), { pointerType: 'touch' });
      advance(500);
      expect(panel()).toBeInTheDocument();
    });

    it('ROC-232: 선택하지 않은 중분류 칩에 마우스를 올려도 패널은 열리지 않는다', () => {
      renderPanelPage();

      fireEvent.pointerEnter(
        within(screen.getByRole('group', { name: '분류' })).getByRole('button', { name: '음료' }),
        { pointerType: 'mouse' },
      );
      expect(panel()).not.toBeInTheDocument();
    });
  });

  describe('패널 안', () => {
    it('ROC-232: 첫 칩은 중분류 이름 칩, 그다음 고른 소분류, 나머지 소분류 순서이고 모두 줄바꿈해 보여 준다(개수 제한·더보기 없음)', () => {
      const many = Array.from({ length: 19 }, (_, index) => ({
        id: 100 + index,
        name: `소분류${index + 1}`,
      }));
      renderPanelPage({ subcategories: many, selectedSubcategoryId: 105 });
      fireEvent.click(trigger(/라면\/면류/), { detail: 1 });

      const names = panelChipNames();
      expect(names).toHaveLength(20);
      expect(names.slice(0, 4)).toEqual(['라면/면류', '소분류6', '소분류1', '소분류2']);
      const group = within(panel() as HTMLElement);
      expect(group.getByRole('button', { name: '소분류6' })).toHaveAttribute(
        'aria-pressed',
        'true',
      );
      expect(group.getByRole('button', { name: '소분류6' })).toHaveClass(
        'bg-tint',
        'text-primary-ink',
      );
      expect(group.getByRole('button', { name: '소분류1' })).toHaveAttribute(
        'aria-pressed',
        'false',
      );
      expect(group.getByRole('button', { name: '소분류1' })).toHaveClass('bg-surface');
      // 소분류를 고르면 그 소분류만 선택 상태이고 중분류 칩은 일반 상태다.
      expect(pressedPanelChips()).toEqual(['소분류6']);
      expect(group.getByRole('button', { name: '라면/면류 전체' })).toHaveAttribute(
        'aria-pressed',
        'false',
      );
      expect(group.getByRole('button', { name: '라면/면류 전체' })).toHaveClass('bg-surface');
      expect(screen.queryByRole('button', { name: /더보기|접기/ })).not.toBeInTheDocument();
    });

    it('ROC-232: 소분류를 고르지 않았으면 중분류 칩이 tint 선택 상태이고 소분류는 원래 순서다', () => {
      renderPanelPage();
      fireEvent.click(trigger(), { detail: 1 });

      expect(panelChipNames()).toEqual(['라면/면류', '쿠키/비스킷', '일반스낵', '파이/케익']);
      expect(pressedPanelChips()).toEqual(['라면/면류']);
      expect(
        within(panel() as HTMLElement).getByRole('button', { name: '라면/면류 전체' }),
      ).toHaveClass('bg-tint', 'text-primary-ink');
    });

    it('ROC-232: 첫 칩은 화면 글자가 중분류 이름뿐이고 스크린리더에는 "중분류 전체"로 읽힌다', () => {
      renderPanelPage();
      fireEvent.click(trigger(), { detail: 1 });

      const first = within(panel() as HTMLElement).getAllByRole('button')[0];
      expect(first).toHaveTextContent(/^라면\/면류$/);
      expect(first).toHaveAttribute('aria-label', '라면/면류 전체');
    });

    it('ROC-232: 중분류 칩을 누르면 그 중분류 id로 이동하고(소분류 선택은 부르지 않는다) 패널이 닫히며 포커스가 선택한 칩으로 돌아온다', () => {
      const { onSelectCategory, onSelectSubcategory } = renderPanelPage({
        selectedSubcategoryId: 12,
      });
      fireEvent.click(trigger(/라면\/면류/), { detail: 1 });

      fireEvent.click(
        within(panel() as HTMLElement).getByRole('button', { name: '라면/면류 전체' }),
      );

      expect(onSelectCategory).toHaveBeenCalledTimes(1);
      expect(onSelectCategory).toHaveBeenCalledWith(1);
      expect(onSelectSubcategory).not.toHaveBeenCalled();
      expect(panel()).not.toBeInTheDocument();
      expect(trigger(/라면\/면류/)).toHaveFocus();
    });

    it('ROC-232: 소분류 칩을 누르면 그 id를 넘기고 패널이 닫히며 포커스가 선택한 칩으로 돌아온다', () => {
      const { onSelectSubcategory, onSelectCategory } = renderPanelPage();
      fireEvent.click(trigger(), { detail: 1 });

      fireEvent.click(within(panel() as HTMLElement).getByRole('button', { name: '파이/케익' }));

      expect(onSelectSubcategory).toHaveBeenCalledWith(13);
      expect(onSelectCategory).not.toHaveBeenCalled();
      expect(panel()).not.toBeInTheDocument();
      expect(trigger()).toHaveFocus();
    });

    it('ROC-232: 패널은 상품 목록 위에 겹쳐 뜬다(칩 줄 아래 8 간격, 콘텐츠 폭, 메가 메뉴와 같은 그림자·바탕·테두리·모서리)', () => {
      renderPanelPage({ selectedSubcategoryId: 11 });
      fireEvent.click(trigger(/라면\/면류/), { detail: 1 });

      const group = panel() as HTMLElement;
      expect(group).toHaveClass(
        'absolute',
        'inset-x-0',
        'top-full',
        'mt-2',
        'z-20',
        'shadow-modal',
        'bg-surface',
        'border',
        'border-line3',
        'rounded-md',
        'p-4',
        'gap-2',
        'flex-wrap',
      );
      // 패널은 분류 칩 줄·상품 수를 감싼 relative 칸의 직계 자식이라 레이아웃을 밀지 않는다.
      expect(group.parentElement).toHaveClass('relative');
      expect(screen.getByRole('group', { name: '분류' }).parentElement?.parentElement).toBe(
        group.parentElement,
      );
    });

    it('ROC-232: 패널을 처음부터 열어 그리는 미리보기 옵션이 있다', () => {
      renderPanelPage({ isSubcategoryPanelDefaultOpen: true });

      expect(panel()).toBeInTheDocument();
      expect(trigger()).toHaveAttribute('aria-expanded', 'true');
    });
  });
});

describe('ShopPage 선택한 분류 칩 보이기 (ROC-232, 모바일 가로 스크롤)', () => {
  const scrollTo = vi.fn();
  const scrollIntoView = vi.fn();
  // 줄은 화면 0~390이고 가로로 넘친다(scrollWidth 700 > clientWidth 390). 선택 칩 위치는 케이스마다 정한다.
  let selectedChipRect = { left: 300, right: 380 };
  let scrollLeft = 0;

  beforeEach(() => {
    scrollTo.mockClear();
    scrollIntoView.mockClear();
    selectedChipRect = { left: 300, right: 380 };
    scrollLeft = 0;
    // jsdom에는 Element.scrollTo·scrollIntoView가 없다.
    Element.prototype.scrollTo = scrollTo;
    Element.prototype.scrollIntoView = scrollIntoView;
    vi.spyOn(HTMLElement.prototype, 'scrollWidth', 'get').mockReturnValue(700);
    vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockReturnValue(390);
    vi.spyOn(HTMLElement.prototype, 'scrollLeft', 'get').mockImplementation(() => scrollLeft);
    vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(function (
      this: HTMLElement,
    ) {
      const isSelectedChip =
        this.tagName === 'BUTTON' && this.getAttribute('aria-pressed') === 'true';
      const { left, right } = isSelectedChip ? selectedChipRect : { left: 0, right: 390 };
      return { left, right, width: right - left } as DOMRect;
    });
  });

  afterEach(() => {
    vi.restoreAllMocks();
    // @ts-expect-error 테스트에서 붙인 메서드를 지운다.
    delete Element.prototype.scrollTo;
    // @ts-expect-error 테스트에서 붙인 메서드를 지운다.
    delete Element.prototype.scrollIntoView;
  });

  it('ROC-232: 오른쪽에서 잘린 선택 칩은 줄 오른쪽 끝에서 16px 안쪽에 오도록 줄만 가로로 스크롤한다(페이지는 움직이지 않는다)', () => {
    renderInRouter(<ShopPage categories={CATEGORIES} selectedCategoryId={3} products={PRODUCTS} />);

    // 칩 오른쪽 380 > 390 - 16 = 374 이므로 6px 더 간다.
    expect(scrollTo).toHaveBeenCalledTimes(1);
    expect(scrollTo).toHaveBeenCalledWith({ left: 6 });
    // 스크롤하는 것은 분류 칩 줄(칩 묶음의 부모)이고, 페이지를 움직이는 scrollIntoView는 쓰지 않는다.
    expect(scrollTo.mock.contexts[0]).toBe(
      screen.getByRole('group', { name: '분류' }).parentElement,
    );
    expect(scrollIntoView).not.toHaveBeenCalled();
  });

  it('ROC-232: 왼쪽에서 잘린 선택 칩은 왼쪽으로 스크롤하고, 이미 보이면 스크롤하지 않는다', () => {
    scrollLeft = 100;
    selectedChipRect = { left: -20, right: 60 };
    const { unmount } = render(
      inRouter({ categories: CATEGORIES, selectedCategoryId: 3, products: PRODUCTS }),
    );
    // 줄 왼쪽 0 + 16 - (-20) = 36px 덜 간다.
    expect(scrollTo).toHaveBeenCalledWith({ left: 64 });
    unmount();

    scrollTo.mockClear();
    selectedChipRect = { left: 100, right: 180 };
    render(inRouter({ categories: CATEGORIES, selectedCategoryId: 3, products: PRODUCTS }));
    expect(scrollTo).not.toHaveBeenCalled();
  });

  it('ROC-232: 줄이 넘치지 않는 데스크톱 너비에서는 스크롤하지 않는다', () => {
    vi.spyOn(HTMLElement.prototype, 'scrollWidth', 'get').mockReturnValue(390);
    renderInRouter(<ShopPage categories={CATEGORIES} selectedCategoryId={3} products={PRODUCTS} />);

    expect(scrollTo).not.toHaveBeenCalled();
  });

  it('ROC-232: 소분류를 골라 칩 글자가 길어지면 다시 스크롤한다', () => {
    const subcategories = [{ id: 11, name: '쿠키/비스킷' }];
    const { rerender } = render(
      inRouter({
        categories: CATEGORIES,
        selectedCategoryId: 3,
        subcategories,
        products: PRODUCTS,
      }),
    );
    expect(scrollTo).toHaveBeenCalledTimes(1);

    rerender(
      inRouter({
        categories: CATEGORIES,
        selectedCategoryId: 3,
        subcategories,
        selectedSubcategoryId: 11,
        products: PRODUCTS,
      }),
    );
    expect(scrollTo).toHaveBeenCalledTimes(2);
  });

  it('ROC-232: "전체"가 선택된 상태에서는 스크롤하지 않고, 선택이 바뀌면 새 선택 칩으로 스크롤한다', () => {
    const { rerender } = render(
      inRouter({ categories: CATEGORIES, selectedCategoryId: null, products: PRODUCTS }),
    );
    expect(scrollTo).not.toHaveBeenCalled();

    rerender(inRouter({ categories: CATEGORIES, selectedCategoryId: 1, products: PRODUCTS }));
    expect(scrollTo).toHaveBeenCalledTimes(1);
  });

  it('ROC-232: 분류가 늦게 도착해 선택 칩이 나중에 생겨도 그때 스크롤한다', () => {
    const { rerender } = render(
      inRouter({ categories: [], selectedCategoryId: 3, products: PRODUCTS }),
    );
    expect(scrollTo).not.toHaveBeenCalled();

    rerender(inRouter({ categories: CATEGORIES, selectedCategoryId: 3, products: PRODUCTS }));
    expect(scrollTo).toHaveBeenCalledTimes(1);
  });
});
