import type { ReactNode } from 'react';
import { ProductImage } from './ProductImage';

/**
 * 대표 이미지가 없거나 불러오지 못했을 때의 자리표시(Figma Image/Product Placeholder L, 193:3489·143:198).
 * 판매자·운영자에게 대표 이미지 규격(1:1)을 알리는 뜻이라 보인다. 소비자 화면은 바탕만 남긴다(ProductImage 기본, Guide H).
 */
const DEFAULT_IMAGE_PLACEHOLDER = (
  <div className="flex size-full flex-col items-center justify-center gap-2">
    <p className="text-h2 text-fg2">이미지</p>
    <p className="text-caption text-cap">대표 이미지 1:1</p>
  </div>
);

export interface ProductPagePreviewProps {
  /** 대표 이미지 주소. 비었거나 불러오지 못하면 imagePlaceholder를 보인다. */
  imageUrl: string;
  /** 이미지 자리표시. 기본은 "이미지 / 대표 이미지 1:1". */
  imagePlaceholder?: ReactNode;
  /** "가공식품 > 중분류 > 소분류" */
  categoryPath: string;
  name: string;
  /** 가격 글자. 보통 formatPrice 결과이고, 판매자 작성 중에는 자리표시 문구일 수 있다. */
  priceText: string;
  unitLabel: string;
  description: string;
  keywords: readonly string[];
}

/**
 * 장보기 상품 페이지 미리보기(Figma Product Preview 30:82). 판매자 실시간 미리보기(SCR-019)와 운영자 검토(SCR-026)가 함께 쓴다.
 * 대표 이미지는 1:1, 브랜드명(기업명)은 보이지 않는다(D2·BR-003). 자리표시 문구는 부르는 쪽이 정해 넘긴다.
 */
export function ProductPagePreview({
  imageUrl,
  imagePlaceholder = DEFAULT_IMAGE_PLACEHOLDER,
  categoryPath,
  name,
  priceText,
  unitLabel,
  description,
  keywords,
}: ProductPagePreviewProps) {
  return (
    <div className="flex flex-col gap-2">
      <ProductImage
        imageUrl={imageUrl}
        alt="대표 이미지"
        className="w-full"
        placeholder={imagePlaceholder}
      />
      <p className="text-caption text-cap">{categoryPath}</p>
      <p className="text-h3 break-words text-fg">{name}</p>
      <div className="flex flex-wrap items-baseline gap-x-2">
        <p className="text-price text-fg">{priceText}</p>
        <p className="text-caption text-cap">{unitLabel}</p>
      </div>
      <div className="flex flex-col gap-1 py-2">
        <p className="text-body-sm-strong text-sub">상품 소개</p>
        <p className="text-body-sm break-words whitespace-pre-line text-fg">{description}</p>
      </div>
      {keywords.length > 0 && (
        <p className="text-caption text-cap">검색 키워드: {keywords.join(', ')}</p>
      )}
    </div>
  );
}
