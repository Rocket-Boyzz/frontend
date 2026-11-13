import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { EmptyState } from './EmptyState';

describe('EmptyState', () => {
  it('기본은 제목이 h2이고 Figma 97:307 여백(안쪽 24·56, 간격 12)이다', () => {
    render(<EmptyState title="조건에 맞는 상품이 없습니다." description="설명" />);

    const heading = screen.getByRole('heading', { level: 2, name: '조건에 맞는 상품이 없습니다.' });
    const box = screen.getByRole('region', { name: '조건에 맞는 상품이 없습니다.' });
    expect(heading).toBeInTheDocument();
    for (const className of ['gap-3', 'px-6', 'py-14']) expect(box).toHaveClass(className);
    expect(box).not.toHaveClass('py-12');
  });

  it('headingLevel로 제목 수준을 바꾼다(제목 아래 단계에서 쓸 때)', () => {
    render(<EmptyState title="아직 주문이 없어요." headingLevel={3} />);

    expect(
      screen.getByRole('heading', { level: 3, name: '아직 주문이 없어요.' }),
    ).toBeInTheDocument();
    expect(screen.queryByRole('heading', { level: 2 })).not.toBeInTheDocument();
  });

  it('spacing="compact"는 안쪽 24·48, 간격 10이다(마이페이지 주문 없음 Figma 108:1340)', () => {
    render(<EmptyState title="비었어요" spacing="compact" />);

    const box = screen.getByRole('region', { name: '비었어요' });
    for (const className of ['gap-2.5', 'px-6', 'py-12']) expect(box).toHaveClass(className);
    for (const className of ['gap-3', 'py-14']) expect(box).not.toHaveClass(className);
  });

  it('설명과 children(바로가기·버튼)을 제목 아래에 그린다', () => {
    render(
      <EmptyState title="제목" description="설명 문구">
        <button type="button">행동</button>
      </EmptyState>,
    );

    expect(screen.getByText('설명 문구')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: '행동' })).toBeInTheDocument();
  });

  it('ROC-276: 테두리는 기본이 border/subtle(line3)이고, borderTone="default"면 border/default(line)다(Business 대시보드 122:2427)', () => {
    const { rerender } = render(<EmptyState title="비었어요" />);

    let box = screen.getByRole('region', { name: '비었어요' });
    expect(box).toHaveClass('border', 'border-line3');
    expect(box).not.toHaveClass('border-line');

    rerender(<EmptyState title="비었어요" borderTone="default" />);
    box = screen.getByRole('region', { name: '비었어요' });
    expect(box).toHaveClass('border', 'border-line');
    expect(box).not.toHaveClass('border-line3');
  });
});
