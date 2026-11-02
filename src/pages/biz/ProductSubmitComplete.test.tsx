import { fireEvent, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { renderInRouter } from '../../test/renderInRouter';
import { ProductSubmitComplete, type ProductSubmitCompleteProps } from './ProductSubmitComplete';

const PROPS: ProductSubmitCompleteProps = {
  summary: {
    imageUrl: 'blob:butter-squid',
    name: '버터풍미 오징어채',
    metaText: '가공식품 > 과자/떡/베이커리 > 스낵 · 4,900원 · 200g · 1개',
  },
  onNewProduct: () => {},
};

function renderComplete(props: Partial<ProductSubmitCompleteProps> = {}) {
  return renderInRouter(<ProductSubmitComplete {...PROPS} {...props} />);
}

describe('ROC-174 SCR-021 진열 요청 완료', () => {
  it('접수와 승인 대기를 알리고 제목으로 포커스를 옮긴다(Figma 171:3376)', () => {
    renderComplete();
    const heading = screen.getByRole('heading', { name: '진열 요청을 보냈어요' });
    expect(heading).toHaveFocus();
    expect(screen.getByText(/운영자 승인 후 장보기에 진열됩니다\./)).toBeInTheDocument();
    // MVP에 알림 기능이 없어 '알림' 안내는 하지 않는다(사용자 결정).
    expect(screen.getByText(/결과는 관리자 페이지에서 확인할 수 있어요\./)).toBeInTheDocument();
    expect(screen.queryByText(/알림/)).not.toBeInTheDocument();
  });

  it('요청 상품 요약과 승인 대기 상태를 보인다', () => {
    renderComplete();
    expect(screen.getByText('버터풍미 오징어채')).toBeInTheDocument();
    expect(
      screen.getByText('가공식품 > 과자/떡/베이커리 > 스낵 · 4,900원 · 200g · 1개'),
    ).toBeInTheDocument();
    expect(screen.getByText('승인 대기')).toBeInTheDocument();
  });

  it('상태 보기는 기업 관리자 페이지로, 새 상품 만들기는 알린다', () => {
    const onNewProduct = vi.fn();
    renderComplete({ onNewProduct });
    expect(screen.getByRole('link', { name: '관리자 페이지에서 상태 보기' })).toHaveAttribute(
      'href',
      '/biz/admin',
    );
    fireEvent.click(screen.getByRole('button', { name: '새 상품 만들기' }));
    expect(onNewProduct).toHaveBeenCalledOnce();
  });
});
