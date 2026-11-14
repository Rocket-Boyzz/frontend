import { act, fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { SHOP_CATEGORY_MOCKS } from '../../pages/shop/categoryMocks';
import { renderInRouter } from '../../test/renderInRouter';
import { ConsumerHeader, type ConsumerHeaderProps } from './ConsumerHeader';

function renderHeader(props: ConsumerHeaderProps = {}) {
  return renderInRouter(<ConsumerHeader {...props} />);
}

function searchInput() {
  return screen.getByRole('textbox', { name: '상품 검색' });
}

function submitSearch(keyword: string) {
  fireEvent.change(searchInput(), { target: { value: keyword } });
  fireEvent.submit(screen.getByRole('search'));
}

describe('ConsumerHeader 검색창 (ROC-35, Figma Header/Consumer 93:52·97:252)', () => {
  it('ROC-35: 검색어를 제출하면 앞뒤 공백을 지운 검색어를 넘긴다(Enter·검색 버튼 모두 폼 제출)', () => {
    const handleSubmit = vi.fn();
    renderHeader({ onSearchSubmit: handleSubmit });

    submitSearch('  트러플 라면 ');

    expect(handleSubmit).toHaveBeenCalledExactlyOnceWith('트러플 라면');
  });

  it('ROC-35: 검색창은 서버 한도에 맞춰 검색어를 50자까지만 입력받는다', () => {
    renderHeader();

    expect(searchInput()).toHaveAttribute('maxLength', '50');
  });

  it('ROC-35: 빈 검색어(공백만 포함)는 검색하지 않고 입력칸을 비운 채 포커스를 둔다', () => {
    const handleSubmit = vi.fn();
    renderHeader({ onSearchSubmit: handleSubmit });

    submitSearch('   ');

    expect(handleSubmit).not.toHaveBeenCalled();
    expect(searchInput()).toHaveValue('');
    expect(searchInput()).toHaveFocus();
  });

  it('ROC-35: 지금 검색어가 있으면 입력칸에 채워 보여 주고, 검색어가 바뀌면 새 검색어로 바꾼다(Figma 97:252)', () => {
    const { rerender } = render(
      <MemoryRouter>
        <ConsumerHeader searchKeyword="트러플 라면" />
      </MemoryRouter>,
    );
    expect(searchInput()).toHaveValue('트러플 라면');

    fireEvent.change(searchInput(), { target: { value: '입력 중인 글자' } });
    rerender(
      <MemoryRouter>
        <ConsumerHeader searchKeyword="비빔면" />
      </MemoryRouter>,
    );

    expect(searchInput()).toHaveValue('비빔면');
  });
});

describe('ConsumerHeader 카테고리 메뉴 (ROC-35)', () => {
  it('ROC-35: 카테고리 버튼에 마우스를 올리면 넘긴 분류로 3단 메뉴가 펼쳐진다', () => {
    renderHeader({ categories: SHOP_CATEGORY_MOCKS.items });

    // 모바일 헤더에도 같은 이름의 버튼이 있다. 데스크톱 헤더가 앞에 온다.
    const [desktopButton] = screen.getAllByRole('button', { name: '카테고리' });
    fireEvent.mouseEnter(desktopButton);

    const menu = within(screen.getByRole('navigation', { name: '전체 카테고리' }));
    expect(menu.getByRole('link', { name: /스낵\/과자/ })).toHaveAttribute(
      'href',
      '/shop?categoryId=3',
    );
  });
});

describe('ConsumerHeader 모바일 검색 (ROC-35, Figma 모바일 검색 390)', () => {
  function searchIcon() {
    return screen.getByRole('button', { name: '상품 검색' });
  }

  it('ROC-35: 모바일 헤더의 검색 아이콘을 누르면 검색 전체 화면이 열리고, 검색어를 제출하면 넘기고 닫힌다', () => {
    const handleSubmit = vi.fn();
    renderHeader({ onSearchSubmit: handleSubmit });
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();

    fireEvent.click(searchIcon());
    const dialog = within(screen.getByRole('dialog', { name: '상품 검색' }));
    fireEvent.change(dialog.getByRole('textbox', { name: '상품 검색' }), {
      target: { value: ' 비빔면 ' },
    });
    fireEvent.submit(dialog.getByRole('search'));

    expect(handleSubmit).toHaveBeenCalledExactlyOnceWith('비빔면');
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('ROC-35: 빈 검색어를 제출하면 닫히지 않고 이동도 하지 않는다', () => {
    const handleSubmit = vi.fn();
    renderHeader({ onSearchSubmit: handleSubmit });
    fireEvent.click(searchIcon());

    fireEvent.submit(within(screen.getByRole('dialog')).getByRole('search'));

    expect(handleSubmit).not.toHaveBeenCalled();
    expect(screen.getByRole('dialog')).toBeInTheDocument();
  });

  it('ROC-35: Esc로 닫으면 검색 아이콘으로 포커스가 돌아온다', () => {
    renderHeader();
    searchIcon().focus();
    fireEvent.click(searchIcon());

    fireEvent.keyDown(screen.getByRole('dialog'), { key: 'Escape' });

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(searchIcon()).toHaveFocus();
  });

  it('ROC-35: 지금 검색어가 있으면 검색 화면 입력칸에 채워 연다', () => {
    renderHeader({ searchKeyword: '마라' });
    fireEvent.click(searchIcon());

    expect(within(screen.getByRole('dialog')).getByRole('textbox')).toHaveValue('마라');
  });
});

describe('ConsumerHeader 모바일 카테고리 버튼 (ROC-341, Figma Header/Consumer Mobile 93:88)', () => {
  // TC 시나리오 없음: ROC-341 — 모바일 헤더의 카테고리 버튼으로 카테고리 전체 화면을 열고, 분류를 고르면 닫힌다
  function mobileBar(container: HTMLElement) {
    return container.querySelectorAll<HTMLElement>('[data-consumer-sticky-header]')[1];
  }

  it('고정 줄에 [카테고리][검색][장바구니] 순서로 있다', () => {
    const { container } = renderHeader();
    const names = within(mobileBar(container))
      .getAllByRole('button')
      .map((button) => button.getAttribute('aria-label'));

    expect(names).toEqual(['카테고리', '상품 검색', '장바구니']);
  });

  it('누르면 카테고리 전체 화면이 열리고, 헤더가 받은 분류를 보여 준다', () => {
    const { container } = renderHeader({ categories: SHOP_CATEGORY_MOCKS.items });
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();

    fireEvent.click(within(mobileBar(container)).getByRole('button', { name: '카테고리' }));

    const dialog = within(screen.getByRole('dialog', { name: '카테고리' }));
    expect(dialog.getByRole('list', { name: '중분류' })).toBeInTheDocument();
  });

  it('소분류 링크를 누르면 닫힌다', () => {
    const { container } = renderHeader({ categories: SHOP_CATEGORY_MOCKS.items });
    fireEvent.click(within(mobileBar(container)).getByRole('button', { name: '카테고리' }));

    const [firstSub] = within(screen.getByRole('dialog')).getAllByRole('link');
    fireEvent.click(firstSub);

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('Esc로 닫으면 카테고리 버튼으로 포커스가 돌아온다', () => {
    const { container } = renderHeader({ categories: SHOP_CATEGORY_MOCKS.items });
    const button = within(mobileBar(container)).getByRole('button', { name: '카테고리' });
    button.focus();
    fireEvent.click(button);

    fireEvent.keyDown(screen.getByRole('dialog'), { key: 'Escape' });

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(button).toHaveFocus();
  });

  it('분류 목록을 불러오는 중이면 시트 안에 로딩 문구를, 실패하면 오류 안내를 보여 준다', () => {
    const loading = renderHeader({ categories: [], categoryLoad: { isLoading: true } });
    fireEvent.click(within(mobileBar(loading.container)).getByRole('button', { name: '카테고리' }));
    expect(
      within(screen.getByRole('dialog', { name: '카테고리' })).getByRole('status'),
    ).toHaveTextContent('카테고리를 불러오는 중이에요');
    loading.unmount();

    const failed = renderHeader({
      categories: [],
      categoryLoad: { error: { requestId: 'req_7f3c21' }, onRetry: vi.fn() },
    });
    fireEvent.click(within(mobileBar(failed.container)).getByRole('button', { name: '카테고리' }));
    const dialog = within(screen.getByRole('dialog', { name: '카테고리' }));
    expect(dialog.getByRole('alert')).toHaveTextContent('카테고리를 불러오지 못했어요');
    expect(dialog.getByRole('button', { name: '다시 시도' })).toBeInTheDocument();
  });

  it('검색 화면과 동시에 열리지 않는다', () => {
    const { container } = renderHeader({ categories: SHOP_CATEGORY_MOCKS.items });
    fireEvent.click(within(mobileBar(container)).getByRole('button', { name: '상품 검색' }));
    expect(screen.getAllByRole('dialog')).toHaveLength(1);

    // 열린 대화상자 밖은 비활성이라 실제로는 누를 수 없지만, 상태가 하나뿐이어서 겹치지 않음을 확인한다.
    fireEvent.click(within(mobileBar(container)).getByRole('button', { name: '카테고리' }));

    expect(screen.getAllByRole('dialog')).toHaveLength(1);
    expect(screen.getByRole('dialog', { name: '카테고리' })).toBeInTheDocument();
  });
});

describe('ConsumerHeader 본문 폭 정렬 (ROC-280, Figma Header/Consumer 93:52)', () => {
  // jsdom은 Tailwind CSS를 계산하지 않아 배치 결과는 클래스로 확인한다. 실제 폭·위치는 브라우저에서 Figma와 비교한다.
  const CONTENT_COLUMN_CLASSES = ['mx-auto', 'box-content', 'max-w-288'];

  it('ROC-280: 오른쪽 링크·로고·검색·장바구니·카테고리 메뉴 줄 내용을 본문과 같은 가운데 1152 열에 둔다', () => {
    renderHeader();

    const utilRow = screen.getAllByRole('link', { name: '마이페이지' })[0].parentElement;
    const mainRow = screen.getByRole('search').parentElement;
    const navRow = screen.getByRole('navigation', { name: '소비자 메뉴' }).parentElement;

    expect(utilRow).toHaveClass(...CONTENT_COLUMN_CLASSES);
    expect(mainRow).toHaveClass(...CONTENT_COLUMN_CLASSES);
    expect(navRow).toHaveClass(...CONTENT_COLUMN_CLASSES);
  });

  it('ROC-280: 헤더 바탕(안내 띠·흰 바탕)은 열 바깥에서 화면 전체 너비를 쓴다', () => {
    renderHeader();

    const header = screen.getByRole('search').closest('header');

    expect(header).not.toHaveClass('max-w-288');
    // 헤더 자체는 레이아웃에 참여하지 않고(contents), 흰 바탕은 줄마다 둔다(ROC-336).
    expect(header).toHaveClass('xl:contents');
    expect(header).not.toHaveClass('flex-col');
  });

  it('ROC-280: 데스크톱 검색창은 560 고정 너비이고 검색 이름은 그대로다', () => {
    renderHeader();

    const search = screen.getByRole('search');

    expect(search).toHaveClass('w-140', 'shrink-0');
    expect(search).not.toHaveClass('flex-1');
    expect(searchInput()).toBeInTheDocument();
    expect(within(search).getByRole('button', { name: '검색' })).toBeInTheDocument();
  });

  it('ROC-280: 모바일 검색 전체 화면의 검색창은 남는 너비를 채운다(바뀌지 않음)', () => {
    renderHeader();

    fireEvent.click(screen.getByRole('button', { name: '상품 검색' }));

    const [, mobileSearch] = screen.getAllByRole('search');
    expect(mobileSearch).toHaveClass('flex-1');
    expect(mobileSearch).not.toHaveClass('w-140');
  });
});

describe('ConsumerHeader 검색창 가운데 고정 (ROC-280, Figma Header/Consumer main 93:59)', () => {
  // 장바구니 배지가 없거나 숫자가 한 자리·두 자리로 바뀌어도 검색창이 좌우로 움직이면 안 된다.
  // 줄을 [1fr · 560 · 1fr] 세 칸으로 나눠 로고 쪽과 장바구니 쪽을 같은 폭으로 두면 검색창 자리가 장바구니 폭과 무관해진다.
  // jsdom은 레이아웃을 계산하지 않아 구조(클래스·순서)로 확인하고, 실제 x 좌표는 브라우저에서 잰다.
  it.each([
    ['배지 없음', 0, '장바구니'],
    ['한 자리', 3, '장바구니, 3개 담김'],
    ['두 자리', 12, '장바구니, 12개 담김'],
    ['99 초과', 120, '장바구니, 120개 담김'],
  ])(
    'ROC-280: 장바구니 %s(%i)여도 줄이 같은 폭 양쪽 칸 + 가운데 검색창 구조다',
    (_label, cartCount, cartName) => {
      renderHeader({ cartCount });

      const search = screen.getByRole('search');
      const row = search.parentElement;
      const cart = screen.getAllByRole('button', { name: cartName })[0];
      const logo = within(row as HTMLElement).getByRole('link');

      expect(row).toHaveClass('grid', 'grid-cols-[1fr_auto_1fr]');
      expect(row).not.toHaveClass('justify-between');
      expect(logo).toHaveClass('justify-self-start');
      expect(cart).toHaveClass('justify-self-end');
      expect(search).toHaveClass('w-140');
      // 키보드 탭 순서는 로고, 검색, 장바구니 그대로다.
      expect([...(row as HTMLElement).children]).toEqual([logo, search, cart]);
    },
  );
});

describe('ConsumerHeader 장바구니 아이콘·담기 애니메이션 (ROC-280, Icon/Cart-empty·Cart-filled)', () => {
  function cartButtons() {
    // 데스크톱·모바일 헤더가 모두 그려진다(jsdom은 CSS를 계산하지 않는다).
    return screen.getAllByRole('button', { name: /^장바구니/ });
  }

  function popTargets(container: HTMLElement) {
    return container.querySelectorAll('.animate-cart-pop, .animate-cart-badge-pop');
  }

  function renderWithCount(cartCount: number) {
    return render(
      <MemoryRouter>
        <ConsumerHeader cartCount={cartCount} />
      </MemoryRouter>,
    );
  }

  function rerenderWithCount(rerender: ReturnType<typeof render>['rerender'], cartCount: number) {
    rerender(
      <MemoryRouter>
        <ConsumerHeader cartCount={cartCount} />
      </MemoryRouter>,
    );
  }

  it('ROC-280: 담긴 상품이 0개면 빈 장바구니 아이콘, 1개 이상이면 채워진 장바구니 아이콘을 보인다(데스크톱·모바일 모두)', () => {
    const { rerender } = renderWithCount(0);
    for (const button of cartButtons()) {
      expect(button.querySelector('[data-icon="cartEmpty"]')).toBeInTheDocument();
      expect(button.querySelector('[data-icon="cartFilled"]')).not.toBeInTheDocument();
    }

    rerenderWithCount(rerender, 1);
    for (const button of screen.getAllByRole('button', { name: /^장바구니/ })) {
      expect(button.querySelector('[data-icon="cartFilled"]')).toBeInTheDocument();
      expect(button.querySelector('[data-icon="cartEmpty"]')).not.toBeInTheDocument();
    }
  });

  it('ROC-280: 아이콘은 꾸밈이고 버튼 이름은 개수를 포함한 그대로이며 배지는 읽지 않는다', () => {
    renderWithCount(12);

    for (const button of screen.getAllByRole('button', { name: '장바구니, 12개 담김' })) {
      expect(button.querySelector('[data-icon]')).toHaveAttribute('aria-hidden', 'true');
      expect(button.querySelector('[aria-hidden="true"].rounded-full')).toHaveTextContent('12');
    }
  });

  it('ROC-280: 데스크톱 아이콘은 32px, 모바일 아이콘은 28px이고 터치 영역은 44px 이상이다', () => {
    renderWithCount(3);

    const [desktop, mobile] = cartButtons();
    expect(desktop.querySelector('[data-icon]')).toHaveClass('size-8');
    expect(desktop).toHaveClass('p-1.5', '-m-1.5');
    expect(mobile.querySelector('[data-icon]')).toHaveClass('size-7');
    expect(mobile).toHaveClass('p-2', '-m-2');
  });

  it('ROC-280: 첫 렌더에는 애니메이션이 없다(0개·여러 개 모두)', () => {
    const { container } = renderWithCount(3);
    expect(popTargets(container)).toHaveLength(0);

    const { container: emptyContainer } = renderWithCount(0);
    expect(popTargets(emptyContainer)).toHaveLength(0);
  });

  it('ROC-280: 개수가 늘어날 때만 아이콘이 튀고 배지가 커졌다 돌아온다(0개에서 1개가 돼도 같다)', () => {
    const { container, rerender } = renderWithCount(0);

    rerenderWithCount(rerender, 1);
    // 데스크톱·모바일 헤더 각각 아이콘 1 + 배지 1
    expect(container.querySelectorAll('.animate-cart-pop')).toHaveLength(2);
    expect(container.querySelectorAll('.animate-cart-badge-pop')).toHaveLength(2);

    rerenderWithCount(rerender, 2);
    expect(container.querySelectorAll('.animate-cart-pop')).toHaveLength(2);
    expect(container.querySelectorAll('.animate-cart-badge-pop')).toHaveLength(2);
  });

  it('ROC-280: 연속으로 늘면 아이콘 요소를 새로 만들어 애니메이션을 다시 시작한다', () => {
    const { container, rerender } = renderWithCount(1);
    rerenderWithCount(rerender, 2);
    const first = container.querySelector('.animate-cart-pop');

    rerenderWithCount(rerender, 3);

    expect(container.querySelector('.animate-cart-pop')).not.toBe(first);
  });

  it('ROC-280: 개수가 줄거나 그대로면(다른 값만 바뀌어도) 애니메이션이 없다', () => {
    const { container, rerender } = renderWithCount(3);

    rerenderWithCount(rerender, 2);
    expect(popTargets(container)).toHaveLength(0);

    rerender(
      <MemoryRouter>
        <ConsumerHeader cartCount={2} nickname="장보는곰" />
      </MemoryRouter>,
    );
    expect(popTargets(container)).toHaveLength(0);

    rerenderWithCount(rerender, 3);
    expect(container.querySelectorAll('.animate-cart-pop')).toHaveLength(2);
    rerenderWithCount(rerender, 1);
    expect(popTargets(container)).toHaveLength(0);
  });

  it('ROC-280: 동작 줄이기 설정이면 애니메이션을 끄는 클래스가 같이 붙는다', () => {
    const { container, rerender } = renderWithCount(0);

    rerenderWithCount(rerender, 1);

    expect(popTargets(container).length).toBeGreaterThan(0);
    for (const target of popTargets(container)) {
      expect(target).toHaveClass('motion-reduce:animate-none');
    }
  });

  it('ROC-280: 애니메이션 때문에 개수를 알리는 읽기 내용이 늘지 않는다(live region 없음)', () => {
    const { container, rerender } = renderWithCount(0);

    rerenderWithCount(rerender, 1);

    expect(container.querySelector('[aria-live], [role="status"], [role="alert"]')).toBeNull();
  });
});

describe('ConsumerHeader 스크롤 고정 (ROC-336, Figma Header/Consumer 93:52·Header/Consumer Mobile 93:88)', () => {
  // TC 시나리오 없음: ROC-336 — 스크롤하면 안내 띠·유틸 링크 줄은 올라가고 로고·검색·장바구니(와 모바일의 카테고리 버튼, 데스크톱 메뉴) 줄만 위에 고정된다
  // jsdom은 스크롤·배치를 계산하지 않아 고정 줄의 구성과 sticky 클래스로 확인한다. 실제 고정 동작은 브라우저(1440·390)에서 확인한다.
  const STICKY_SELECTOR = '[data-consumer-sticky-header]';

  afterEach(() => {
    vi.restoreAllMocks();
  });

  function stickyBars(container: HTMLElement) {
    const [desktopBar, mobileBar] = Array.from(
      container.querySelectorAll<HTMLElement>(STICKY_SELECTOR),
    );
    return { desktopBar, mobileBar };
  }

  it('ROC-336: 데스크톱은 로고·검색·장바구니 줄과 메뉴 줄만 고정하고, 안내 띠·유틸 링크 줄은 고정하지 않는다', () => {
    const { container } = renderHeader({ nickname: '장보는곰' });
    const { desktopBar } = stickyBars(container);

    expect(desktopBar).toHaveClass('sticky', 'top-0', 'bg-surface');
    expect(within(desktopBar).getByRole('search')).toBeInTheDocument();
    expect(within(desktopBar).getByRole('button', { name: '장바구니' })).toBeInTheDocument();
    expect(within(desktopBar).getByRole('button', { name: /카테고리/ })).toBeInTheDocument();
    expect(within(desktopBar).getByRole('navigation', { name: '소비자 메뉴' })).toBeInTheDocument();
    expect(within(desktopBar).queryByText(/가상 쇼핑 체험/)).not.toBeInTheDocument();
    expect(within(desktopBar).queryByText('장보는곰 님')).not.toBeInTheDocument();
    expect(within(desktopBar).queryByRole('link', { name: '마이페이지' })).not.toBeInTheDocument();
    expect(within(desktopBar).queryByRole('button', { name: '로그아웃' })).not.toBeInTheDocument();
  });

  it('ROC-336: 모바일은 로고·카테고리·검색·장바구니 줄만 고정하고, 안내 띠는 고정하지 않는다(카테고리 버튼은 ROC-341)', () => {
    const { container } = renderHeader();
    const { mobileBar } = stickyBars(container);

    expect(mobileBar).toHaveClass('sticky', 'top-0', 'bg-surface');
    expect(within(mobileBar).getByRole('button', { name: '상품 검색' })).toBeInTheDocument();
    expect(within(mobileBar).getByRole('button', { name: '장바구니' })).toBeInTheDocument();
    expect(within(mobileBar).queryByText(/가상 쇼핑 ·/)).not.toBeInTheDocument();
    // 카테고리 버튼은 글자 없는 아이콘 버튼이다. 이름은 aria-label로만 주고 눈에 보이는 글자는 붙이지 않는다.
    expect(within(mobileBar).getByRole('button', { name: '카테고리' })).toHaveTextContent('');
  });

  it('ROC-336: 고정 헤더는 본문의 z-20 패널보다 위에 놓인다', () => {
    const { container } = renderHeader();
    const { desktopBar, mobileBar } = stickyBars(container);

    expect(desktopBar).toHaveClass('z-30');
    expect(mobileBar).toHaveClass('z-30');
  });

  it('ROC-336: 카테고리 메뉴의 딤은 고정 줄의 아래 끝에서 시작하고, 스크롤하면 따라간다', () => {
    let stickyBottom = 184;
    vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(function (
      this: HTMLElement,
    ) {
      const bottom = this.hasAttribute('data-consumer-sticky-header') ? stickyBottom : 0;
      return { bottom, top: 0, left: 0, right: 0, width: 0, height: 0, x: 0, y: 0 } as DOMRect;
    });
    const { container } = renderHeader({
      categories: SHOP_CATEGORY_MOCKS.items,
      categoryMenuPreview: {},
    });

    const dim = container.querySelector<HTMLElement>('[data-category-dim]');
    expect(dim).toHaveStyle({ top: '184px' });

    // 안내 띠·유틸 줄이 올라가 고정 줄이 위에 붙으면(122) 딤도 그 아래에서 시작한다.
    stickyBottom = 122;
    act(() => {
      window.dispatchEvent(new Event('scroll'));
    });
    expect(dim).toHaveStyle({ top: '122px' });
  });
});
