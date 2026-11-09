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

  it('월드컵 화면이 없으면 참여 버튼을 누를 수 없음으로 알린다', () => {
    renderInRouter(<ConsumerHomePage sections={[makeSection(4, '가분류', 1)]} />);

    for (const name of ['참여', '참여하기']) {
      expect(screen.getByRole('button', { name })).toHaveAttribute('aria-disabled', 'true');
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
