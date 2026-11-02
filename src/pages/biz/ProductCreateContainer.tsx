import { useState } from 'react';
import { toPriceReferenceState } from './priceReferenceText';
import { MOCK_CATEGORIES, MOCK_PRICE_STATS, mockUploadProductImage } from './productCreateMocks';
import { ProductCreatePage } from './ProductCreatePage';
import type { PriceReferenceState } from './productCreateTypes';
import { useProductImageUpload } from './useProductImageUpload';

const IDLE: PriceReferenceState = { status: 'idle' };

/**
 * SCR-019 상품 페이지 작성(바로 만들기) 화면 연결(ROC-43·45).
 * API를 부르지 않고 목데이터로 그린다. 아래를 실제 연동으로 바꾼다.
 * - 분류 목록: GET /categories (ROC-44. 로딩·오류는 isCategoryLoading·categoryLoadError로 넘김)
 * - 가격 참고: GET /categories/{id}/price-stats (ROC-44. 응답은 toPriceReferenceState로 바꿈)
 * - 대표 이미지: POST /product-images (ROC-46. useProductImageUpload에 넘기는 업로드 함수만 바꿈)
 * - 최종 미리보기: POST /product-drafts·revisions 저장, 브라우저 임시 저장 (ROC-44·46)
 */
export function ProductCreateContainer() {
  const [subCategoryId, setSubCategoryId] = useState<number | null>(null);
  const image = useProductImageUpload(mockUploadProductImage);

  // 고른 소분류에서 계산할 수 있어 상태로 따로 두지 않는다.
  const priceReference =
    subCategoryId === null ? IDLE : toPriceReferenceState(MOCK_PRICE_STATS[subCategoryId]);

  return (
    <ProductCreatePage
      categories={MOCK_CATEGORIES.items}
      priceReference={priceReference}
      onSubCategoryChange={setSubCategoryId}
      image={image.state}
      onSelectImage={(file) => void image.select(file)}
      onRemoveImage={image.remove}
      onRetryImageUpload={() => void image.retry()}
    />
  );
}
