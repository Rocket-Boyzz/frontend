import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { SHOP_CATEGORY_MOCKS } from '../pages/shop/categoryMocks';
import { errorBody, mockApi } from '../test/mockApi';
import { renderWithRoute, TEST_AUTH_STATES } from '../test/renderWithRoute';

/*
 * TC 시나리오 없음: ROC-36 — 소비자 헤더의 카테고리 메뉴를 GET /categories로 채우고, 소비자가 아닌 역할은 부르지 않는다.
 */

let server: ReturnType<typeof mockApi> | undefined;

afterEach(() => {
  server?.restore();
  server = undefined;
});

function categoryCalls() {
  return (server?.calls ?? []).filter((call) => call.url === '/categories');
}

describe('RoleLayout 분류 목록 (ROC-36)', () => {
  it('ROC-36: 소비자 헤더의 카테고리 메뉴를 GET /categories 응답으로 채운다(한 번만 부른다)', async () => {
    server = mockApi(() => ({ status: 200, data: SHOP_CATEGORY_MOCKS }));

    renderWithRoute('/my', TEST_AUTH_STATES.consumerComplete, { categories: null });

    await waitFor(() => expect(categoryCalls()).toHaveLength(1));
    const button = screen
      .getAllByRole('button', { name: '카테고리' })
      .find((candidate) => candidate.hasAttribute('aria-expanded')) as HTMLElement;
    fireEvent.mouseEnter(button);

    const menu = within(await screen.findByRole('navigation', { name: '전체 카테고리' }));
    await waitFor(() =>
      expect(within(menu.getByRole('list', { name: '중분류' })).getAllByRole('link')).toHaveLength(
        5,
      ),
    );
    expect(categoryCalls()).toHaveLength(1);
  });

  it('ROC-36: 분류 조회가 실패하면 헤더 메뉴에 오류 안내와 다시 시도를 보여 준다', async () => {
    server = mockApi(() => ({ status: 500, data: errorBody('INTERNAL_ERROR', '서버 내부 오류') }));

    renderWithRoute('/my', TEST_AUTH_STATES.consumerComplete, { categories: null });
    await waitFor(() => expect(categoryCalls().length).toBeGreaterThan(0));
    const button = screen
      .getAllByRole('button', { name: '카테고리' })
      .find((candidate) => candidate.hasAttribute('aria-expanded')) as HTMLElement;
    fireEvent.mouseEnter(button);

    const alert = await within(
      screen.getByRole('navigation', { name: '전체 카테고리' }),
    ).findByRole('alert');
    expect(within(alert).getByRole('button', { name: '다시 시도' })).toBeInTheDocument();
  });

  it('ROC-36: 기업·운영자 레이아웃은 분류 목록을 부르지 않는다', async () => {
    server = mockApi(() => ({ status: 404, data: errorBody('NOT_FOUND', '없음') }));

    const { unmount } = renderWithRoute('/biz/admin', TEST_AUTH_STATES.company);
    await screen.findAllByRole('button', { name: '로그아웃' });
    unmount();
    renderWithRoute('/admin', TEST_AUTH_STATES.operator);
    await screen.findAllByRole('button', { name: '로그아웃' });

    expect(categoryCalls()).toEqual([]);
  });
});
