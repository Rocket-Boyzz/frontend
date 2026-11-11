import { fireEvent, screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import type { ProductSummary } from '../../components/shop/productTypes';
import { renderInRouter } from '../../test/renderInRouter';
import { ConsumerHomePage, type HomeBanner } from './ConsumerHomePage';
import { HOME_SECTION_SIZE, type HomeSection } from './homeSections';

function makeProducts(prefix: string, count: number): ProductSummary[] {
  return Array.from({ length: count }, (_, index) => ({
    id: `${prefix}-${index}`,
    name: `${prefix} 상품 ${index}`,
    price: 1000 + index,
    unitLabel: '100g',
    imageUrl: '',
    categoryId: 1,
  }));
}

function makeSection(categoryId: number, title: string, count: number): HomeSection {
  return {
    categoryId,
    naverCategoryCode: `code-${categoryId}`,
    title,
    subtitle: `${title} 부제`,
    products: makeProducts(title, count),
  };
}

const BANNERS: HomeBanner[] = ['첫째', '둘째'].map((title, index) => ({
  id: `b-${index}`,
  kicker: '오늘의 장보기',
  title,
  description: '설명',
  actionLabel: '둘러보기',
  mobileActionLabel: '보기',
  to: '/shop',
}));

describe('ConsumerHomePage(SCR-005)', () => {
  it('분류별 섹션을 나누고 섹션마다 최대 4개를 보여 주며, 전체보기는 그 분류의 장보기로 간다', () => {
    renderInRouter(
      <ConsumerHomePage sections={[makeSection(4, '가분류', 6), makeSection(1, '나분류', 2)]} />,
    );

    const first = screen.getByRole('region', { name: '가분류' });
    expect(within(first).getAllByRole('listitem')).toHaveLength(HOME_SECTION_SIZE);
    expect(within(first).getByRole('link', { name: '가분류 전체보기' })).toHaveAttribute(
      'href',
      '/shop?categoryId=4',
    );
    const second = screen.getByRole('region', { name: '나분류' });
    expect(within(second).getAllByRole('listitem')).toHaveLength(2);
    expect(within(second).getByRole('link', { name: '나분류 전체보기' })).toHaveAttribute(
      'href',
      '/shop?categoryId=1',
    );
    // 상품 유형 배지를 두지 않는다(D21).
    expect(screen.queryByText(/출시 예정|기존 상품/)).not.toBeInTheDocument();
  });

  it('상품이 없는 섹션은 그리지 않는다', () => {
    renderInRouter(
      <ConsumerHomePage sections={[makeSection(4, '가분류', 1), makeSection(1, '나분류', 0)]} />,
    );

    expect(screen.getByRole('region', { name: '가분류' })).toBeInTheDocument();
    expect(screen.queryByRole('region', { name: '나분류' })).not.toBeInTheDocument();
  });

  it('배너는 이전·다음 버튼으로 넘기고 순서를 01 / 02 형식으로 보여 준다', () => {
    renderInRouter(<ConsumerHomePage banners={BANNERS} sections={[makeSection(4, '가분류', 1)]} />);

    expect(screen.getAllByText('01 / 02').length).toBeGreaterThan(0);
    expect(screen.getByText('첫째')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: '다음 배너' }));
    expect(screen.getByText('둘째')).toBeInTheDocument();
    expect(screen.getAllByText('02 / 02').length).toBeGreaterThan(0);
    fireEvent.click(screen.getByRole('button', { name: '다음 배너' }));
    expect(screen.getByText('첫째')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: '이전 배너' }));
    expect(screen.getByText('둘째')).toBeInTheDocument();
  });

  it('ROC-263: 데스크톱 배너는 [이전 버튼][문구][다음 버튼]이 가로로 놓이고 순서 표시는 버튼 묶음 밖에 따로 있다', () => {
    renderInRouter(<ConsumerHomePage banners={BANNERS} sections={[makeSection(4, '가분류', 1)]} />);

    const carousel = screen.getByRole('region', { name: '오늘의 장보기' });
    const previous = within(carousel).getByRole('button', { name: '이전 배너' });
    const next = within(carousel).getByRole('button', { name: '다음 배너' });
    // 두 화살표 버튼은 배너의 직계 자식이고, 문구 블록이 둘 사이에 있다.
    expect(previous.parentElement).toBe(carousel);
    expect(next.parentElement).toBe(carousel);
    const copy = screen.getByText('첫째').parentElement as HTMLElement;
    expect(copy.parentElement).toBe(carousel);
    expect(previous.compareDocumentPosition(copy) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(copy.compareDocumentPosition(next) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    // 데스크톱 순서 표시(01 / 02)는 문구 블록 밖, 배너의 직계 자식이다(배너 아래 가운데에 겹쳐 놓는다).
    const desktopCounter = within(carousel)
      .getAllByText('01 / 02')
      .find((node) => node.parentElement === carousel);
    expect(desktopCounter).toBeDefined();
  });

  it('ROC-263: 배너는 본문 너비 상자(box-content) 밖에 그려 데스크톱 전체 너비를 쓰고, 섹션은 그 상자 안에 둔다', () => {
    renderInRouter(<ConsumerHomePage banners={BANNERS} sections={[makeSection(4, '가분류', 1)]} />);

    const carousel = screen.getByRole('region', { name: '오늘의 장보기' });
    expect(carousel.closest('[class*="box-content"]')).toBeNull();
    expect(
      screen.getByRole('region', { name: '가분류' }).closest('[class*="box-content"]'),
    ).not.toBeNull();
  });

  it('ROC-263: 모바일(1280 미만) 배너는 섹션과 같게 좌우 16px 안쪽에서 최대 1152로 가운데에 놓이고, 데스크톱에서만 제한이 풀린다', () => {
    renderInRouter(<ConsumerHomePage banners={BANNERS} sections={[makeSection(4, '가분류', 1)]} />);

    const carousel = screen.getByRole('region', { name: '오늘의 장보기' });
    expect(carousel).toHaveClass('mx-auto', 'max-w-288', 'xl:max-w-none');
    expect(carousel.parentElement).toHaveClass('px-4', 'xl:px-0');
  });

  it('ROC-263: 데스크톱에서는 어느 상태든 본문 위 여백이 0이라 배너(자리표시)가 헤더 바로 아래에 붙는다', () => {
    const states = [
      <ConsumerHomePage key="banner" banners={BANNERS} sections={[makeSection(4, '가분류', 1)]} />,
      <ConsumerHomePage key="no-banner" sections={[makeSection(4, '가분류', 1)]} />,
      <ConsumerHomePage key="loading" isLoading />,
      <ConsumerHomePage key="error" error={{}} />,
      <ConsumerHomePage key="empty" banners={BANNERS} sections={[makeSection(4, '가분류', 0)]} />,
    ];
    for (const state of states) {
      const view = renderInRouter(state);
      const main = view.container.querySelector('main');
      expect(main, state.key ?? '').toHaveClass('xl:pt-0', 'pt-4');
      expect(main, state.key ?? '').not.toHaveClass('xl:pt-8');
      view.unmount();
    }
  });

  it('ROC-263: 불러오는 중 배너 자리표시도 본문 너비 상자 밖에서 데스크톱 전체 너비·높이 360 고정으로 그린다', () => {
    renderInRouter(<ConsumerHomePage isLoading />);

    const group = screen.getByRole('status');
    const slot = group.children[1] as HTMLElement;
    const banner = slot.firstElementChild as HTMLElement;
    expect(banner).toHaveClass(
      'xl:h-90',
      'xl:rounded-none',
      'mx-auto',
      'max-w-288',
      'xl:max-w-none',
    );
    expect(slot).toHaveClass('px-4', 'xl:px-0');
    expect(banner.closest('[class*="box-content"]')).toBeNull();
    // 섹션 자리표시와 월드컵 자리는 본문 너비 상자 안에 있다.
    const content = group.querySelector('[class*="box-content"]');
    expect(content).not.toBeNull();
    expect(content).not.toContainElement(banner);
  });

  it('ROC-263: 배너가 한 장이면 화살표를 그리지 않고, 모바일 줄(버튼·순서)은 문구 블록 안에 그대로 있다', () => {
    renderInRouter(
      <ConsumerHomePage banners={BANNERS.slice(0, 1)} sections={[makeSection(4, '가분류', 1)]} />,
    );

    expect(screen.queryByRole('button', { name: '이전 배너' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: '다음 배너' })).not.toBeInTheDocument();
    const carousel = screen.getByRole('region', { name: '오늘의 장보기' });
    const mobileLink = within(carousel).getByRole('link', { name: '보기' });
    expect(mobileLink.parentElement?.querySelector('p')).toHaveTextContent('01 / 01');
  });

  describe('ROC-278: 배너 배경 이미지', () => {
    const IMAGE_BANNERS: HomeBanner[] = BANNERS.map((banner, index) => ({
      ...banner,
      image: { desktop: `/img/b-${index}-desktop.webp`, mobile: `/img/b-${index}-mobile.webp` },
      backgroundClassName: `bg-banner-test-${index}`,
    }));

    function getBannerPicture(): HTMLPictureElement {
      const carousel = screen.getByRole('region', { name: '오늘의 장보기' });
      const picture = carousel.querySelector('picture');
      expect(picture).not.toBeNull();
      return picture as HTMLPictureElement;
    }

    it('데스크톱(1280 이상)은 데스크톱 파일, 그 미만은 모바일 파일을 picture로 나눠 내려받는다', () => {
      renderInRouter(<ConsumerHomePage banners={IMAGE_BANNERS} sections={[]} />);

      const picture = getBannerPicture();
      const source = picture.querySelector('source');
      expect(source).toHaveAttribute('media', '(min-width: 80rem)');
      expect(source).toHaveAttribute('srcset', '/img/b-0-desktop.webp');
      expect(picture.querySelector('img')).toHaveAttribute('src', '/img/b-0-mobile.webp');
    });

    it('이미지는 꾸밈용이라 빈 alt로 읽히지 않고, 화살표·버튼의 접근성 이름은 그대로다', () => {
      renderInRouter(<ConsumerHomePage banners={IMAGE_BANNERS} sections={[]} />);

      const image = getBannerPicture().querySelector('img');
      expect(image).toHaveAttribute('alt', '');
      const carousel = screen.getByRole('region', { name: '오늘의 장보기' });
      expect(within(carousel).queryAllByRole('img')).toHaveLength(0);
      expect(within(carousel).getByRole('button', { name: '이전 배너' })).toBeInTheDocument();
      expect(within(carousel).getByRole('button', { name: '다음 배너' })).toBeInTheDocument();
      expect(within(carousel).getByRole('link', { name: '둘러보기' })).toBeInTheDocument();
    });

    it('이미지는 글·버튼 뒤에 깔리고(클릭을 가로채지 않음), 불러오지 못해도 배너마다 정한 배경색이 남는다', () => {
      renderInRouter(<ConsumerHomePage banners={IMAGE_BANNERS} sections={[]} />);

      const carousel = screen.getByRole('region', { name: '오늘의 장보기' });
      expect(carousel).toHaveClass('bg-banner-test-0', 'isolate', 'overflow-hidden');
      expect(carousel).not.toHaveClass('bg-navy-tint');
      expect(getBannerPicture()).toHaveClass('pointer-events-none', '-z-10');
    });

    it('첫 배너 이미지는 바로 내려받고, 넘긴 뒤 보이는 배너는 그 배너 이미지로 바뀌며 지연 로딩한다', () => {
      renderInRouter(<ConsumerHomePage banners={IMAGE_BANNERS} sections={[]} />);

      expect(getBannerPicture().querySelector('img')).toHaveAttribute('loading', 'eager');
      fireEvent.click(screen.getByRole('button', { name: '다음 배너' }));
      const picture = getBannerPicture();
      expect(picture.querySelector('source')).toHaveAttribute('srcset', '/img/b-1-desktop.webp');
      expect(picture.querySelector('img')).toHaveAttribute('src', '/img/b-1-mobile.webp');
      expect(picture.querySelector('img')).toHaveAttribute('loading', 'lazy');
      expect(screen.getByRole('region', { name: '오늘의 장보기' })).toHaveClass('bg-banner-test-1');
    });

    it('이미지를 불러오지 못하면 그 배너는 이미지를 빼고 글·버튼과 배경색만 남긴다', () => {
      renderInRouter(<ConsumerHomePage banners={IMAGE_BANNERS} sections={[]} />);

      fireEvent.error(getBannerPicture().querySelector('img') as HTMLImageElement);

      const carousel = screen.getByRole('region', { name: '오늘의 장보기' });
      expect(carousel.querySelector('picture')).toBeNull();
      expect(carousel).toHaveClass('bg-banner-test-0');
      expect(within(carousel).getByText('첫째')).toBeInTheDocument();
      expect(within(carousel).getByRole('link', { name: '둘러보기' })).toBeInTheDocument();
      // 다른 배너의 이미지는 그대로 그린다.
      fireEvent.click(screen.getByRole('button', { name: '다음 배너' }));
      expect(getBannerPicture().querySelector('img')).toHaveAttribute(
        'src',
        '/img/b-1-mobile.webp',
      );
    });

    it('이미지가 없는 배너는 picture 없이 기존 배경색(navy-tint)을 쓴다', () => {
      renderInRouter(<ConsumerHomePage banners={BANNERS} sections={[]} />);

      const carousel = screen.getByRole('region', { name: '오늘의 장보기' });
      expect(carousel.querySelector('picture')).toBeNull();
      expect(carousel).toHaveClass('bg-navy-tint');
    });
  });

  it('ROC-271: 월드컵 참여 버튼은 상품 월드컵 목록으로 가는 링크다', () => {
    renderInRouter(<ConsumerHomePage sections={[makeSection(4, '가분류', 1)]} />);

    for (const name of ['참여', '참여하기']) {
      expect(screen.getByRole('link', { name })).toHaveAttribute('href', '/worldcup');
    }
  });

  it('불러오는 중·조회 오류·진열 상품 없음 상태를 보여 준다', () => {
    const { unmount } = renderInRouter(<ConsumerHomePage isLoading />);
    expect(screen.getByRole('status')).toHaveTextContent('홈 상품을 불러오는 중');
    unmount();

    const errorView = renderInRouter(<ConsumerHomePage error={{}} />);
    expect(screen.getByRole('alert')).toHaveTextContent('상품을 불러오지 못했어요.');
    errorView.unmount();

    renderInRouter(<ConsumerHomePage sections={[makeSection(4, '가분류', 0)]} />);
    expect(screen.getByRole('heading', { name: '아직 진열된 상품이 없어요' })).toBeInTheDocument();
  });

  it('ROC-192: 아직 받지 못한 섹션은 숨기지 않고 그 자리에 섹션 자리표시를 그린다(오류 안내 없음)', () => {
    const loading: HomeSection = { ...makeSection(1, '나분류', 0), isLoading: true };
    renderInRouter(<ConsumerHomePage sections={[makeSection(4, '가분류', 2), loading]} />);

    expect(screen.getByRole('region', { name: '가분류' })).toBeInTheDocument();
    expect(screen.queryByRole('region', { name: '나분류' })).not.toBeInTheDocument();
    expect(screen.getByRole('status')).toHaveTextContent('나분류 상품을 불러오는 중');
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    expect(
      screen.queryByRole('heading', { name: '아직 진열된 상품이 없어요' }),
    ).not.toBeInTheDocument();
  });

  it('ROC-192: 상품이 0개로 받은 섹션과 받는 중인 섹션이 함께 있으면 비었다고 하지 않는다. 받는 중인 섹션이 없고 모두 0개일 때만 빈 결과 안내를 보인다', () => {
    const loading: HomeSection = { ...makeSection(1, '나분류', 0), isLoading: true };
    const { unmount } = renderInRouter(
      <ConsumerHomePage sections={[makeSection(4, '가분류', 0), loading]} />,
    );
    expect(
      screen.queryByRole('heading', { name: '아직 진열된 상품이 없어요' }),
    ).not.toBeInTheDocument();
    expect(screen.getByRole('status')).toHaveTextContent('나분류 상품을 불러오는 중');
    unmount();

    renderInRouter(<ConsumerHomePage sections={[makeSection(4, '가분류', 0)]} />);
    expect(screen.getByRole('heading', { name: '아직 진열된 상품이 없어요' })).toBeInTheDocument();
  });

  it('ROC-192: 모바일은 섹션마다 앞의 2개만 보이지만 4개 모두 DOM에 그리고 뒤의 2개만 CSS로 숨긴다', () => {
    renderInRouter(<ConsumerHomePage sections={[makeSection(4, '가분류', 4)]} />);

    const cards = within(screen.getByRole('region', { name: '가분류' })).getAllByRole('listitem');
    expect(cards).toHaveLength(HOME_SECTION_SIZE);
    expect(cards.map((card) => card.className.includes('max-xl:hidden'))).toEqual([
      false,
      false,
      true,
      true,
    ]);
  });
});
