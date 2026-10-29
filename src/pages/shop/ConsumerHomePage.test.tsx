import { fireEvent, screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import type { ProductSummary } from '../../components/shop/productTypes';
import { renderInRouter } from '../../test/renderInRouter';
import { ConsumerHomePage, HOME_SECTION_SIZE, type HomeBanner } from './ConsumerHomePage';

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
  it('신상품·많이 찾는 상품 섹션을 나누고 섹션마다 최대 4개를 보여 준다', () => {
    renderInRouter(
      <ConsumerHomePage
        ageGroupLabel="20대"
        newProducts={makeProducts('신상', 6)}
        popularProducts={makeProducts('인기', 2)}
      />,
    );

    const newSection = screen.getByRole('region', { name: '20대가 좋아할 신상품' });
    expect(within(newSection).getAllByRole('listitem')).toHaveLength(HOME_SECTION_SIZE);
    expect(
      within(newSection).getByRole('link', { name: '20대가 좋아할 신상품 전체보기' }),
    ).toHaveAttribute('href', '/shop');
    const popularSection = screen.getByRole('region', { name: '함께 비교해 보세요' });
    expect(within(popularSection).getAllByRole('listitem')).toHaveLength(2);
    // 상품 유형 배지를 두지 않는다(D21).
    expect(screen.queryByText(/출시 예정|기존 상품/)).not.toBeInTheDocument();
  });

  it('연령대가 없으면 신상품 기본 제목을 쓰고, 빈 섹션은 그리지 않는다', () => {
    renderInRouter(<ConsumerHomePage newProducts={makeProducts('신상', 1)} />);

    expect(screen.getByRole('heading', { level: 2, name: '새로 나온 신상품' })).toBeInTheDocument();
    expect(screen.queryByRole('region', { name: '함께 비교해 보세요' })).not.toBeInTheDocument();
  });

  it('배너는 이전·다음 버튼으로 넘기고 순서를 01 / 02 형식으로 보여 준다', () => {
    renderInRouter(<ConsumerHomePage banners={BANNERS} newProducts={makeProducts('신상', 1)} />);

    expect(screen.getAllByText('01 / 02').length).toBeGreaterThan(0);
    expect(screen.getByText('첫째')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: '다음 배너' }));
    expect(screen.getByText('둘째')).toBeInTheDocument();
    expect(screen.getAllByText('02 / 02').length).toBeGreaterThan(0);
    fireEvent.click(screen.getByRole('button', { name: '다음 배너' }));
    expect(screen.getByText('첫째')).toBeInTheDocument();
  });

  it('월드컵 화면이 없으면 참여 버튼을 누를 수 없음으로 알린다', () => {
    renderInRouter(<ConsumerHomePage newProducts={makeProducts('신상', 1)} />);

    for (const name of ['참여', '참여하기']) {
      expect(screen.getByRole('button', { name })).toHaveAttribute('aria-disabled', 'true');
    }
  });

  it('불러오는 중·조회 오류·진열 상품 없음 상태를 보여 준다', () => {
    const { unmount } = renderInRouter(<ConsumerHomePage isLoading />);
    expect(screen.getByRole('status')).toHaveTextContent('홈 상품을 불러오는 중');
    unmount();

    const errorView = renderInRouter(<ConsumerHomePage errorMessage="" />);
    expect(screen.getByRole('alert')).toHaveTextContent('상품을 불러오지 못했어요.');
    errorView.unmount();

    renderInRouter(<ConsumerHomePage />);
    expect(screen.getByRole('heading', { name: '아직 진열된 상품이 없어요' })).toBeInTheDocument();
  });
});
