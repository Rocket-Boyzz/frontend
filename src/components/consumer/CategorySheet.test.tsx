import { fireEvent, screen, within } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import {
  MIDDLE_CATEGORY_IDS,
  SHOP_CATEGORY_MOCKS,
  SHOP_CATEGORY_MOCKS_WITH_CLOSED,
} from '../../pages/shop/categoryMocks';
import { renderInRouter } from '../../test/renderInRouter';
import { CategorySheet, type CategorySheetProps } from './CategorySheet';

function renderSheet(props: Partial<CategorySheetProps> = {}) {
  const onClose = vi.fn();
  renderInRouter(
    <CategorySheet categories={SHOP_CATEGORY_MOCKS.items} onClose={onClose} {...props} />,
  );
  return onClose;
}

describe('CategorySheet 모바일 카테고리 전체 화면 (ROC-35, Figma 187:2159)', () => {
  it('ROC-35: 카테고리 이름의 전체 화면 대화상자로 열린다', () => {
    renderSheet();

    expect(screen.getByRole('dialog', { name: '카테고리' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: '닫기' })).toBeInTheDocument();
  });

  it('ROC-35: 대분류 탭은 운영 중인 식품만 고를 수 있고 나머지는 준비 중으로 비활성이다', () => {
    renderSheet({ categories: SHOP_CATEGORY_MOCKS_WITH_CLOSED.items });

    const tabs = within(screen.getByRole('group', { name: '대분류' }));
    expect(tabs.getByRole('button', { name: '식품' })).toHaveAttribute('aria-pressed', 'true');
    expect(tabs.getByRole('button', { name: '신선식품 · 준비 중' })).toBeDisabled();
    expect(tabs.getByRole('button', { name: '건강식품 · 준비 중' })).toBeDisabled();
  });

  it('ROC-35: 준비 중인 중분류·소분류는 숨긴다', () => {
    renderSheet({ categories: SHOP_CATEGORY_MOCKS_WITH_CLOSED.items });

    expect(screen.queryByRole('button', { name: '준비 중 중분류' })).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: '라면/면류' }));
    expect(screen.queryByRole('link', { name: /준비 중 소분류/ })).not.toBeInTheDocument();
    expect(within(screen.getByRole('list', { name: '소분류' })).getAllByRole('link')).toHaveLength(
      10,
    );
  });

  it('ROC-36: 왼쪽에 중분류 5개, 오른쪽에 고른 중분류(처음은 소분류가 있는 첫 중분류인 스낵/과자)의 소분류를 보여 준다', () => {
    renderSheet();

    const middles = within(screen.getByRole('list', { name: '중분류' }));
    expect(middles.getAllByRole('button')).toHaveLength(5);
    expect(middles.getByRole('button', { name: '스낵/과자' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    expect(middles.getByRole('button', { name: '라면/면류' })).toHaveAttribute(
      'aria-pressed',
      'false',
    );

    expect(screen.getByRole('heading', { name: '스낵/과자' })).toBeInTheDocument();
    const subs = within(screen.getByRole('list', { name: '소분류' }));
    expect(subs.getAllByRole('link')).toHaveLength(6);
    expect(subs.getByRole('link', { name: /쿠키·비스킷/ })).toHaveAttribute(
      'href',
      '/shop?categoryId=18',
    );
    expect(screen.getByRole('link', { name: '전체 ›' })).toHaveAttribute(
      'href',
      `/shop?categoryId=${MIDDLE_CATEGORY_IDS.snack}`,
    );
  });

  it('ROC-35: 중분류를 누르면 그 중분류의 소분류로 바뀐다(마우스 오버가 없다)', () => {
    renderSheet();

    fireEvent.click(screen.getByRole('button', { name: '라면/면류' }));

    expect(screen.getByRole('heading', { name: '라면/면류' })).toBeInTheDocument();
    expect(within(screen.getByRole('list', { name: '소분류' })).getAllByRole('link')).toHaveLength(
      10,
    );
    expect(screen.getByRole('link', { name: '전체 ›' })).toHaveAttribute(
      'href',
      `/shop?categoryId=${MIDDLE_CATEGORY_IDS.noodle}`,
    );
  });

  it('ROC-35: 소분류 링크와 전체 링크를 누르면 시트를 닫는다', () => {
    const onClose = renderSheet();

    fireEvent.click(screen.getByRole('link', { name: /쿠키·비스킷/ }));
    fireEvent.click(screen.getByRole('link', { name: '전체 ›' }));

    expect(onClose).toHaveBeenCalledTimes(2);
  });

  it('ROC-35: X 버튼과 Esc로 닫는다', () => {
    const onClose = renderSheet();

    fireEvent.click(screen.getByRole('button', { name: '닫기' }));
    fireEvent.keyDown(screen.getByRole('dialog'), { key: 'Escape' });

    expect(onClose).toHaveBeenCalledTimes(2);
  });

  it('ROC-36: 분류를 불러오는 중이면 불러오는 중 안내를 보여 준다(빈 목록 안내는 숨긴다)', () => {
    renderSheet({ categories: [], loadState: { isLoading: true } });

    expect(screen.getByRole('status')).toHaveTextContent('카테고리를 불러오는 중이에요');
    expect(screen.queryByText('보여 줄 카테고리가 없어요')).not.toBeInTheDocument();
  });

  it('ROC-36: 분류 조회가 실패하면 오류 안내와 다시 시도 버튼을 보여 주고, 누르면 다시 불러온다', () => {
    const onRetry = vi.fn();
    renderSheet({
      categories: [],
      loadState: { error: { message: '서버와 연결하지 못했어요.', requestId: 'req_1' }, onRetry },
    });

    const alert = screen.getByRole('alert');
    expect(alert).toHaveTextContent('카테고리를 불러오지 못했어요 서버와 연결하지 못했어요.');
    fireEvent.click(within(alert).getByRole('button', { name: '다시 시도' }));

    expect(onRetry).toHaveBeenCalledTimes(1);
  });
});
