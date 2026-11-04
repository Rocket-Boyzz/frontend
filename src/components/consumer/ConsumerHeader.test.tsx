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

    fireEvent.mouseEnter(screen.getByRole('button', { name: '카테고리' }));

    const menu = within(screen.getByRole('navigation', { name: '전체 카테고리' }));
    expect(menu.getByRole('link', { name: /과자\/떡\/베이커리/ })).toHaveAttribute(
      'href',
      '/shop?categoryId=2',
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
