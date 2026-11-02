import type { ForbiddenHit, ProductCreateFieldName, ProductDraftInput } from './productCreateTypes';

/*
 * SCR-019 상품 정보 입력 규칙(ROC-43). 값 규칙은 데이터 스키마·backend ADR(product-draft-api)을 따른다.
 * 서버가 최종 판단하므로 서버 오류는 ROC-44에서 같은 칸에 보인다.
 */

/** 입력 칸 값. select는 고른 분류 id 문자열(고르지 않으면 빈 문자열)이다. */
export interface ProductCreateValues {
  name: string;
  midCategoryId: string;
  subCategoryId: string;
  price: string;
  keywords: string;
  unitLabel: string;
  keyFeatures: string;
  description: string;
}

export type ProductCreateErrors = Partial<Record<ProductCreateFieldName, string>>;

export const EMPTY_PRODUCT_CREATE_VALUES: ProductCreateValues = {
  name: '',
  midCategoryId: '',
  subCategoryId: '',
  price: '',
  keywords: '',
  unitLabel: '',
  keyFeatures: '',
  description: '',
};

/** 테스트 가격 하한(원). 상한은 없다. */
export const PRICE_MIN = 100;
export const KEYWORD_MAX_COUNT = 10;

/**
 * 칸별 오류 문구. price·subCategoryId는 Figma 입력 오류 프레임(50:537) 문구,
 * 나머지는 Figma에 없어 같은 말투로 정했다.
 */
export const PRODUCT_CREATE_MESSAGES: Record<ProductCreateFieldName, string> = {
  name: '상품명을 입력해 주세요.',
  midCategoryId: '중분류를 골라 주세요.',
  price: `테스트 가격을 ${PRICE_MIN}원 이상으로 입력해 주세요.`,
  subCategoryId: '소분류는 필수예요. 네이버 쇼핑 분류에서 골라 주세요.',
  keywords: `검색 키워드는 최대 ${KEYWORD_MAX_COUNT}개까지 넣을 수 있어요.`,
  unitLabel: '용량·구성을 입력해 주세요.',
  keyFeatures: '핵심 특징을 입력해 주세요.',
  description: '상품 상세 설명을 입력해 주세요.',
};

/** 오류 요약에 쓰는 칸 이름. 순서가 화면의 칸 순서다. 상세 설명은 Figma 요약 문구(50:537)를 따랐다. */
const SUMMARY_LABELS: Record<ProductCreateFieldName, string> = {
  name: '상품명',
  midCategoryId: '중분류',
  price: '테스트 가격',
  subCategoryId: '소분류',
  keywords: '검색 키워드',
  unitLabel: '용량·구성',
  keyFeatures: '핵심 특징',
  description: '상세 설명',
};

export const PRODUCT_CREATE_FIELD_ORDER = Object.keys(SUMMARY_LABELS) as ProductCreateFieldName[];

const PRICE_SEPARATOR = /[,\s]/g;
const DIGITS_ONLY = /^\d+$/;

/** "4,900"처럼 쉼표를 넣어도 원 단위 정수로 읽는다. 100원 미만·정수가 아니면 null. */
export function parsePrice(value: string): number | null {
  const digits = value.replace(PRICE_SEPARATOR, '');
  if (!DIGITS_ONLY.test(digits)) return null;
  const price = Number(digits);
  if (!Number.isSafeInteger(price) || price < PRICE_MIN) return null;
  return price;
}

/** 쉼표로 나누고 앞뒤 공백을 지운 뒤 빈 값을 버린다. */
export function parseKeywords(value: string): string[] {
  return value
    .split(',')
    .map((keyword) => keyword.trim())
    .filter(Boolean);
}

export function validateProductCreate(values: ProductCreateValues): ProductCreateErrors {
  const errors: ProductCreateErrors = {};
  if (!values.name.trim()) errors.name = PRODUCT_CREATE_MESSAGES.name;
  if (!values.midCategoryId) errors.midCategoryId = PRODUCT_CREATE_MESSAGES.midCategoryId;
  if (parsePrice(values.price) === null) errors.price = PRODUCT_CREATE_MESSAGES.price;
  if (!values.subCategoryId) errors.subCategoryId = PRODUCT_CREATE_MESSAGES.subCategoryId;
  if (parseKeywords(values.keywords).length > KEYWORD_MAX_COUNT) {
    errors.keywords = PRODUCT_CREATE_MESSAGES.keywords;
  }
  if (!values.unitLabel.trim()) errors.unitLabel = PRODUCT_CREATE_MESSAGES.unitLabel;
  if (!values.keyFeatures.trim()) errors.keyFeatures = PRODUCT_CREATE_MESSAGES.keyFeatures;
  if (!values.description.trim()) errors.description = PRODUCT_CREATE_MESSAGES.description;
  return errors;
}

/** 모든 칸이 비었는지(공백만 있어도 빈 것). 비었으면 최종 미리보기를 누를 수 없다(Figma 193:3440). */
export function isProductCreateEmpty(values: ProductCreateValues): boolean {
  return Object.values(values).every((value) => !value.trim());
}

/** 검사를 통과한 값과 올린 대표 이미지 id만 넘긴다. 통과하지 못하면 null. */
export function toProductDraftInput(
  values: ProductCreateValues,
  mainProductImageId: string,
): ProductDraftInput | null {
  const price = parsePrice(values.price);
  const categoryId = Number(values.subCategoryId);
  if (price === null || !Number.isInteger(categoryId) || categoryId <= 0) return null;
  return {
    name: values.name.trim(),
    categoryId,
    price,
    keywords: parseKeywords(values.keywords),
    unitLabel: values.unitLabel.trim(),
    keyFeatures: values.keyFeatures.trim(),
    description: values.description.trim(),
    mainProductImageId,
  };
}

const HANGUL_START = 0xac00;
const HANGUL_END = 0xd7a3;
const JONGSEONG_COUNT = 28;

/** 마지막 글자에 받침이 있는지. 한글이 아니면 받침 없음으로 본다. */
function hasFinalConsonant(word: string): boolean {
  const code = word.charCodeAt(word.length - 1);
  if (code < HANGUL_START || code > HANGUL_END) return false;
  return (code - HANGUL_START) % JONGSEONG_COUNT !== 0;
}

function withParticle(word: string, withFinal: string, withoutFinal: string): string {
  return `${word}${hasFinalConsonant(word) ? withFinal : withoutFinal}`;
}

/**
 * 요약의 칸 목록 구분자. Figma 50:537은 가운뎃점(·)이지만, 칸 이름 '용량·구성'에도 가운뎃점이 있어
 * 두 칸처럼 읽히므로 쉼표를 쓴다.
 */
const LABEL_SEPARATOR = ', ';

/**
 * 대표 이미지 문제(ROC-45). missing은 유효한(서버에 올라간) 이미지가 없음, uploading은 아직 올리는 중.
 */
export type ImageIssue = 'missing' | 'uploading';

/** 요약에서 대표 이미지 칸 이름. 화면 순서대로 다른 칸 뒤에 둔다. */
const IMAGE_SUMMARY_LABEL = '대표 이미지';

interface ErrorSummaryInput {
  errors: ProductCreateErrors;
  values: ProductCreateValues;
  forbiddenHits?: readonly ForbiddenHit[];
  imageIssue?: ImageIssue;
}

/**
 * 폼 위 오류 요약(Figma 50:537 Notice Error). 비어 있는 칸, 형식이 맞지 않는 칸, 금지어를 차례로 쓴다.
 * 확인할 것이 없으면 undefined.
 */
export function buildErrorSummary({
  errors,
  values,
  forbiddenHits = [],
  imageIssue,
}: ErrorSummaryInput): string | undefined {
  const emptyLabels: string[] = [];
  const invalidLabels: string[] = [];
  for (const field of PRODUCT_CREATE_FIELD_ORDER) {
    if (!errors[field]) continue;
    const target = values[field].trim() ? invalidLabels : emptyLabels;
    target.push(SUMMARY_LABELS[field]);
  }
  if (imageIssue === 'missing') emptyLabels.push(IMAGE_SUMMARY_LABEL);

  const parts: string[] = [];
  if (emptyLabels.length > 0) {
    parts.push(`${withParticle(emptyLabels.join(LABEL_SEPARATOR), '이', '가')} 비어 있어요.`);
  }
  if (invalidLabels.length > 0) {
    parts.push(
      `${withParticle(invalidLabels.join(LABEL_SEPARATOR), '을', '를')} 다시 확인해 주세요.`,
    );
  }
  if (imageIssue === 'uploading') parts.push(`${IMAGE_SUMMARY_LABEL}를 올리는 중이에요.`);
  for (const hit of forbiddenHits) {
    if (hit.words.length === 0) continue;
    parts.push(
      `${SUMMARY_LABELS[hit.field]}에 금지어 ${hit.words.length}개(${hit.words.join(', ')})가 있어요.`,
    );
  }
  if (parts.length === 0) return undefined;
  return `진열 요청 전에 확인해 주세요: ${parts.join(' ')} 입력한 내용은 그대로 남아 있어요.`;
}

/** 금지어 표시 문구(Figma 50:537 상세 설명 오류). */
export function forbiddenWordMessage(words: readonly string[]): string {
  const quoted = words.map((word) => `‘${word}’`).join(', ');
  return `금지어 감지: ${quoted} — 실제 브랜드명·상표는 쓸 수 없어요. 고친 뒤 최종 미리보기에서 다시 검사합니다.`;
}
