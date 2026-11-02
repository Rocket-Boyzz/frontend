import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { ProductImage } from './ProductImage';

describe('ProductImage', () => {
  it('주소가 있으면 이미지를 그린다', () => {
    render(<ProductImage imageUrl="https://img.example/a.png" alt="상품" />);
    expect(screen.getByRole('img', { name: '상품' })).toHaveAttribute(
      'src',
      'https://img.example/a.png',
    );
  });

  it('기본은 주소가 없거나 불러오지 못하면 바탕만 남긴다', () => {
    const { container, rerender } = render(<ProductImage imageUrl="" alt="상품" />);
    expect(screen.queryByRole('img')).not.toBeInTheDocument();
    expect(container.firstElementChild).toBeEmptyDOMElement();

    rerender(<ProductImage imageUrl="https://img.example/broken.png" alt="상품" />);
    fireEvent.error(screen.getByRole('img'));
    expect(container.firstElementChild).toBeEmptyDOMElement();
  });

  it('ROC-45: 자리표시를 넘기면 이미지가 없거나 불러오지 못할 때 그 내용을 보인다', () => {
    const { rerender } = render(
      <ProductImage imageUrl="" alt="상품" placeholder={<p>대표 이미지 1:1</p>} />,
    );
    expect(screen.getByText('대표 이미지 1:1')).toBeInTheDocument();

    rerender(
      <ProductImage
        imageUrl="https://img.example/broken.png"
        alt="상품"
        placeholder={<p>대표 이미지 1:1</p>}
      />,
    );
    expect(screen.queryByText('대표 이미지 1:1')).not.toBeInTheDocument();
    fireEvent.error(screen.getByRole('img'));
    expect(screen.getByText('대표 이미지 1:1')).toBeInTheDocument();
  });
});
