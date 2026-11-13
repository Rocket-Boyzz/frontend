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
    // 알림 영역에는 aria-busy를 두지 않는다(busy인 동안은 읽지 않는다). 로딩 중임은 묶음이 알린다.
    expect(status).not.toHaveAttribute('aria-busy');
    expect(container.firstElementChild).toHaveAttribute('aria-busy', 'true');
    expect(container.querySelectorAll('[aria-hidden="true"]')).toHaveLength(2);
  });

  // TC 시나리오 없음: ROC-273 — 로딩 안내 알림 영역은 하나를 유지하고 문구만 바꾼다(WCAG 4.1.3)
  it('ROC-273: 안내 문구가 바뀌어도 알림 영역을 새로 만들지 않고 같은 영역의 문구만 바꾼다', () => {
    const { rerender, container } = render(
      <SkeletonGroup label="상품 목록을 불러오는 중">
        <Skeleton />
      </SkeletonGroup>,
    );
    const status = screen.getByRole('status');

    rerender(
      <SkeletonGroup label="주문을 불러오는 중">
        <Skeleton />
      </SkeletonGroup>,
    );

    expect(screen.getByRole('status')).toBe(status);
    expect(status).toHaveTextContent('주문을 불러오는 중');
    expect(container.querySelectorAll('[role="status"]')).toHaveLength(1);
  });
});
