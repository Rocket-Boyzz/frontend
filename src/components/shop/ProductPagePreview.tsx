import { formatPrice } from './formatPrice';
import { ProductImage } from './ProductImage';

export interface ProductPagePreviewProps {
  imageUrl: string;
  /** "가공식품 > 중분류 > 소분류" */
  categoryPath: string;
  name: string;
  /** 원 단위 정수 */
  price: number;
  unitLabel: string;
  description: string;
  keywords: readonly string[];
}

/**
 * 장보기 상품 페이지 미리보기(Figma Product Preview 30:82). 운영자 검토(SCR-026)에서 쓴다.
 * 대표 이미지는 1:1, 브랜드명(기업명)은 보이지 않는다(D2·BR-003). 이미지가 없으면 ProductImage 바탕만 남긴다.
 * 판매자 작성 화면(ROC-45 ProductDraftPreview)도 같은 Figma 컴포넌트라, 둘이 병합되면 이 컴포넌트로 합친다.
 */
export function ProductPagePreview({
  imageUrl,
  categoryPath,
  name,
  price,
  unitLabel,
  description,
  keywords,
}: ProductPagePreviewProps) {
  return (
    <div className="flex flex-col gap-2">
      <ProductImage imageUrl={imageUrl} alt="대표 이미지" className="w-full" />
      <p className="text-caption text-cap">{categoryPath}</p>
      <p className="text-h3 break-words text-fg">{name}</p>
      <div className="flex flex-wrap items-baseline gap-x-2">
        <p className="text-price text-fg">{formatPrice(price)}</p>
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
