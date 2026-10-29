import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { Skeleton, SkeletonGroup } from './Skeleton';

describe('Skeleton', () => {
  it('자리표시는 화면 읽기에서 숨기고, 묶음이 로딩 안내를 알린다', () => {
    const { container } = render(
      <SkeletonGroup label="상품 목록을 불러오는 중">
        <Skeleton />
        <Skeleton className="h-3 w-32" />
      </SkeletonGroup>,
    );

    const status = screen.getByRole('status');
    expect(status).toHaveTextContent('상품 목록을 불러오는 중');
    expect(status).toHaveAttribute('aria-busy', 'true');
    expect(container.querySelectorAll('[aria-hidden="true"]')).toHaveLength(2);
  });
});
