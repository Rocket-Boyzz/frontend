import { act, fireEvent, screen, within } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import {
  MIDDLE_CATEGORY_IDS,
  SHOP_CATEGORY_MOCKS,
  SHOP_CATEGORY_MOCKS_WITH_CLOSED,
} from '../../pages/shop/categoryMocks';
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

  it('ROC-35: 대분류는 운영 중인 식품만 고를 수 있고 나머지는 준비 중으로 보여 준다(중·소분류의 준비 중은 숨긴다)', () => {
    renderMenu({ categories: SHOP_CATEGORY_MOCKS_WITH_CLOSED.items });
    fireEvent.mouseEnter(button());

    const menu = within(panel());
    expect(menu.getByText('전체 카테고리')).toBeInTheDocument();
    expect(menu.getByText('지금은 식품을 운영해요')).toBeInTheDocument();
    expect(menu.getByRole('button', { name: /식품/ })).toHaveAttribute('aria-pressed', 'true');
    for (const name of ['신선식품', '건강식품']) {
      expect(menu.getByText(name)).toBeInTheDocument();
      expect(menu.queryByRole('button', { name: new RegExp(name) })).not.toBeInTheDocument();
    }
    expect(menu.getAllByText('준비 중')).toHaveLength(2);
    expect(menu.queryByText('준비 중 중분류')).not.toBeInTheDocument();
    expect(within(menu.getByRole('list', { name: '중분류' })).getAllByRole('link')).toHaveLength(5);
  });

  it('ROC-242: 안내 문구의 대분류 이름은 응답의 운영 중인 첫 대분류를 따라가고 받침에 맞는 조사를 쓴다', () => {
    const renamed = (name: string) =>
      CATEGORIES.map((item) => (item.depth === 1 ? { ...item, name } : item));

    const { unmount } = renderMenu({ categories: renamed('신선식품') });
    fireEvent.mouseEnter(button());
    expect(within(panel()).getByText('지금은 신선식품을 운영해요')).toBeInTheDocument();
    unmount();

    renderMenu({ categories: renamed('과일') });
    fireEvent.mouseEnter(button());
    expect(within(panel()).getByText('지금은 과일을 운영해요')).toBeInTheDocument();
  });

  it('ROC-242: 운영 중인 대분류가 없으면 안내 문구를 그리지 않는다', () => {
    renderMenu({ categories: [] });
    fireEvent.mouseEnter(button());

    expect(within(panel()).getByText('전체 카테고리')).toBeInTheDocument();
    expect(within(panel()).queryByText(/지금은 .* 운영해요/)).not.toBeInTheDocument();
  });

  it('ROC-36: 중분류 5개를 시드 순서의 링크로 보여 주고 처음에는 소분류가 있는 첫 중분류(스낵/과자)를 고른 상태다', () => {
    renderMenu();
    fireEvent.mouseEnter(button());

    const middles = within(panel()).getByRole('list', { name: '중분류' });
    const links = within(middles).getAllByRole('link');
    expect(links.map((link) => link.textContent?.replace('›', ''))).toEqual([
      '냉동/간편조리식품',
      '스낵/과자',
      '라면/면류',
      '밀키트',
      '아이스크림/빙수',
    ]);
    const snack = within(middles).getByRole('link', { name: /스낵\/과자/ });
    expect(snack).toHaveAttribute('href', `/shop?categoryId=${MIDDLE_CATEGORY_IDS.snack}`);
    expect(snack).toHaveAttribute('aria-current', 'true');

    const subs = within(panel()).getByRole('list', { name: '소분류' });
    expect(within(subs).getAllByRole('link')).toHaveLength(6);
    expect(within(subs).getByRole('link', { name: '스낵' })).toHaveAttribute(
      'href',
      '/shop?categoryId=17',
    );
    expect(within(panel()).getByRole('heading', { name: '스낵/과자' })).toBeInTheDocument();
    expect(within(panel()).getByRole('link', { name: '전체보기 ›' })).toHaveAttribute(
      'href',
      `/shop?categoryId=${MIDDLE_CATEGORY_IDS.snack}`,
    );
  });

  it('ROC-35: 다른 중분류에 마우스를 올리면 그 중분류의 소분류로 바뀐다', () => {
    renderMenu();
    fireEvent.mouseEnter(button());

    fireEvent.mouseEnter(within(panel()).getByRole('link', { name: /라면\/면류/ }));

    expect(within(panel()).getByRole('heading', { name: '라면/면류' })).toBeInTheDocument();
    const subs = within(panel()).getByRole('list', { name: '소분류' });
    expect(within(subs).getAllByRole('link')).toHaveLength(10);
    expect(within(subs).getByRole('link', { name: '봉지라면' })).toBeInTheDocument();
    expect(within(subs).queryByRole('link', { name: '스낵' })).not.toBeInTheDocument();
    expect(within(panel()).getByRole('link', { name: '전체보기 ›' })).toHaveAttribute(
      'href',
      `/shop?categoryId=${MIDDLE_CATEGORY_IDS.noodle}`,
    );
  });

  it('ROC-35: 키보드로 중분류에 포커스를 옮겨도 소분류가 바뀐다', () => {
    renderMenu();
    fireEvent.mouseEnter(button());

    fireEvent.focus(within(panel()).getByRole('link', { name: /라면\/면류/ }));

    expect(within(panel()).getByRole('heading', { name: '라면/면류' })).toBeInTheDocument();
  });

  it('ROC-35: 소분류가 없는 중분류는 소분류 목록 없이 이름과 전체보기만 보여 준다', () => {
    renderMenu();
    fireEvent.mouseEnter(button());

    fireEvent.mouseEnter(within(panel()).getByRole('link', { name: /밀키트/ }));

    expect(within(panel()).getByRole('heading', { name: '밀키트' })).toBeInTheDocument();
    expect(within(panel()).queryByRole('list', { name: '소분류' })).not.toBeInTheDocument();
    expect(within(panel()).getByRole('link', { name: '전체보기 ›' })).toBeInTheDocument();
  });

  it('ROC-35: 중분류에서 → 키를 누르면 소분류 첫 링크로 포커스가 가고, ← 키로 중분류로 돌아온다', () => {
    renderMenu();
    fireEvent.mouseEnter(button());
    const middle = within(panel()).getByRole('link', { name: new RegExp('라면/면류') });
    act(() => middle.focus());

    fireEvent.keyDown(middle, { key: 'ArrowRight' });
    expect(within(panel()).getByRole('link', { name: '봉지라면' })).toHaveFocus();

    fireEvent.keyDown(document.activeElement as Element, { key: 'ArrowLeft' });
    expect(within(panel()).getByRole('link', { name: new RegExp('라면/면류') })).toHaveFocus();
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
    const middle = within(panel()).getByRole('link', { name: /밀키트/ });
    act(() => middle.focus());

    fireEvent.keyDown(middle, { key: 'ArrowRight' });

    expect(middle).toHaveFocus();
  });

  it('ROC-35: Esc를 누르면 닫히고 카테고리 버튼으로 포커스가 돌아간다', () => {
    renderMenu();
    fireEvent.mouseEnter(button());
    const link = within(panel()).getByRole('link', { name: /밀키트/ });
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

    fireEvent.click(within(panel()).getByRole('link', { name: '스낵' }));

    expect(button()).toHaveAttribute('aria-expanded', 'false');
  });

  it('ROC-35: 미리보기용으로 열린 채 시작하면서 고를 중분류를 정할 수 있다', () => {
    renderMenu({ preview: { activeCategoryId: MIDDLE_CATEGORY_IDS.noodle } });

    expect(button()).toHaveAttribute('aria-expanded', 'true');
    expect(within(panel()).getByRole('heading', { name: '라면/면류' })).toBeInTheDocument();
  });

  it('ROC-35: 분류가 아직 없으면 보여 줄 카테고리가 없다고 알린다', () => {
    renderMenu({ categories: [] });
    fireEvent.mouseEnter(button());

    expect(within(panel()).getByText('보여 줄 카테고리가 없어요')).toBeInTheDocument();
  });

  it('ROC-36: 분류를 불러오는 중이면 중분류 칸에 불러오는 중 안내를 보여 준다(빈 목록 안내는 숨긴다)', () => {
    renderMenu({ categories: [], loadState: { isLoading: true } });
    fireEvent.mouseEnter(button());

    expect(within(panel()).getByRole('status')).toHaveTextContent('카테고리를 불러오는 중이에요');
    expect(within(panel()).queryByText('보여 줄 카테고리가 없어요')).not.toBeInTheDocument();
  });

  it('ROC-36: 분류 조회가 실패하면 오류 안내와 다시 시도 버튼을 보여 주고, 누르면 다시 불러온다', () => {
    const onRetry = vi.fn();
    renderMenu({
      categories: [],
      loadState: { error: { message: '서버와 연결하지 못했어요.', requestId: 'req_1' }, onRetry },
    });
    fireEvent.mouseEnter(button());

    const alert = within(panel()).getByRole('alert');
    expect(alert).toHaveTextContent('카테고리를 불러오지 못했어요 서버와 연결하지 못했어요.');
    expect(alert).toHaveTextContent('req_1');
    fireEvent.click(within(alert).getByRole('button', { name: '다시 시도' }));

    expect(onRetry).toHaveBeenCalledTimes(1);
  });

  it('ROC-36: 분류가 이미 있으면 불러오는 중 상태를 넘겨도 분류를 그대로 보여 준다', () => {
    renderMenu({ loadState: { isLoading: true } });
    fireEvent.mouseEnter(button());

    expect(within(panel()).queryByRole('status')).not.toBeInTheDocument();
    expect(within(panel()).getByRole('list', { name: '중분류' })).toBeInTheDocument();
  });
});
