import { fireEvent, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { renderInRouter } from '../../test/renderInRouter';
import { ProductSubmitComplete, type ProductSubmitCompleteProps } from './ProductSubmitComplete';

const PROPS: ProductSubmitCompleteProps = {
  summary: {
    imageUrl: 'blob:butter-squid',
    name: '버터풍미 오징어채',
    metaText: '식품 > 과자/떡/베이커리 > 스낵 · 4,900원 · 200g · 1개',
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
      screen.getByText('식품 > 과자/떡/베이커리 > 스낵 · 4,900원 · 200g · 1개'),
    ).toBeInTheDocument();
    expect(screen.getByText('승인 대기')).toBeInTheDocument();
  });

  // TC 시나리오 없음: ROC-274 — 요청 상품명이 길면 두 줄까지 보이고 전체 이름은 title로 볼 수 있다(한 줄 말줄임이라 전체를 볼 방법이 없었다)
  it('ROC-274: 긴 상품명은 두 줄까지 보이고 전체 이름이 title에 있다', () => {
    const longName =
      '버터풍미 오징어채 대용량 가족 나눔 세트 (오징어 90% 부드러운 식감 간편 간식 200g 5봉)';
    renderComplete({ summary: { ...PROPS.summary, name: longName } });

    const name = screen.getByText(longName);
    expect(name).toHaveClass('line-clamp-2', 'wrap-anywhere');
    expect(name).not.toHaveClass('truncate');
    expect(name).toHaveAttribute('title', longName);
  });

  it('ROC-274: 320처럼 글 칸이 좁아지면 상태 배지가 아래 줄로 내려간다(글 칸 최소 폭 112)', () => {
    renderComplete();
    const row = screen.getByText('승인 대기').closest('div.bg-sunk');
    expect(row).toHaveClass('flex-wrap');
    expect(screen.getByText('버터풍미 오징어채').parentElement).toHaveClass('min-w-28', 'flex-1');
  });

  // TC 시나리오 없음: ROC-273 — 보이는 모양(데스크톱 [상태 보기][새 상품 만들기], 모바일 새 상품 만들기가 위)은 그대로 두고,
  // DOM(포커스) 순서를 데스크톱 보이는 순서(상태 보기 → 새 상품 만들기)에 맞춘다(WCAG 1.3.2·2.4.3)
  it('ROC-273: DOM 순서는 데스크톱에서 보이는 순서(상태 보기 → 새 상품 만들기)이고, 모양은 CSS가 맞춘다', () => {
    renderComplete();

    const status = screen.getByRole('link', { name: '관리자 페이지에서 상태 보기' });
    const create = screen.getByRole('button', { name: '새 상품 만들기' });
    expect(status.compareDocumentPosition(create) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    // 데스크톱은 가로 정방향, 모바일(Figma 171:3525)은 세로로 거꾸로 쌓아 새 상품 만들기가 위에 온다.
    const group = status.parentElement;
    expect(group).toHaveClass('flex-col-reverse', 'xl:flex-row');
    expect(group).not.toHaveClass('xl:flex-row-reverse');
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
