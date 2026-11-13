import { type ReactNode, useState } from 'react';
import { cx, PRODUCT_PHOTO_EDGE_CLASS } from '../ui/classNames';

interface ProductImageProps {
  imageUrl: string;
  /** 읽어 줄 이름. 옆에 상품명 글자가 있으면(카드) ''로 넘겨 장식으로 숨긴다. */
  alt: string;
  /**
   * Figma Image/Product Placeholder(100:1161) 크기. L=카드·상세(radius/md), S=64px 썸네일(장바구니·결제, radius/sm).
   * 모서리만 정하고 너비는 className으로 준다.
   */
  size?: 'L' | 'S';
  /**
   * 틀 비율. square=1:1(기본, 카드·상단 대표 이미지), portrait=3:4 세로형(상세 '상품 설명' 본문, ROC-329).
   * 어느 쪽이든 사진은 가운데 맞춰 채운다(object-cover).
   */
  ratio?: 'square' | 'portrait';
  /** 크기·배치 클래스. 비율과 모서리는 이 컴포넌트가 정한다. */
  className?: string;
  /**
   * 이미지가 없거나 불러오지 못했을 때 바탕 위에 보일 내용. 기본은 바탕만 남긴다.
   * 판매자 미리보기(SCR-019 193:3489)는 규격을 알리려고 "이미지 / 대표 이미지 1:1"을 넘긴다.
   */
  placeholder?: ReactNode;
  /**
   * 바깥 요소. 기본 div. 버튼·링크 안처럼 phrasing content만 넣을 수 있는 자리에서는 'span'을 준다(block으로 그려 모양은 같다).
   * span일 때 placeholder에는 phrasing content만 넣는다.
   */
  as?: 'div' | 'span';
}

/**
 * 상품 대표 이미지(기본 1:1, ratio로 3:4). Figma Image/Product Default(47:22)처럼 정사각 틀에 가운데 맞춰 채운다(object-cover).
 * 주소가 비었거나 불러오지 못하면 Image/Product Placeholder(100:1161)의 바탕(bg/sunken)만 남긴다.
 * Placeholder 안의 예시 글자("마라", "대표 이미지 1:1")는 소비자 화면에서는 Figma 예시 상품용 임시 표기라 옮기지 않았다(Guide H).
 * 판매자 미리보기는 같은 글자가 판매자에게 대표 이미지 규격을 알리는 뜻이라 placeholder로 넘겨 보인다(SCR-019 193:3489).
 */
export function ProductImage({
  imageUrl,
  alt,
  size = 'L',
  ratio = 'square',
  className,
  placeholder,
  as: Tag = 'div',
}: ProductImageProps) {
  // 실패한 주소를 기억해, 다른 상품으로 바뀌면(주소가 달라지면) 다시 불러온다.
  const [failedUrl, setFailedUrl] = useState<string | null>(null);
  const showImage = imageUrl !== '' && failedUrl !== imageUrl;

  return (
    <Tag
      className={cx(
        'block overflow-hidden bg-sunk',
        ratio === 'portrait' ? 'aspect-3/4' : 'aspect-square',
        size === 'S' ? 'rounded-sm' : 'rounded-md',
        className,
      )}
    >
      {showImage ? (
        <img
          src={imageUrl}
          alt={alt}
          onError={() => setFailedUrl(imageUrl)}
          // 흰 바탕 위 밝은 사진의 가장자리를 1px 안쪽 외곽선으로 구분한다(ROC-277). 둥근 틀 모서리를 따라가게 rounded-[inherit].
          className={cx('size-full rounded-[inherit] object-cover', PRODUCT_PHOTO_EDGE_CLASS)}
        />
      ) : (
        placeholder
      )}
    </Tag>
  );
}
