import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter, useLocation } from 'react-router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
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

  // TC 시나리오 없음: ROC-273·ROC-278 — 배너를 넘기면 바뀐 슬라이드 내용을 화면 읽기 프로그램이 읽는다(aria-live, 중첩 알림 없음). 자동으로 도는 동안은 끈다
  it('ROC-273: 배너 슬라이드 내용이 하나의 알림 영역이고(안에 알림 영역이 중첩되지 않고), 멈춰 있으면 polite로 읽는다', () => {
    renderInRouter(<ConsumerHomePage banners={BANNERS} sections={[makeSection(4, '가분류', 1)]} />);

    const carousel = screen.getByRole('region', { name: '오늘의 장보기' });
    const slide = screen.getByText('첫째').closest('[aria-live]') as HTMLElement;
    expect(carousel).toContainElement(slide);
    expect(slide.querySelector('[aria-live]')).toBeNull();
    // 슬라이드 안의 머리말·제목·설명·버튼과 순서(01 / 02)가 한 영역으로 읽힌다. 순서는 화면에 안 보이는(sr-only) 글자로 알림 영역 안에 둔다.
    expect(slide).toHaveTextContent('첫째');
    expect(slide).toHaveTextContent('설명');
    expect(slide).toHaveTextContent('01 / 02');
    const slideCounter = within(slide).getByText('배너 01 / 02');
    expect(slideCounter).toHaveClass('sr-only');
    // ROC-278 순서 칩의 보이는 숫자는 알림 영역 밖이고 화면 읽기 프로그램에는 숨겨 중복해서 읽히지 않는다(칩 안 멈춤 버튼은 그대로 접근된다).
    const counter = within(carousel).getByText('01 / 02');
    expect(slide).not.toContainElement(counter);
    expect(counter).toHaveAttribute('aria-hidden', 'true');
    expect(counter).not.toHaveAttribute('aria-live');
    expect(counter.closest('[aria-live]')).toBeNull();
    expect(
      within(counter.parentElement as HTMLElement).getByRole('button', {
        name: '자동 넘김 멈추기',
      }),
    ).toBeInTheDocument();

    // 자동 넘김이 도는 중에는 끄고, 멈추면(마우스를 올림) 직접 넘긴 내용을 읽도록 polite로 둔다.
    expect(slide).toHaveAttribute('aria-live', 'off');
    fireEvent.pointerEnter(carousel, { pointerType: 'mouse' });
    expect(slide).toHaveAttribute('aria-live', 'polite');
    fireEvent.click(screen.getByRole('button', { name: '다음 배너' }));
    expect(screen.getByText('둘째').closest('[aria-live]')).toBe(slide);
    expect(slide).toHaveAttribute('aria-live', 'polite');
    // 넘기면 바뀐 순서(02 / 02)도 같은 알림 영역 안에서 함께 읽힌다.
    expect(slide).toHaveTextContent('02 / 02');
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
    // 순서 표시(01 / 02)는 칩 안에 있고, 칩은 문구 블록 밖 배너의 직계 자식이다(ROC-278: 데스크톱·모바일 하나로 합쳤다).
    const chip = within(carousel).getByText('01 / 02').parentElement as HTMLElement;
    expect(chip.parentElement).toBe(carousel);
    expect(copy).not.toContainElement(chip);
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

    const group = screen.getByRole('status').parentElement as HTMLElement;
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

  it('ROC-263: 배너가 한 장이면 화살표·자동 넘김 버튼을 그리지 않고, 순서(01 / 01)는 칩에 그대로 보인다', () => {
    renderInRouter(
      <ConsumerHomePage banners={BANNERS.slice(0, 1)} sections={[makeSection(4, '가분류', 1)]} />,
    );

    expect(screen.queryByRole('button', { name: '이전 배너' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: '다음 배너' })).not.toBeInTheDocument();
    const carousel = screen.getByRole('region', { name: '오늘의 장보기' });
    expect(within(carousel).getByText('01 / 01')).toBeInTheDocument();
    expect(within(carousel).queryByRole('button')).not.toBeInTheDocument();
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
      expect(carousel).not.toHaveClass('bg-tint');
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

    it('이미지가 없는 배너는 picture 없이 기존 배경색(tint)을 쓴다', () => {
      renderInRouter(<ConsumerHomePage banners={BANNERS} sections={[]} />);

      const carousel = screen.getByRole('region', { name: '오늘의 장보기' });
      expect(carousel.querySelector('picture')).toBeNull();
      expect(carousel).toHaveClass('bg-tint');
    });
  });

  describe('ROC-278: 머리말·순서 칩', () => {
    it('데스크톱 머리말 칩은 흰 바탕에 보라(primary-d, 흰 바탕 대비 6.4:1) 글자이고, 모바일 머리말은 칩 없이 글자만이다', () => {
      renderInRouter(<ConsumerHomePage banners={BANNERS} sections={[]} />);

      const carousel = screen.getByRole('region', { name: '오늘의 장보기' });
      const kickers = within(carousel).getAllByText('오늘의 장보기');
      const pill = kickers.find((node) => node.className.includes('rounded-full'));
      expect(pill).toHaveClass('bg-surface', 'text-primary-d');
      expect(pill).not.toHaveClass('bg-sunk2');
      const plain = kickers.find((node) => !node.className.includes('rounded-full'));
      expect(plain).toHaveClass('text-sub', 'xl:hidden');
    });

    it('순서 칩은 어두운 반투명 바탕(ink/70, 흰 글자 대비 6.6:1 이상)에 흰 숫자이고, 데스크톱 가운데·모바일 오른쪽 아래에 놓인다', () => {
      renderInRouter(<ConsumerHomePage banners={BANNERS} sections={[]} />);

      const chip = screen.getByText('01 / 02').parentElement as HTMLElement;
      expect(chip).toHaveClass('rounded-full', 'bg-ink/70', 'text-on-ink', 'absolute');
      expect(chip).toHaveClass('right-5', 'bottom-6', 'xl:left-1/2', 'xl:right-auto');
      expect(chip).not.toHaveClass('bg-scrim');
    });
  });

  describe('ROC-278: 모바일 순서 칩·1920 초과 배경', () => {
    const IMAGE_BANNERS: HomeBanner[] = BANNERS.map((banner, index) => ({
      ...banner,
      image: { desktop: `/img/b-${index}-desktop.webp`, mobile: `/img/b-${index}-mobile.webp` },
    }));

    it('모바일(xl 미만)은 자동 넘김 멈추기·시작 버튼을 숨겨 숫자만 남기고, 데스크톱(xl 이상)은 버튼을 보인다', () => {
      renderInRouter(<ConsumerHomePage banners={BANNERS} sections={[]} />);

      const toggle = screen.getByRole('button', { name: '자동 넘김 멈추기' });
      // 숨김(display:none)이라 모바일에서는 탭 순서·화면 읽기 프로그램에서도 빠진다.
      expect(toggle).toHaveClass('max-xl:hidden');
      const chip = screen.getByText('01 / 02').parentElement as HTMLElement;
      // 버튼이 없는 모바일은 숫자 양쪽 안쪽 여백이 같고(pl-3 pr-3), 데스크톱은 버튼 쪽을 좁힌다.
      expect(chip).toHaveClass('pl-3', 'pr-3', 'xl:pl-0.5', 'py-1', 'xl:py-0.5');
    });

    it('모바일에서도 5초 자동 넘김은 그대로 돈다(버튼만 숨긴다)', () => {
      vi.useFakeTimers();
      try {
        renderInRouter(<ConsumerHomePage banners={BANNERS} sections={[]} />);

        act(() => {
          vi.advanceTimersByTime(5000);
        });
        expect(screen.getByText('둘째')).toBeInTheDocument();
      } finally {
        vi.useRealTimers();
      }
    });

    it('1920px(120rem) 이상에서는 이미지를 1920 폭으로 가운데 두고 좌우 가장자리를 마스크로 잇는다', () => {
      renderInRouter(<ConsumerHomePage banners={IMAGE_BANNERS} sections={[]} />);

      const picture = screen
        .getByRole('region', { name: '오늘의 장보기' })
        .querySelector('picture') as HTMLElement;
      expect(picture).toHaveClass(
        'inset-0',
        'min-[120rem]:right-auto',
        'min-[120rem]:left-1/2',
        'min-[120rem]:w-[1920px]',
        'min-[120rem]:-translate-x-1/2',
        'banner-edge-fade',
      );
    });
  });

  describe('ROC-278: 자동 넘김', () => {
    const AUTOPLAY_MS = 5000;
    const originalMatchMedia = window.matchMedia;

    /** jsdom에는 matchMedia가 없다. 질의 문자열에 포함된 조건만 참으로 돌려주는 것으로 대신한다. */
    function mockMatchMedia(trueQueries: string[]) {
      window.matchMedia = vi.fn((query: string) => ({
        matches: trueQueries.some((text) => query.includes(text)),
        media: query,
        addEventListener: () => {},
        removeEventListener: () => {},
      })) as unknown as typeof window.matchMedia;
    }

    function advance(ms: number) {
      act(() => {
        vi.advanceTimersByTime(ms);
      });
    }

    function renderCarousel(banners: HomeBanner[] = BANNERS) {
      renderInRouter(<ConsumerHomePage banners={banners} sections={[]} />);
      return screen.getByRole('region', { name: '오늘의 장보기' });
    }

    /** 마우스로 올리거나 내린다(pointerType이 mouse일 때만 멈춤 조건이다). */
    function hoverWith(element: HTMLElement, pointerType: string) {
      fireEvent.pointerEnter(element, { pointerType });
    }
    function leaveWith(element: HTMLElement, pointerType: string) {
      fireEvent.pointerLeave(element, { pointerType });
    }

    /**
     * 키보드로 포커스를 옮긴다. 실제로 focus()를 불러야 `:focus-visible`이 맞는다.
     * 반대로 fireEvent.focus는 요소를 실제로 포커스하지 않아 마우스 클릭으로 생긴 포커스와 같게 보인다(`:focus-visible` 아님).
     */
    function focusByKeyboard(element: HTMLElement) {
      // 브라우저처럼 jsdom도 마지막 입력이 포인터였으면 포커스를 :focus-visible로 치지 않는다. Tab 키를 먼저 눌러 키보드 입력으로 되돌린다.
      fireEvent.keyDown(document.body, { key: 'Tab' });
      act(() => element.focus());
    }
    function blurByKeyboard(element: HTMLElement) {
      act(() => element.blur());
    }

    beforeEach(() => {
      vi.useFakeTimers();
    });

    afterEach(() => {
      vi.useRealTimers();
      window.matchMedia = originalMatchMedia;
    });

    it('5초마다 다음 배너로 넘어가고, 마지막 다음은 처음으로 돌아간다', () => {
      renderCarousel();

      advance(AUTOPLAY_MS - 1);
      expect(screen.getByText('첫째')).toBeInTheDocument();
      advance(1);
      expect(screen.getByText('둘째')).toBeInTheDocument();
      expect(screen.getByText('02 / 02')).toBeInTheDocument();
      advance(AUTOPLAY_MS);
      expect(screen.getByText('첫째')).toBeInTheDocument();
    });

    it('사용자가 화살표로 넘기면 5초를 새로 센다', () => {
      renderCarousel();

      advance(3000);
      fireEvent.click(screen.getByRole('button', { name: '다음 배너' }));
      expect(screen.getByText('둘째')).toBeInTheDocument();
      advance(4000);
      expect(screen.getByText('둘째')).toBeInTheDocument();
      advance(1000);
      expect(screen.getByText('첫째')).toBeInTheDocument();
    });

    it('마우스를 올리면 멈추고, 내리면 다시 5초를 센다', () => {
      const carousel = renderCarousel();

      hoverWith(carousel, 'mouse');
      advance(AUTOPLAY_MS * 3);
      expect(screen.getByText('첫째')).toBeInTheDocument();
      leaveWith(carousel, 'mouse');
      advance(AUTOPLAY_MS - 1);
      expect(screen.getByText('첫째')).toBeInTheDocument();
      advance(1);
      expect(screen.getByText('둘째')).toBeInTheDocument();
    });

    it('터치·펜으로 배너를 눌러도 멈추지 않는다(마우스일 때만 hover로 멈춘다)', () => {
      const carousel = renderCarousel();

      hoverWith(carousel, 'touch');
      advance(AUTOPLAY_MS);
      expect(screen.getByText('둘째')).toBeInTheDocument();
      hoverWith(carousel, 'pen');
      advance(AUTOPLAY_MS);
      expect(screen.getByText('첫째')).toBeInTheDocument();
    });

    it('키보드 포커스가 배너 안에 있으면 멈추고, 배너 밖으로 나가면 다시 센다', () => {
      renderCarousel();
      const previous = screen.getByRole('button', { name: '이전 배너' });
      const next = screen.getByRole('button', { name: '다음 배너' });

      focusByKeyboard(next);
      advance(AUTOPLAY_MS * 3);
      expect(screen.getByText('첫째')).toBeInTheDocument();
      // 배너 안 다른 요소로 옮겨 가는 것은 밖으로 나간 것이 아니다.
      focusByKeyboard(previous);
      advance(AUTOPLAY_MS);
      expect(screen.getByText('첫째')).toBeInTheDocument();
      blurByKeyboard(previous);
      advance(AUTOPLAY_MS);
      expect(screen.getByText('둘째')).toBeInTheDocument();
    });

    it('마우스 클릭으로 생긴 포커스는 멈춤 조건이 아니다(화살표를 눌러도 계속 넘어간다)', () => {
      renderCarousel();
      const next = screen.getByRole('button', { name: '다음 배너' });

      fireEvent.focus(next);
      fireEvent.click(next);
      expect(screen.getByText('둘째')).toBeInTheDocument();
      advance(AUTOPLAY_MS);
      expect(screen.getByText('첫째')).toBeInTheDocument();
    });

    it('순서 칩 안의 버튼으로 멈추면 다시 누를 때까지 멈춘다(버튼 이름이 바뀐다)', () => {
      renderCarousel();
      const chip = screen.getByText('01 / 02').parentElement as HTMLElement;

      const stop = within(chip).getByRole('button', { name: '자동 넘김 멈추기' });
      fireEvent.click(stop);
      advance(AUTOPLAY_MS * 4);
      expect(screen.getByText('첫째')).toBeInTheDocument();
      const start = within(chip).getByRole('button', { name: '자동 넘김 시작' });
      expect(within(chip).queryByRole('button', { name: '자동 넘김 멈추기' })).toBeNull();
      fireEvent.click(start);
      advance(AUTOPLAY_MS);
      expect(screen.getByText('둘째')).toBeInTheDocument();
    });

    it('마우스로 멈추기→시작을 눌러 포커스가 버튼에 남아도 5초 뒤 다음 배너로 넘어간다', () => {
      renderCarousel();
      const chip = screen.getByText('01 / 02').parentElement as HTMLElement;
      const toggle = within(chip).getByRole('button', { name: /자동 넘김/ });

      // 마우스로 누르면 mousedown에서 포커스가 버튼으로 간다(키보드 포커스는 아님).
      fireEvent.focus(toggle);
      fireEvent.click(toggle);
      expect(toggle).toHaveAccessibleName('자동 넘김 시작');
      advance(AUTOPLAY_MS * 2);
      expect(screen.getByText('첫째')).toBeInTheDocument();
      fireEvent.click(toggle);
      expect(toggle).toHaveAccessibleName('자동 넘김 멈추기');
      advance(AUTOPLAY_MS - 1);
      expect(screen.getByText('첫째')).toBeInTheDocument();
      advance(1);
      expect(screen.getByText('둘째')).toBeInTheDocument();
      advance(AUTOPLAY_MS);
      expect(screen.getByText('첫째')).toBeInTheDocument();
    });

    it('키보드로 시작을 눌러 포커스가 칩 버튼에 있어도 돌고, 다른 요소로 키보드 포커스가 옮겨 가면 다시 멈춘다', () => {
      renderCarousel();
      const chip = screen.getByText('01 / 02').parentElement as HTMLElement;
      const toggle = within(chip).getByRole('button', { name: '자동 넘김 멈추기' });
      const previous = screen.getByRole('button', { name: '이전 배너' });

      focusByKeyboard(toggle);
      advance(AUTOPLAY_MS * 2);
      expect(screen.getByText('첫째')).toBeInTheDocument(); // 키보드 포커스라 멈춰 있다
      fireEvent.click(toggle); // 멈추기
      fireEvent.click(toggle); // 시작
      expect(toggle).toHaveAccessibleName('자동 넘김 멈추기');
      advance(AUTOPLAY_MS);
      expect(screen.getByText('둘째')).toBeInTheDocument();
      focusByKeyboard(previous);
      advance(AUTOPLAY_MS * 2);
      expect(screen.getByText('둘째')).toBeInTheDocument();
      blurByKeyboard(previous);
      advance(AUTOPLAY_MS);
      expect(screen.getByText('첫째')).toBeInTheDocument();
    });

    it('마우스를 올린 채 시작을 누르면 hover가 있어도 돌고, 마우스가 나갔다 다시 들어오면 다시 멈춘다', () => {
      const carousel = renderCarousel();
      const toggle = within(carousel).getByRole('button', { name: '자동 넘김 멈추기' });

      hoverWith(carousel, 'mouse');
      fireEvent.click(toggle); // 멈추기
      fireEvent.click(toggle); // 시작
      advance(AUTOPLAY_MS);
      expect(screen.getByText('둘째')).toBeInTheDocument();
      leaveWith(carousel, 'mouse');
      hoverWith(carousel, 'mouse');
      advance(AUTOPLAY_MS * 2);
      expect(screen.getByText('둘째')).toBeInTheDocument();
    });

    it('자동 넘김 버튼이 캐러셀 안 첫 번째 컨트롤이라 탭 순서에서 가장 먼저 닿는다', () => {
      const carousel = renderCarousel();

      const controls = Array.from(carousel.querySelectorAll<HTMLElement>('button, a[href]')).map(
        (element) => element.getAttribute('aria-label') ?? element.textContent,
      );
      expect(controls[0]).toBe('자동 넘김 멈추기');
      expect(controls.slice(1)).toEqual(['이전 배너', '보기', '둘러보기', '다음 배너']);
    });

    it('prefers-reduced-motion이면 자동으로 시작하지 않고, 시작 버튼을 누르면 넘어간다', () => {
      mockMatchMedia(['prefers-reduced-motion']);
      renderCarousel();

      advance(AUTOPLAY_MS * 3);
      expect(screen.getByText('첫째')).toBeInTheDocument();
      fireEvent.click(screen.getByRole('button', { name: '자동 넘김 시작' }));
      advance(AUTOPLAY_MS);
      expect(screen.getByText('둘째')).toBeInTheDocument();
    });

    it('배너가 한 장이면 자동 넘김도 버튼도 없다', () => {
      const carousel = renderCarousel(BANNERS.slice(0, 1));

      advance(AUTOPLAY_MS * 3);
      expect(screen.getByText('첫째')).toBeInTheDocument();
      expect(within(carousel).queryByRole('button', { name: /자동 넘김/ })).toBeNull();
    });

    it('자동으로 넘기는 동안은 슬라이드 내용 알림(aria-live)을 끄고, 멈추면(마우스·키보드 포커스·멈춤 버튼·동작 줄이기) polite로 켠다', () => {
      const carousel = renderCarousel();
      const slide = screen.getByText('첫째').closest('[aria-live]') as HTMLElement;
      const next = screen.getByRole('button', { name: '다음 배너' });

      expect(slide).toHaveAttribute('aria-live', 'off');
      hoverWith(carousel, 'mouse');
      expect(slide).toHaveAttribute('aria-live', 'polite');
      leaveWith(carousel, 'mouse');
      expect(slide).toHaveAttribute('aria-live', 'off');
      focusByKeyboard(next);
      expect(slide).toHaveAttribute('aria-live', 'polite');
      blurByKeyboard(next);
      expect(slide).toHaveAttribute('aria-live', 'off');
      fireEvent.click(screen.getByRole('button', { name: '자동 넘김 멈추기' }));
      expect(slide).toHaveAttribute('aria-live', 'polite');
    });

    it('동작 줄이기(자동 넘김 꺼짐)이면 슬라이드 내용 알림은 처음부터 polite라 직접 넘긴 내용을 읽는다', () => {
      mockMatchMedia(['prefers-reduced-motion']);
      renderCarousel();

      const slide = screen.getByText('첫째').closest('[aria-live]');
      expect(slide).toHaveAttribute('aria-live', 'polite');
    });
  });

  describe('ROC-278: 모바일 스와이프', () => {
    const THREE: HomeBanner[] = ['첫째', '둘째', '셋째'].map((title, index) => ({
      id: `s-${index}`,
      kicker: '오늘의 장보기',
      title,
      description: '설명',
      actionLabel: '둘러보기',
      mobileActionLabel: '보기',
      to: '/shop',
    }));
    const AUTOPLAY_MS = 5000;
    const originalMatchMedia = window.matchMedia;

    function LocationProbe() {
      return <p data-testid="location">{useLocation().pathname}</p>;
    }

    function renderSwipeable(banners: HomeBanner[] = THREE) {
      render(
        <MemoryRouter>
          <ConsumerHomePage banners={banners} sections={[]} />
          <LocationProbe />
        </MemoryRouter>,
      );
      return screen.getByRole('region', { name: '오늘의 장보기' });
    }

    function pointer(
      type: 'pointerDown' | 'pointerMove' | 'pointerUp' | 'pointerCancel',
      element: Element,
      x: number,
      y: number,
      pointerType = 'touch',
      pointerId = 1,
      isPrimary = true,
    ) {
      fireEvent[type](element, { pointerId, pointerType, clientX: x, clientY: y, isPrimary });
    }

    /** 손가락을 (startX, startY)에 댔다가 (+dx, +dy)만큼 끌고 뗀다. */
    function swipe(element: Element, dx: number, dy = 0, pointerType = 'touch') {
      pointer('pointerDown', element, 200, 100, pointerType);
      pointer('pointerMove', element, 200 + dx / 2, 100 + dy / 2, pointerType);
      pointer('pointerMove', element, 200 + dx, 100 + dy, pointerType);
      pointer('pointerUp', element, 200 + dx, 100 + dy, pointerType);
    }

    function advance(ms: number) {
      act(() => {
        vi.advanceTimersByTime(ms);
      });
    }

    beforeEach(() => {
      vi.useFakeTimers();
    });

    afterEach(() => {
      vi.useRealTimers();
      window.matchMedia = originalMatchMedia;
    });

    it('배너를 세로 스크롤은 막지 않고 가로로만 끌게 하는 touch-action(pan-y, 핀치 확대 허용)을 둔다', () => {
      const carousel = renderSwipeable();

      expect(carousel).toHaveClass('touch-pan-y', 'touch-pinch-zoom');
    });

    it('왼쪽으로 스와이프하면 다음 배너, 오른쪽으로 스와이프하면 이전 배너로 넘어가고 끝에서는 순환한다', () => {
      const carousel = renderSwipeable();

      swipe(carousel, -60);
      expect(screen.getByText('둘째')).toBeInTheDocument();
      swipe(carousel, -60);
      expect(screen.getByText('셋째')).toBeInTheDocument();
      swipe(carousel, -60); // 마지막 다음은 처음
      expect(screen.getByText('첫째')).toBeInTheDocument();
      swipe(carousel, 60); // 처음 이전은 마지막
      expect(screen.getByText('셋째')).toBeInTheDocument();
      swipe(carousel, 60);
      expect(screen.getByText('둘째')).toBeInTheDocument();
    });

    it('이동 거리가 모자라거나(50px 미만) 세로 이동이 더 크면 넘기지 않는다', () => {
      const carousel = renderSwipeable();

      swipe(carousel, -30);
      expect(screen.getByText('첫째')).toBeInTheDocument();
      swipe(carousel, -60, 80);
      expect(screen.getByText('첫째')).toBeInTheDocument();
      swipe(carousel, 60, -60); // 가로와 세로가 같으면 가로가 더 크지 않으므로 넘기지 않는다
      expect(screen.getByText('첫째')).toBeInTheDocument();
      swipe(carousel, -60, 20);
      expect(screen.getByText('둘째')).toBeInTheDocument();
    });

    it('손가락이 닿아 있는 동안은 자동 넘김을 멈추고, 떼면(또는 취소되면) 다시 5초를 센다', () => {
      const carousel = renderSwipeable();

      pointer('pointerDown', carousel, 200, 100);
      advance(AUTOPLAY_MS * 3);
      expect(screen.getByText('첫째')).toBeInTheDocument();
      pointer('pointerUp', carousel, 200, 100);
      advance(AUTOPLAY_MS - 1);
      expect(screen.getByText('첫째')).toBeInTheDocument();
      advance(1);
      expect(screen.getByText('둘째')).toBeInTheDocument();

      // 세로 스크롤을 브라우저가 가져가면 pointercancel이 온다.
      pointer('pointerDown', carousel, 200, 100);
      advance(AUTOPLAY_MS * 2);
      expect(screen.getByText('둘째')).toBeInTheDocument();
      pointer('pointerCancel', carousel, 200, 130);
      advance(AUTOPLAY_MS);
      expect(screen.getByText('셋째')).toBeInTheDocument();
    });

    it('스와이프로 넘기면 5초를 새로 센다', () => {
      const carousel = renderSwipeable();

      advance(4000);
      swipe(carousel, -60);
      expect(screen.getByText('둘째')).toBeInTheDocument();
      advance(AUTOPLAY_MS - 1);
      expect(screen.getByText('둘째')).toBeInTheDocument();
      advance(1);
      expect(screen.getByText('셋째')).toBeInTheDocument();
    });

    it('짧은 탭은 스와이프가 아니라서 "보기" 링크가 그대로 동작한다', () => {
      renderSwipeable();
      const link = screen.getByRole('link', { name: '보기' });

      pointer('pointerDown', link, 200, 100);
      pointer('pointerUp', link, 202, 101);
      fireEvent.click(link);

      expect(screen.getByTestId('location')).toHaveTextContent('/shop');
      expect(screen.getByText('첫째')).toBeInTheDocument();
    });

    it('스와이프로 넘긴 직후에는 손가락 아래 링크 클릭을 막고, 곧바로 이어지는 다음 탭은 막지 않는다', () => {
      renderSwipeable();
      const link = screen.getByRole('link', { name: '보기' });

      swipe(link, -80);
      fireEvent.click(link);
      expect(screen.getByTestId('location')).toHaveTextContent('/');
      expect(screen.getByText('둘째')).toBeInTheDocument();

      // 막는 것은 그 한 번뿐이다. 다음 탭(pointerdown)부터는 링크가 동작한다.
      pointer('pointerDown', link, 200, 100);
      pointer('pointerUp', link, 200, 100);
      fireEvent.click(link);
      expect(screen.getByTestId('location')).toHaveTextContent('/shop');
    });

    it('스와이프 직후 일정 시간이 지나면(키보드 Enter 같은 클릭) 링크를 막지 않는다', () => {
      renderSwipeable();
      const link = screen.getByRole('link', { name: '보기' });

      swipe(link, -80);
      advance(600);
      fireEvent.click(link);
      expect(screen.getByTestId('location')).toHaveTextContent('/shop');
    });

    it('마우스로 끌어도 넘기지 않는다(링크 클릭·글자 선택을 방해하지 않는다)', () => {
      const carousel = renderSwipeable();

      swipe(carousel, -120, 0, 'mouse');
      expect(screen.getByText('첫째')).toBeInTheDocument();
      swipe(carousel, 120, 0, 'mouse');
      expect(screen.getByText('첫째')).toBeInTheDocument();
    });

    it('펜도 터치처럼 스와이프로 넘긴다', () => {
      const carousel = renderSwipeable();

      swipe(carousel, -60, 0, 'pen');
      expect(screen.getByText('둘째')).toBeInTheDocument();
    });

    it('두 번째 손가락(isPrimary가 아닌 터치)은 무시하고 처음 닿은 손가락만 본다', () => {
      const carousel = renderSwipeable();

      pointer('pointerDown', carousel, 200, 100, 'touch', 1);
      pointer('pointerDown', carousel, 100, 100, 'touch', 2, false);
      pointer('pointerUp', carousel, 20, 100, 'touch', 2, false);
      expect(screen.getByText('첫째')).toBeInTheDocument();
      pointer('pointerUp', carousel, 120, 100, 'touch', 1);
      expect(screen.getByText('둘째')).toBeInTheDocument();
    });

    it('pointerup·pointercancel이 유실돼도 새로 닿은 primary 터치가 이전 시작점을 덮어쓰고, 떼면 자동 넘김이 다시 돈다', () => {
      const carousel = renderSwipeable();

      pointer('pointerDown', carousel, 200, 100, 'touch', 1); // up/cancel이 오지 않는다
      advance(AUTOPLAY_MS * 2);
      expect(screen.getByText('첫째')).toBeInTheDocument(); // 닿은 채로 간주해 멈춰 있다
      pointer('pointerDown', carousel, 200, 100, 'touch', 2);
      pointer('pointerUp', carousel, 120, 100, 'touch', 2);
      expect(screen.getByText('둘째')).toBeInTheDocument(); // 새 터치가 정상적으로 스와이프된다
      advance(AUTOPLAY_MS);
      expect(screen.getByText('셋째')).toBeInTheDocument(); // 뗀 뒤 자동 넘김이 재개됐다
    });

    it('포인터 캡처를 잃거나(lostpointercapture) 창이 포커스를 잃으면(blur) 터치 중 상태를 풀어 자동 넘김을 되살린다', () => {
      const carousel = renderSwipeable();

      pointer('pointerDown', carousel, 200, 100);
      advance(AUTOPLAY_MS * 2);
      expect(screen.getByText('첫째')).toBeInTheDocument();
      fireEvent.lostPointerCapture(carousel, { pointerId: 1 });
      advance(AUTOPLAY_MS);
      expect(screen.getByText('둘째')).toBeInTheDocument();

      pointer('pointerDown', carousel, 200, 100);
      advance(AUTOPLAY_MS * 2);
      expect(screen.getByText('둘째')).toBeInTheDocument();
      fireEvent.blur(window);
      advance(AUTOPLAY_MS);
      expect(screen.getByText('셋째')).toBeInTheDocument();
    });

    it('스와이프 직후 언마운트하면 클릭 막음 타이머와 자동 넘김 타이머가 남지 않는다', () => {
      render(
        <MemoryRouter>
          <ConsumerHomePage banners={THREE} sections={[]} />
        </MemoryRouter>,
      );
      const carousel = screen.getByRole('region', { name: '오늘의 장보기' });

      swipe(carousel, -80); // 500ms 클릭 막음 타이머가 걸린다
      expect(vi.getTimerCount()).toBeGreaterThan(0);
      cleanup();
      expect(vi.getTimerCount()).toBe(0);
    });

    it('동작 줄이기(prefers-reduced-motion)여도 스와이프로는 넘길 수 있다(자동 넘김만 꺼진다)', () => {
      window.matchMedia = vi.fn((query: string) => ({
        matches: query.includes('prefers-reduced-motion'),
        media: query,
        addEventListener: () => {},
        removeEventListener: () => {},
      })) as unknown as typeof window.matchMedia;
      const carousel = renderSwipeable();

      advance(AUTOPLAY_MS * 2);
      expect(screen.getByText('첫째')).toBeInTheDocument();
      swipe(carousel, -60);
      expect(screen.getByText('둘째')).toBeInTheDocument();
      swipe(carousel, 60);
      expect(screen.getByText('첫째')).toBeInTheDocument();
    });

    it('배너가 한 장이면 스와이프해도 넘기지 않는다', () => {
      const carousel = renderSwipeable(THREE.slice(0, 1));

      swipe(carousel, -80);
      expect(screen.getByText('첫째')).toBeInTheDocument();
    });
  });

  describe('ROC-278: 넘김 전환·다음 배너 이미지 미리 받기', () => {
    const IMAGE_BANNERS: HomeBanner[] = BANNERS.map((banner, index) => ({
      ...banner,
      image: { desktop: `/img/b-${index}-desktop.webp`, mobile: `/img/b-${index}-mobile.webp` },
    }));
    const originalMatchMedia = window.matchMedia;
    let preloaded: string[] = [];

    class FakeImage {
      set src(value: string) {
        preloaded.push(value);
      }
    }

    beforeEach(() => {
      preloaded = [];
      vi.stubGlobal('Image', FakeImage);
    });

    afterEach(() => {
      vi.unstubAllGlobals();
      window.matchMedia = originalMatchMedia;
    });

    it('현재 배너가 보이면 다음 배너 이미지를 미리 받고, 넘기면 그 다음 배너 이미지를 받는다(모바일 파일)', () => {
      renderInRouter(<ConsumerHomePage banners={IMAGE_BANNERS} sections={[]} />);

      expect(preloaded).toEqual(['/img/b-1-mobile.webp']);
      fireEvent.click(screen.getByRole('button', { name: '다음 배너' }));
      expect(preloaded).toEqual(['/img/b-1-mobile.webp', '/img/b-0-mobile.webp']);
    });

    it('데스크톱 너비(1280 이상)이면 데스크톱 파일만 미리 받는다', () => {
      window.matchMedia = vi.fn((query: string) => ({
        matches: query.includes('min-width'),
        media: query,
        addEventListener: () => {},
        removeEventListener: () => {},
      })) as unknown as typeof window.matchMedia;
      renderInRouter(<ConsumerHomePage banners={IMAGE_BANNERS} sections={[]} />);

      expect(preloaded).toEqual(['/img/b-1-desktop.webp']);
    });

    it('배너가 한 장이거나 이미지가 없으면 미리 받지 않는다', () => {
      const view = renderInRouter(<ConsumerHomePage banners={IMAGE_BANNERS.slice(0, 1)} />);
      view.unmount();
      renderInRouter(<ConsumerHomePage banners={BANNERS} />);

      expect(preloaded).toEqual([]);
    });

    it('배경 이미지는 짧은 페이드로 나타나고, 동작 줄이기 설정이면 애니메이션을 끈다', () => {
      renderInRouter(<ConsumerHomePage banners={IMAGE_BANNERS} sections={[]} />);

      const picture = screen
        .getByRole('region', { name: '오늘의 장보기' })
        .querySelector('picture');
      expect(picture).toHaveClass('animate-banner-fade', 'motion-reduce:animate-none');
    });
  });

  it('ROC-271: 월드컵 참여 버튼은 상품 월드컵 목록으로 가는 링크다', () => {
    renderInRouter(<ConsumerHomePage sections={[makeSection(4, '가분류', 1)]} />);

    for (const name of ['참여', '참여하기']) {
      expect(screen.getByRole('link', { name })).toHaveAttribute('href', '/worldcup');
    }
  });

  it('ROC-321: 월드컵 홍보 카드는 대결 장식(스크린리더에서 숨김)과 주요 행동(primary) 버튼을 두고, 고정 질문 문구를 쓰지 않는다', () => {
    renderInRouter(<ConsumerHomePage sections={[makeSection(4, '가분류', 1)]} />);

    const promo = screen.getByRole('region', { name: '상품 월드컵' });
    const motif = within(promo).getByText('VS').closest('[aria-hidden="true"]');
    expect(motif).not.toBeNull();
    for (const name of ['참여', '참여하기']) {
      expect(within(promo).getByRole('link', { name })).toHaveClass(
        'bg-primary',
        'text-on-primary',
      );
    }
    expect(within(promo).getByText('두 상품 중 마음에 드는 쪽 고르기')).toBeInTheDocument();
    expect(within(promo).queryByText(/더 나왔으면/)).not.toBeInTheDocument();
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
