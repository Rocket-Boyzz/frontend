import { render } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { PRODUCT_PHOTO_EDGE_CLASS } from '../ui/classNames';
import { ConsumerPanelStage } from './ConsumerPanelStage';

// TC 시나리오 없음: ROC-277 — 로그인 장식 카드(주문 완료 카드)의 샘플 상품 사진에도 상품 사진 외곽선(1px 안쪽)이 걸린다. 모양은 브라우저에서 확인한다.
describe('ConsumerPanelStage 샘플 상품 사진 (ROC-277)', () => {
  it('ROC-277: 주문 완료 카드의 샘플 상품 사진은 상품 사진 외곽선을 갖고 크기(52px)가 그대로다', () => {
    const { container } = render(<ConsumerPanelStage />);

    const photo = container.querySelector('img[src*="sample-product"]');
    expect(photo).not.toBeNull();
    expect(photo).toHaveClass(...PRODUCT_PHOTO_EDGE_CLASS.split(' '));
    expect(photo).toHaveClass('rounded-xl');
    expect(photo).toHaveAttribute('width', '52');
    expect(photo).toHaveAttribute('height', '52');
  });

  it('ROC-277: 상품 사진이 아닌 그림(색종이·아이콘·카드 원)에는 외곽선을 걸지 않는다', () => {
    const { container } = render(<ConsumerPanelStage />);

    const others = Array.from(container.querySelectorAll('img')).filter(
      (image) => !image.getAttribute('src')?.includes('sample-product'),
    );
    expect(others.length).toBeGreaterThan(0);
    others.forEach((image) => expect(image).not.toHaveClass('outline-image-edge'));
  });
});
