import { fireEvent, screen, within } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { renderInRouter } from '../../test/renderInRouter';
import { ReviewListPage, type ReviewListPageProps } from './ReviewListPage';
import type { ReviewListItem } from './reviewTypes';

const ITEMS: ReviewListItem[] = [
  {
    id: 'r1',
    company: { id: 'c1', name: '가온식품' },
    productName: '매콤 닭가슴살 컵밥',
    status: 'pending',
    submittedAt: '2026-10-27T01:00:00Z',
  },
  {
    id: 'r2',
    company: { id: 'c3', name: '오늘제과' },
    productName: '저당 초코 그래놀라바',
    status: 'rejected',
    submittedAt: '2026-10-26T01:00:00Z',
  },
];

function renderList(props: Partial<ReviewListPageProps> = {}) {
  return renderInRouter(
    <ReviewListPage statusFilter="all" onStatusFilterChange={() => {}} items={ITEMS} {...props} />,
  );
}

describe('ROC-50 SCR-025 진열 요청 목록', () => {
  it('제목과 상태별 건수 카드를 보인다', () => {
    renderList({ counts: { pending: 2, approved: 3, rejected: 1 } });
    expect(
      screen.getByRole('heading', { level: 1, name: '서비스 운영자 페이지' }),
    ).toBeInTheDocument();
    const counts = screen.getByRole('list', { name: '상태별 건수' });
    expect(
      within(counts)
        .getAllByRole('listitem')
        .map((item) => item.textContent),
    ).toEqual(['승인 대기2', '승인3', '반려1']);
  });

  it('건수가 없으면 카드 영역을 그리지 않는다', () => {
    renderList();
    expect(screen.queryByRole('list', { name: '상태별 건수' })).not.toBeInTheDocument();
  });

  it('기업·상품명·요청일·상태와 검토/보기 링크를 보인다', () => {
    renderList();
    const rows = within(screen.getByRole('table')).getAllByRole('row');
    expect(rows[1]).toHaveTextContent('가온식품매콤 닭가슴살 컵밥10.27 10:00승인 대기검토');
    expect(within(rows[1]).getByRole('link', { name: '매콤 닭가슴살 컵밥 검토' })).toHaveAttribute(
      'href',
      '/admin/requests/r1',
    );
    expect(
      within(rows[2]).getByRole('link', { name: '저당 초코 그래놀라바 보기' }),
    ).toBeInTheDocument();
    expect(within(rows[2]).getByText('반려')).toBeInTheDocument();
  });

  // jsdom은 레이아웃을 계산하지 않아 너비는 클래스로 확인한다. 공통 Field 바깥 틀은 w-full이라 감싸는 칸이 너비를 정한다.
  it('상태 필터 칸은 Figma 142:114처럼 폭 200이다', () => {
    renderList();
    const field = screen.getByLabelText('상태').closest('[data-filter="status"]');
    expect(field).toHaveClass('w-50');
  });

  it('상태 필터는 전체·승인 대기·승인·반려이고 기업 필터는 없다', () => {
    const onStatusFilterChange = vi.fn();
    renderList({ onStatusFilterChange });
    const select = screen.getByLabelText('상태');
    expect(
      within(select)
        .getAllByRole('option')
        .map((option) => option.textContent),
    ).toEqual(['전체 상태', '승인 대기', '승인', '반려']);
    expect(screen.queryByLabelText('기업')).not.toBeInTheDocument();
    fireEvent.change(select, { target: { value: 'rejected' } });
    expect(onStatusFilterChange).toHaveBeenCalledWith('rejected');
  });

  it('요청이 없으면 빈 상태를 보인다(Figma 142:232)', () => {
    renderList({ items: [] });
    expect(screen.getByText('검토할 진열 요청이 없어요.')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: '필터 초기화' })).not.toBeInTheDocument();
  });

  it('필터 결과가 없으면 초기화를 권한다(Figma 201:722)', () => {
    const onStatusFilterChange = vi.fn();
    renderList({ items: [], statusFilter: 'rejected', onStatusFilterChange });
    expect(screen.getByText('조건에 맞는 요청이 없어요.')).toBeInTheDocument();
    expect(
      screen.getByText('반려 요청이 없어요. 필터를 바꾸거나 초기화해 보세요.'),
    ).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: '필터 초기화' }));
    expect(onStatusFilterChange).toHaveBeenCalledWith('all');
  });

  it('불러오는 중에는 로딩을 알리고 목록을 그리지 않는다', () => {
    renderList({ items: undefined, isLoading: true });
    expect(screen.getByText('진열 요청을 불러오는 중')).toBeInTheDocument();
    expect(screen.queryByRole('table')).not.toBeInTheDocument();
  });

  it('조회 오류면 다시 시도할 수 있다', () => {
    const onRetry = vi.fn();
    renderList({ items: undefined, error: { requestId: 'req_1' }, onRetry });
    expect(screen.getByRole('alert')).toHaveTextContent('진열 요청을 불러오지 못했어요.');
    fireEvent.click(screen.getByRole('button', { name: '다시 시도' }));
    expect(onRetry).toHaveBeenCalledOnce();
  });

  it('다음 요청이 있으면 더 불러올 수 있다', () => {
    const onLoadMore = vi.fn();
    renderList({ hasMore: true, onLoadMore });
    fireEvent.click(screen.getByRole('button', { name: '요청 더 보기' }));
    expect(onLoadMore).toHaveBeenCalledOnce();
  });

  it('승인하고 돌아오면 완료 알림을 보인다(Figma 201:807)', () => {
    renderList({ toastMessage: '‘매콤 닭가슴살 컵밥’ 진열을 승인했어요 · 장보기에 바로 보여요' });
    expect(screen.getByRole('status')).toHaveTextContent(
      '‘매콤 닭가슴살 컵밥’ 진열을 승인했어요 · 장보기에 바로 보여요',
    );
  });
});
