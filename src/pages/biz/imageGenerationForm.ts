import { parseKeywords, type ProductCreateValues } from './productCreateForm';
import type { ImageGenerationRequest } from './imageGenerationTypes';

/**
 * 대표 이미지 생성 요청을 입력칸에서 만든다. 필수(상품명·소분류·핵심 특징) 중 하나라도 비면 null이다
 * (서버도 같은 세 칸을 검사한다, ai ADR 결정 6). 가격·용량·설명은 이미지를 만드는 데 쓰지 않아 보내지 않는다.
 * 키워드는 쉼표로 나눈 값 그대로 보낸다(10개를 넘으면 서버가 400 TOO_MANY_KEYWORDS로 알린다).
 */
export function buildImageGenerationRequest(
  values: ProductCreateValues,
  generationGroupId: string,
): ImageGenerationRequest | null {
  const name = values.name.trim();
  const keyFeatures = values.keyFeatures.trim();
  const categoryId = Number(values.subCategoryId);
  if (!name || !keyFeatures) return null;
  if (!Number.isInteger(categoryId) || categoryId <= 0) return null;
  const keywords = parseKeywords(values.keywords);
  return {
    generationGroupId,
    name,
    categoryId,
    keyFeatures,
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
