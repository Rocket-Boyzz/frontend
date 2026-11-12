import { parseKeywords, type ProductCreateValues } from './productCreateForm';
import type { ImageGenerationRequest } from './imageGenerationTypes';

/**
 * AI 서버가 받는 입력 크기 상한(ai ADR 2026-11-12-product-image-generation §2 보완, 앞뒤 공백을 뺀 글자 수).
 * 넘으면 AI가 400 INVALID_INPUT으로 거절한다. backend는 길이 상한이 없어 AI까지 갔다가 오류로 돌아오므로, 화면이 먼저 알린다.
 * 상품 작성 폼 자체의 규칙(상품 등록 저장)은 이 값과 별개다.
 */
export const IMAGE_INPUT_LIMITS = {
  name: 50,
  keyFeatures: 500,
  keywordCount: 10,
  keywordLength: 20,
} as const;

/**
 * "✧ AI로 만들기"를 누를 수 없는 이유. required = 상품명·소분류·핵심 특징 중 비어 있음, 나머지는 AI 서버 상한 초과.
 * 둘 이상이면 앞에 적은 것이 먼저다.
 */
export type ImageGenerationInputIssue =
  'required' | 'name-too-long' | 'key-features-too-long' | 'keywords-too-many' | 'keyword-too-long';

/** AI 서버(Python len)처럼 코드 포인트 단위로 센다. 이모지는 1자다. */
function lengthOf(text: string): number {
  return Array.from(text).length;
}

export function imageGenerationInputIssue(
  values: ProductCreateValues,
): ImageGenerationInputIssue | null {
  const name = values.name.trim();
  const keyFeatures = values.keyFeatures.trim();
  const categoryId = Number(values.subCategoryId);
  if (!name || !keyFeatures) return 'required';
  if (!Number.isInteger(categoryId) || categoryId <= 0) return 'required';
  if (lengthOf(name) > IMAGE_INPUT_LIMITS.name) return 'name-too-long';
  if (lengthOf(keyFeatures) > IMAGE_INPUT_LIMITS.keyFeatures) return 'key-features-too-long';
  const keywords = parseKeywords(values.keywords);
  if (keywords.length > IMAGE_INPUT_LIMITS.keywordCount) return 'keywords-too-many';
  if (keywords.some((keyword) => lengthOf(keyword) > IMAGE_INPUT_LIMITS.keywordLength)) {
    return 'keyword-too-long';
  }
  return null;
}

/**
 * 대표 이미지 생성 요청을 입력칸에서 만든다. 문제가 있으면(필수 비어 있음·AI 서버 입력 상한 초과) null이다.
 * 가격·용량·설명은 이미지를 만드는 데 쓰지 않아 보내지 않는다.
 */
export function buildImageGenerationRequest(
  values: ProductCreateValues,
  generationGroupId: string,
): ImageGenerationRequest | null {
  if (imageGenerationInputIssue(values) !== null) return null;
  const keywords = parseKeywords(values.keywords);
  return {
    generationGroupId,
    name: values.name.trim(),
    categoryId: Number(values.subCategoryId),
    keyFeatures: values.keyFeatures.trim(),
    ...(keywords.length > 0 && { keywords }),
  };
}

/**
 * 같은 입력인지 비교하는 값. 서버는 마지막으로 완료한 생성과 입력(상품명·카테고리·특징·키워드)이 같으면
 * 다시 만들기를 409 IMAGE_INPUT_UNCHANGED로 막는다. 화면은 같은 규칙으로 미리 막아 요청을 아낀다.
 */
export function imageInputSignature(request: ImageGenerationRequest): string {
  const { name, categoryId, keyFeatures, keywords = [] } = request;
  return JSON.stringify([name, categoryId, keyFeatures, keywords]);
}
