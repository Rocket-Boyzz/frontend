import { fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { describe, expect, it, vi } from 'vitest';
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

    fireEvent.mouseEnter(screen.getByRole('button', { name: '카테고리' }));

    const menu = within(screen.getByRole('navigation', { name: '전체 카테고리' }));
    expect(menu.getByRole('link', { name: /과자\/떡\/베이커리/ })).toHaveAttribute(
      'href',
      '/shop?categoryId=2',
    );
  });
});
