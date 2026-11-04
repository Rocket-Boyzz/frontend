import { fireEvent, screen, within } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { SHOP_CATEGORY_MOCKS } from '../../pages/shop/categoryMocks';
import { renderInRouter } from '../../test/renderInRouter';
import { CategorySheet } from './CategorySheet';

function renderSheet(onClose = vi.fn()) {
  renderInRouter(<CategorySheet categories={SHOP_CATEGORY_MOCKS.items} onClose={onClose} />);
  return onClose;
}

describe('CategorySheet 모바일 카테고리 전체 화면 (ROC-35, Figma 187:2159)', () => {
  it('ROC-35: 카테고리 이름의 전체 화면 대화상자로 열린다', () => {
    renderSheet();

    expect(screen.getByRole('dialog', { name: '카테고리' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: '닫기' })).toBeInTheDocument();
  });

  it('ROC-35: 대분류 탭은 가공식품만 고를 수 있고 나머지는 준비 중으로 비활성이다', () => {
    renderSheet();

    const tabs = within(screen.getByRole('group', { name: '대분류' }));
    expect(tabs.getByRole('button', { name: '가공식품' })).toHaveAttribute('aria-pressed', 'true');
    expect(tabs.getByRole('button', { name: '신선식품 · 준비 중' })).toBeDisabled();
    expect(tabs.getByRole('button', { name: '건강식품 · 준비 중' })).toBeDisabled();
  });

  it('ROC-35: 왼쪽에 중분류 13개, 오른쪽에 고른 중분류(처음은 라면/면류)의 소분류를 보여 준다', () => {
    renderSheet();

    const middles = within(screen.getByRole('list', { name: '중분류' }));
    expect(middles.getAllByRole('button')).toHaveLength(13);
    expect(middles.getByRole('button', { name: '라면/면류' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    expect(middles.getByRole('button', { name: '과자/떡/베이커리' })).toHaveAttribute(
      'aria-pressed',
      'false',
    );

    expect(screen.getByRole('heading', { name: '라면/면류' })).toBeInTheDocument();
    const subs = within(screen.getByRole('list', { name: '소분류' }));
    expect(subs.getAllByRole('link')).toHaveLength(10);
    expect(subs.getByRole('link', { name: /봉지라면/ })).toHaveAttribute(
      'href',
      '/shop?categoryId=201',
    );
    expect(screen.getByRole('link', { name: '전체 ›' })).toHaveAttribute(
      'href',
      '/shop?categoryId=1',
    );
  });

  it('ROC-35: 중분류를 누르면 그 중분류의 소분류로 바뀐다(마우스 오버가 없다)', () => {
    renderSheet();

    fireEvent.click(screen.getByRole('button', { name: '과자/떡/베이커리' }));

    expect(screen.getByRole('heading', { name: '과자/떡/베이커리' })).toBeInTheDocument();
    expect(within(screen.getByRole('list', { name: '소분류' })).getAllByRole('link')).toHaveLength(
      8,
    );
    expect(screen.getByRole('link', { name: '전체 ›' })).toHaveAttribute(
      'href',
      '/shop?categoryId=2',
    );
  });

  it('ROC-35: 소분류 링크와 전체 링크를 누르면 시트를 닫는다', () => {
    const onClose = renderSheet();

    fireEvent.click(screen.getByRole('link', { name: /봉지라면/ }));
    fireEvent.click(screen.getByRole('link', { name: '전체 ›' }));

    expect(onClose).toHaveBeenCalledTimes(2);
  });

  it('ROC-35: X 버튼과 Esc로 닫는다', () => {
    const onClose = renderSheet();

    fireEvent.click(screen.getByRole('button', { name: '닫기' }));
    fireEvent.keyDown(screen.getByRole('dialog'), { key: 'Escape' });

    expect(onClose).toHaveBeenCalledTimes(2);
  });
});
