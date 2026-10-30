import { useState } from 'react';
import { cx } from '../ui/classNames';

interface ProductImageProps {
  imageUrl: string;
  /** 읽어 줄 이름. 옆에 상품명 글자가 있으면(카드) ''로 넘겨 장식으로 숨긴다. */
  alt: string;
  /**
   * Figma Image/Product Placeholder(100:1161) 크기. L=카드·상세(radius/md), S=64px 썸네일(장바구니·결제, radius/sm).
   * 모서리만 정하고 너비는 className으로 준다.
   */
  size?: 'L' | 'S';
  /** 크기·배치 클래스. 정사각(1:1)과 모서리는 이 컴포넌트가 정한다. */
  className?: string;
}

/**
 * 상품 대표 이미지(1:1). Figma Image/Product Default(47:22)처럼 정사각 틀에 가운데 맞춰 채운다(object-cover).
 * 주소가 비었거나 불러오지 못하면 Image/Product Placeholder(100:1161)의 바탕(bg/sunken)만 남긴다.
 * Placeholder 안의 예시 글자("마라", "대표 이미지 1:1")는 Figma 예시 상품용 임시 표기라 옮기지 않았다(Guide H).
 */
export function ProductImage({ imageUrl, alt, size = 'L', className }: ProductImageProps) {
  // 실패한 주소를 기억해, 다른 상품으로 바뀌면(주소가 달라지면) 다시 불러온다.
  const [failedUrl, setFailedUrl] = useState<string | null>(null);
  const showImage = imageUrl !== '' && failedUrl !== imageUrl;

  return (
    <div
      className={cx(
        'aspect-square overflow-hidden bg-sunk',
        size === 'S' ? 'rounded-sm' : 'rounded-md',
        className,
      )}
    >
      {showImage && (
        <img
          src={imageUrl}
          alt={alt}
          onError={() => setFailedUrl(imageUrl)}
          className="size-full object-cover"
        />
      )}
    </div>
  );
}
