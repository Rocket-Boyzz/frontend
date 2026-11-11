import type { ContentHit } from '../../api/productCheck';
import { withParticle } from '../../utils/koreanParticle';
import type { ForbiddenHit, ProductCreateFieldName, ProductDraftInput } from './productCreateTypes';

/*
 * SCR-019 상품 정보 입력 규칙(ROC-43). 값 규칙은 데이터 스키마·backend ADR(product-draft-api·product-total-amount)을 따른다.
 * 서버가 최종 판단하므로 서버가 돌려준 오류는 같은 칸에 보인다(productDraftErrors.ts).
 */

/** 입력 칸 값. select는 고른 분류 id 문자열(고르지 않으면 빈 문자열)이다. */
export interface ProductCreateValues {
  name: string;
  midCategoryId: string;
  subCategoryId: string;
  price: string;
  keywords: string;
  unitLabel: string;
  /** 전체 중량(숫자 문자열). 단위는 고른 소분류의 amountUnit이고 값에 넣지 않는다. */
  totalAmount: string;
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
  totalAmount: '',
  keyFeatures: '',
  description: '',
};

/** 테스트 가격 하한(원). 상한은 없다. */
export const PRICE_MIN = 100;
export const KEYWORD_MAX_COUNT = 10;
/** 전체 중량 상한(서버 numeric(10,2) 규칙)과 소수 자릿수. */
export const TOTAL_AMOUNT_MAX = 99999999.99;
const TOTAL_AMOUNT_MAX_INTEGER_DIGITS = 8;
const TOTAL_AMOUNT_MAX_DECIMAL_DIGITS = 2;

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
  totalAmount: '전체 중량을 입력해 주세요.',
  keyFeatures: '핵심 특징을 입력해 주세요.',
  description: '상품 상세 설명을 입력해 주세요.',
};

/**
 * 상품 상세 설명 글자 수 상한(공통 ADR-066 결정 5·ADR-068). 화면에서만 막는다.
 * AI 설명 초안이 다시 써도 넘을 수 있고, backend는 수정본 저장(POST /product-drafts/{id}/revisions)에서 길이를 검증하지 않는다.
 */
export const DESCRIPTION_MAX_LENGTH = 500;

/** 상품 상세 설명이 500자를 넘을 때 문구. Figma에 없어 같은 말투로 정했다. */
export const DESCRIPTION_TOO_LONG_MESSAGE = `상품 상세 설명은 ${DESCRIPTION_MAX_LENGTH}자 이내로 입력해 주세요.`;

/**
 * 상품 상세 설명 글자 수. 앞뒤 공백은 빼고 안쪽 공백은 센다(ADR-066 결정 1).
 * AI 서버(Python len)처럼 코드 포인트 단위로 세어 이모지는 1자다.
 */
export function descriptionLength(description: string): number {
  return Array.from(description.trim()).length;
}

export function isDescriptionTooLong(description: string): boolean {
  return descriptionLength(description) > DESCRIPTION_MAX_LENGTH;
}

/** 전체 중량이 서버 규칙(backend ADR product-total-amount)에 맞지 않을 때 문구. 서버 안내 문구와 같은 뜻이다. */
export const TOTAL_AMOUNT_INVALID_MESSAGE = `전체 중량은 0보다 크고 ${TOTAL_AMOUNT_MAX} 이하인 숫자(소수 둘째 자리까지)로 입력해 주세요.`;

/** 오류 요약에 쓰는 칸 이름. 순서가 화면의 칸 순서다. 상세 설명은 Figma 요약 문구(50:537)를 따랐다. */
const SUMMARY_LABELS: Record<ProductCreateFieldName, string> = {
  name: '상품명',
  midCategoryId: '중분류',
  price: '테스트 가격',
  subCategoryId: '소분류',
  keywords: '검색 키워드',
  unitLabel: '용량·구성',
  totalAmount: '전체 중량',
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

const TOTAL_AMOUNT_FORMAT = /^(\d+)(?:\.(\d+))?$/;
const TRAILING_ZEROS = /0+$/;
const LEADING_ZEROS = /^0+(?=\d)/;

/**
 * 전체 중량을 숫자로 읽는다. 서버 규칙과 같다: 0보다 크고, 소수 둘째 자리까지(끝의 0은 세지 않는다), 99999999.99 이하.
 * "1,200"처럼 쉼표·공백은 가격 칸처럼 받아 주고, 지수 표기·단위 글자·"5."·".5"는 받지 않는다.
 * 규칙에 맞지 않으면 null이다(요청에 문자열이 아니라 이 숫자를 보낸다).
 */
export function parseTotalAmount(value: string): number | null {
  const match = TOTAL_AMOUNT_FORMAT.exec(value.replace(PRICE_SEPARATOR, ''));
  if (!match) return null;
  const integerPart = match[1].replace(LEADING_ZEROS, '');
  const decimalPart = (match[2] ?? '').replace(TRAILING_ZEROS, '');
  if (
    integerPart.length > TOTAL_AMOUNT_MAX_INTEGER_DIGITS ||
    decimalPart.length > TOTAL_AMOUNT_MAX_DECIMAL_DIGITS
  ) {
    return null;
  }
  const amount = Number(decimalPart ? `${integerPart}.${decimalPart}` : integerPart);
  return amount > 0 && amount <= TOTAL_AMOUNT_MAX ? amount : null;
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
  if (!values.totalAmount.trim()) errors.totalAmount = PRODUCT_CREATE_MESSAGES.totalAmount;
  else if (parseTotalAmount(values.totalAmount) === null) {
    errors.totalAmount = TOTAL_AMOUNT_INVALID_MESSAGE;
  }
  if (!values.keyFeatures.trim()) errors.keyFeatures = PRODUCT_CREATE_MESSAGES.keyFeatures;
  if (!values.description.trim()) errors.description = PRODUCT_CREATE_MESSAGES.description;
  else if (isDescriptionTooLong(values.description)) {
    errors.description = DESCRIPTION_TOO_LONG_MESSAGE;
  }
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
  const totalAmount = parseTotalAmount(values.totalAmount);
  const categoryId = Number(values.subCategoryId);
  if (price === null || totalAmount === null || !Number.isInteger(categoryId) || categoryId <= 0) {
    return null;
  }
  if (isDescriptionTooLong(values.description)) return null;
  return {
    name: values.name.trim(),
    categoryId,
    price,
    totalAmount,
    keywords: parseKeywords(values.keywords),
    unitLabel: values.unitLabel.trim(),
    keyFeatures: values.keyFeatures.trim(),
    description: values.description.trim(),
    mainProductImageId,
  };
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

/** 서버 hits의 field 중 이 화면에 입력칸이 있는 것. 키워드는 keywords[0]처럼 원소 위치가 붙어 따로 읽는다. */
const FORBIDDEN_HIT_FIELDS: ReadonlySet<string> = new Set<ProductCreateFieldName>([
  'name',
  'keyFeatures',
  'description',
  'unitLabel',
]);
const KEYWORD_HIT_FIELD = /^keywords\[\d+\]$/;

function toInputFieldOfHit(field: string): ProductCreateFieldName | undefined {
  if (KEYWORD_HIT_FIELD.test(field)) return 'keywords';
  return FORBIDDEN_HIT_FIELDS.has(field) ? (field as ProductCreateFieldName) : undefined;
}

/**
 * 서버 productCheck.hits를 칸별 감지 단어 목록으로 바꾼다(SCR-019 금지어 표시).
 * 같은 칸의 같은 단어는 한 번만 쓰고, keywords[i]는 검색 키워드 칸으로 모은다.
 * 이 화면에 칸이 없는 field(옛 수정본의 companyDescription 등)는 버린다.
 * hit의 start·end는 UTF-16 인덱스이고, 문구는 감지 단어만 보이므로 쓰지 않는다.
 */
export function toForbiddenHits(hits: readonly ContentHit[]): ForbiddenHit[] {
  const wordsByField = new Map<ProductCreateFieldName, string[]>();
  for (const hit of hits) {
    const field = toInputFieldOfHit(hit.field);
    if (!field) continue;
    const words = wordsByField.get(field) ?? [];
    if (!words.includes(hit.text)) words.push(hit.text);
    wordsByField.set(field, words);
  }
  return Array.from(wordsByField, ([field, words]) => ({ field, words }));
}

/** 금지어 표시 문구(Figma 50:537 상세 설명 오류). */
export function forbiddenWordMessage(words: readonly string[]): string {
  const quoted = words.map((word) => `‘${word}’`).join(', ');
  return `금지어 감지: ${quoted} — 실제 브랜드명·상표는 쓸 수 없어요. 고친 뒤 최종 미리보기에서 다시 검사합니다.`;
}
