import { render } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { Spinner } from './Spinner';

describe('Spinner', () => {
  it('ROC-270: 기본 28px로 돌고, 움직임 줄이기 설정이면 멈추며, 화면 읽기에서는 숨긴다', () => {
    const { container } = render(<Spinner />);

    const image = container.querySelector('img');
    expect(image).not.toBeNull();
    expect(image).toHaveAttribute('alt', '');
    expect(image).toHaveAttribute('width', '28');
    expect(image).toHaveAttribute('height', '28');
    expect(image).toHaveClass('animate-spin', 'motion-reduce:animate-none');
  });

  it('ROC-270: size를 14로 주면 14px로 그린다', () => {
    const { container } = render(<Spinner size={14} />);

    const image = container.querySelector('img');
    expect(image).toHaveAttribute('width', '14');
    expect(image).toHaveAttribute('height', '14');
  });
});
