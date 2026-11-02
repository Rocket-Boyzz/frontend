import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { ProductPagePreview, type ProductPagePreviewProps } from './ProductPagePreview';

const PROPS: ProductPagePreviewProps = {
  imageUrl: '',
  categoryPath: '가공식품 > 간편조리식품 > 컵밥',
  name: '매콤 닭가슴살 컵밥',
  priceText: '3,900원',
  unitLabel: '250g · 1개',
  description: '바쁜 하루에도 간편하게 즐기는 한 끼.',
  keywords: ['닭가슴살', '컵밥'],
};

describe('ProductPagePreview(Figma Product Preview 30:82)', () => {
  it('받은 문구를 상품 페이지 모양으로 보인다', () => {
    render(<ProductPagePreview {...PROPS} />);
    expect(screen.getByText('가공식품 > 간편조리식품 > 컵밥')).toBeInTheDocument();
    expect(screen.getByText('3,900원')).toBeInTheDocument();
    expect(screen.getByText('검색 키워드: 닭가슴살, 컵밥')).toBeInTheDocument();
  });

  it('대표 이미지가 없거나 불러오지 못하면 기본 자리표시(이미지 / 대표 이미지 1:1)를 보인다', () => {
    const { rerender } = render(<ProductPagePreview {...PROPS} />);
    expect(screen.getByText('대표 이미지 1:1')).toBeInTheDocument();

    rerender(<ProductPagePreview {...PROPS} imageUrl="https://img.example/broken.png" />);
    expect(screen.queryByText('대표 이미지 1:1')).not.toBeInTheDocument();
    fireEvent.error(screen.getByRole('img', { name: '대표 이미지' }));
    expect(screen.getByText('이미지')).toBeInTheDocument();
    expect(screen.getByText('대표 이미지 1:1')).toBeInTheDocument();
  });

  it('검색 키워드가 없으면 줄을 그리지 않는다', () => {
    render(<ProductPagePreview {...PROPS} keywords={[]} />);
    expect(screen.queryByText(/검색 키워드/)).not.toBeInTheDocument();
  });
});
