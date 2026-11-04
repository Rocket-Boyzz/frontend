import { act, fireEvent, screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { SHOP_CATEGORY_MOCKS } from '../../pages/shop/categoryMocks';
import { renderInRouter } from '../../test/renderInRouter';
import { CategoryMenu } from './CategoryMenu';

const CATEGORIES = SHOP_CATEGORY_MOCKS.items;

function renderMenu(props: Partial<Parameters<typeof CategoryMenu>[0]> = {}) {
  return renderInRouter(<CategoryMenu categories={CATEGORIES} {...props} />);
}

function button() {
  return screen.getByRole('button', { name: '카테고리' });
}

function panel() {
  return screen.getByRole('navigation', { name: '전체 카테고리' });
}

describe('CategoryMenu 데스크톱 카테고리 메뉴 (ROC-35, Figma 185:107·187:1756·187:1965)', () => {
  it('ROC-35: 처음에는 닫혀 있고 메뉴를 그리지 않는다', () => {
    renderMenu();

    expect(button()).toHaveAttribute('aria-expanded', 'false');
    expect(screen.queryByRole('navigation', { name: '전체 카테고리' })).not.toBeInTheDocument();
  });

  it('ROC-35: 카테고리 버튼에 마우스를 올리면 펼쳐지고 버튼이 보라색(primary)으로 바뀐다', () => {
    renderMenu();

    fireEvent.mouseEnter(button());

    expect(button()).toHaveAttribute('aria-expanded', 'true');
    expect(button()).toHaveAttribute('aria-controls', panel().id);
    expect(button()).toHaveClass('bg-primary');
  });

  it('ROC-35: 마우스가 버튼과 메뉴 밖으로 나가면 닫힌다', () => {
    const { container } = renderMenu();
    fireEvent.mouseEnter(button());

    fireEvent.mouseLeave(container.firstElementChild as Element);

    expect(screen.queryByRole('navigation', { name: '전체 카테고리' })).not.toBeInTheDocument();
    expect(button()).toHaveAttribute('aria-expanded', 'false');
  });

  it('ROC-35: 대분류는 운영 중인 가공식품만 고를 수 있고 나머지는 준비 중으로 보여 준다', () => {
    renderMenu();
    fireEvent.mouseEnter(button());

    const menu = within(panel());
    expect(menu.getByText('전체 카테고리')).toBeInTheDocument();
    expect(menu.getByText('지금은 가공식품을 운영해요')).toBeInTheDocument();
    expect(menu.getByRole('button', { name: /가공식품/ })).toHaveAttribute('aria-pressed', 'true');
    for (const name of ['신선식품', '건강식품']) {
      expect(menu.getByText(name)).toBeInTheDocument();
      expect(menu.queryByRole('button', { name: new RegExp(name) })).not.toBeInTheDocument();
    }
    expect(menu.getAllByText('준비 중')).toHaveLength(2);
  });

  it('ROC-35: 중분류 13개를 링크로 보여 주고 처음에는 소분류가 있는 첫 중분류(라면/면류)를 고른 상태다', () => {
    renderMenu();
    fireEvent.mouseEnter(button());

    const middles = within(panel()).getByRole('list', { name: '중분류' });
    const links = within(middles).getAllByRole('link');
    expect(links).toHaveLength(13);
    expect(links[0]).toHaveTextContent('생수/탄산수');
    const ramen = within(middles).getByRole('link', { name: /라면\/면류/ });
    expect(ramen).toHaveAttribute('href', '/shop?categoryId=1');
    expect(ramen).toHaveAttribute('aria-current', 'true');

    const subs = within(panel()).getByRole('list', { name: '소분류' });
    expect(within(subs).getAllByRole('link')).toHaveLength(10);
    expect(within(subs).getByRole('link', { name: '봉지라면' })).toHaveAttribute(
      'href',
      '/shop?categoryId=201',
    );
    expect(within(panel()).getByRole('heading', { name: '라면/면류' })).toBeInTheDocument();
    expect(within(panel()).getByRole('link', { name: '전체보기 ›' })).toHaveAttribute(
      'href',
      '/shop?categoryId=1',
    );
  });

  it('ROC-35: 다른 중분류에 마우스를 올리면 그 중분류의 소분류로 바뀐다', () => {
    renderMenu();
    fireEvent.mouseEnter(button());

    fireEvent.mouseEnter(within(panel()).getByRole('link', { name: /과자\/떡\/베이커리/ }));

    expect(within(panel()).getByRole('heading', { name: '과자/떡/베이커리' })).toBeInTheDocument();
    const subs = within(panel()).getByRole('list', { name: '소분류' });
    expect(within(subs).getAllByRole('link')).toHaveLength(8);
    expect(within(subs).getByRole('link', { name: '스낵' })).toBeInTheDocument();
    expect(within(subs).queryByRole('link', { name: '봉지라면' })).not.toBeInTheDocument();
    expect(within(panel()).getByRole('link', { name: '전체보기 ›' })).toHaveAttribute(
      'href',
      '/shop?categoryId=2',
    );
  });

  it('ROC-35: 키보드로 중분류에 포커스를 옮겨도 소분류가 바뀐다', () => {
    renderMenu();
    fireEvent.mouseEnter(button());

    fireEvent.focus(within(panel()).getByRole('link', { name: /과자\/떡\/베이커리/ }));

    expect(within(panel()).getByRole('heading', { name: '과자/떡/베이커리' })).toBeInTheDocument();
  });

  it('ROC-35: 소분류가 없는 중분류는 소분류 목록 없이 이름과 전체보기만 보여 준다', () => {
    renderMenu();
    fireEvent.mouseEnter(button());

    fireEvent.mouseEnter(within(panel()).getByRole('link', { name: /조미료/ }));

    expect(within(panel()).getByRole('heading', { name: '조미료' })).toBeInTheDocument();
    expect(within(panel()).queryByRole('list', { name: '소분류' })).not.toBeInTheDocument();
    expect(within(panel()).getByRole('link', { name: '전체보기 ›' })).toBeInTheDocument();
  });

  it('ROC-35: 중분류에서 → 키를 누르면 소분류 첫 링크로 포커스가 가고, ← 키로 중분류로 돌아온다', () => {
    renderMenu();
    fireEvent.mouseEnter(button());
    const middle = within(panel()).getByRole('link', { name: new RegExp('과자/떡/베이커리') });
    act(() => middle.focus());

    fireEvent.keyDown(middle, { key: 'ArrowRight' });
    expect(within(panel()).getByRole('link', { name: '스낵' })).toHaveFocus();

    fireEvent.keyDown(document.activeElement as Element, { key: 'ArrowLeft' });
    expect(
      within(panel()).getByRole('link', { name: new RegExp('과자/떡/베이커리') }),
    ).toHaveFocus();
  });

  it('ROC-35: 키보드로 고른 중분류의 소분류 링크를 눌러 이동할 수 있다(메뉴는 닫힌다)', () => {
    renderMenu();
    fireEvent.mouseEnter(button());
    const middle = within(panel()).getByRole('link', { name: new RegExp('라면/면류') });
    act(() => middle.focus());
    fireEvent.keyDown(middle, { key: 'ArrowRight' });

    fireEvent.click(document.activeElement as Element);

    expect(button()).toHaveAttribute('aria-expanded', 'false');
  });

  it('ROC-35: 소분류가 없는 중분류에서 → 키는 포커스를 옮기지 않는다', () => {
    renderMenu();
    fireEvent.mouseEnter(button());
    const middle = within(panel()).getByRole('link', { name: /조미료/ });
    act(() => middle.focus());

    fireEvent.keyDown(middle, { key: 'ArrowRight' });

    expect(middle).toHaveFocus();
  });

  it('ROC-35: Esc를 누르면 닫히고 카테고리 버튼으로 포커스가 돌아간다', () => {
    renderMenu();
    fireEvent.mouseEnter(button());
    const link = within(panel()).getByRole('link', { name: /음료/ });
    link.focus();

    fireEvent.keyDown(link, { key: 'Escape' });

    expect(screen.queryByRole('navigation', { name: '전체 카테고리' })).not.toBeInTheDocument();
    expect(button()).toHaveFocus();
  });

  it('ROC-35: 키보드(Enter·Space)로 버튼을 누르면 열리고 다시 누르면 닫힌다', () => {
    renderMenu();

    // 키보드로 누른 클릭은 detail이 0이다(마우스 클릭은 1 이상).
    fireEvent.click(button(), { detail: 0 });
    expect(button()).toHaveAttribute('aria-expanded', 'true');

    fireEvent.click(button(), { detail: 0 });
    expect(button()).toHaveAttribute('aria-expanded', 'false');
  });

  it('ROC-35: 마우스로 올려 연 뒤 버튼을 눌러도 닫히지 않는다', () => {
    renderMenu();
    fireEvent.mouseEnter(button());

    fireEvent.click(button(), { detail: 1 });

    expect(button()).toHaveAttribute('aria-expanded', 'true');
  });

  it('ROC-35: 아래 화살표 키로도 열 수 있다', () => {
    renderMenu();

    fireEvent.keyDown(button(), { key: 'ArrowDown' });

    expect(button()).toHaveAttribute('aria-expanded', 'true');
  });

  it('ROC-35: 포커스가 메뉴 밖으로 나가면 닫힌다', () => {
    renderMenu();
    fireEvent.click(button(), { detail: 0 });
    const outside = document.createElement('button');
    document.body.append(outside);

    fireEvent.blur(button(), { relatedTarget: outside });

    expect(button()).toHaveAttribute('aria-expanded', 'false');
    outside.remove();
  });

  it('ROC-35: 메뉴 밖을 누르면 닫힌다(터치)', () => {
    renderMenu();
    fireEvent.mouseEnter(button());

    fireEvent.pointerDown(document.body);

    expect(button()).toHaveAttribute('aria-expanded', 'false');
  });

  it('ROC-35: 분류 링크를 누르면 메뉴가 닫힌다(헤더가 화면을 오가도 유지되므로)', () => {
    renderMenu();
    fireEvent.mouseEnter(button());

    fireEvent.click(within(panel()).getByRole('link', { name: '봉지라면' }));

    expect(button()).toHaveAttribute('aria-expanded', 'false');
  });

  it('ROC-35: 미리보기용으로 열린 채 시작하면서 고를 중분류를 정할 수 있다', () => {
    renderMenu({ preview: { activeCategoryId: 2 } });

    expect(button()).toHaveAttribute('aria-expanded', 'true');
    expect(within(panel()).getByRole('heading', { name: '과자/떡/베이커리' })).toBeInTheDocument();
  });

  it('ROC-35: 분류가 아직 없으면 보여 줄 카테고리가 없다고 알린다', () => {
    renderMenu({ categories: [] });
    fireEvent.mouseEnter(button());

    expect(within(panel()).getByText('보여 줄 카테고리가 없어요')).toBeInTheDocument();
  });
});
