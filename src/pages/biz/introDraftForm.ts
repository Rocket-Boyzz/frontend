import {
  KEYWORD_MAX_COUNT,
  parseKeywords,
  parsePrice,
  parseTotalAmount,
  PRODUCT_CREATE_MESSAGES,
  type ProductCreateErrors,
  type ProductCreateValues,
  TOTAL_AMOUNT_INVALID_MESSAGE,
} from './productCreateForm';
import type { IntroDraftRequest } from './introDraftTypes';

/**
 * 설명 초안을 요청하기 전에 입력칸을 검사한다(서버도 같은 필수 5칸을 검사한다, POST /intro-drafts).
 * 필수: 상품명·소분류·테스트 가격(100원 이상)·용량 · 구성·핵심 특징. 값이 있는 선택 칸(키워드·전체 중량)은 서버 규칙에 맞아야 한다.
 * 상세 설명은 초안이 채우는 칸이라 비어 있어도 된다. 오류가 있으면 request는 null이고 요청하지 않는다.
 * 오류 문구는 최종 미리보기의 칸 오류(PRODUCT_CREATE_MESSAGES)와 같다.
 */
export function buildIntroDraftRequest(values: ProductCreateValues): {
  errors: ProductCreateErrors;
  request: IntroDraftRequest | null;
} {
  const errors: ProductCreateErrors = {};
  const name = values.name.trim();
  const unitLabel = values.unitLabel.trim();
  const keyFeatures = values.keyFeatures.trim();
  const price = parsePrice(values.price);
  const categoryId = Number(values.subCategoryId);
  const keywords = parseKeywords(values.keywords);
  const totalAmountText = values.totalAmount.trim();
  const totalAmount = totalAmountText ? parseTotalAmount(totalAmountText) : null;

  if (!name) errors.name = PRODUCT_CREATE_MESSAGES.name;
  if (!Number.isInteger(categoryId) || categoryId <= 0) {
    errors.subCategoryId = PRODUCT_CREATE_MESSAGES.subCategoryId;
  }
  if (price === null) errors.price = PRODUCT_CREATE_MESSAGES.price;
  if (!unitLabel) errors.unitLabel = PRODUCT_CREATE_MESSAGES.unitLabel;
  if (!keyFeatures) errors.keyFeatures = PRODUCT_CREATE_MESSAGES.keyFeatures;
  if (keywords.length > KEYWORD_MAX_COUNT) errors.keywords = PRODUCT_CREATE_MESSAGES.keywords;
  if (totalAmountText && totalAmount === null) errors.totalAmount = TOTAL_AMOUNT_INVALID_MESSAGE;

  if (Object.keys(errors).length > 0 || price === null) return { errors, request: null };
  const description = values.description.trim();
  return {
    errors,
    request: {
      name,
      categoryId,
      price,
      unitLabel,
      keyFeatures,
      ...(description && { description }),
      ...(keywords.length > 0 && { keywords }),
      ...(totalAmount !== null && { totalAmount }),
    },
  };
}
