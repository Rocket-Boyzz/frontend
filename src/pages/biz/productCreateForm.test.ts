import { describe, expect, it } from 'vitest';
import {
  buildErrorSummary,
  EMPTY_PRODUCT_CREATE_VALUES,
  isProductCreateEmpty,
  KEYWORD_MAX_COUNT,
  parseKeywords,
  parsePrice,
  PRODUCT_CREATE_MESSAGES,
  type ProductCreateValues,
  toProductDraftInput,
  validateProductCreate,
} from './productCreateForm';

const FILLED: ProductCreateValues = {
  name: '  버터풍미 오징어채 ',
  midCategoryId: '10',
  subCategoryId: '101',
  price: '4,900',
  keywords: '오징어채, 버터',
  unitLabel: ' 200g · 1개 ',
  keyFeatures: '버터 풍미 / 부드러운 식감',
  description: '고소한 버터풍미 오징어채.',
};

describe('ROC-43 상품 정보 입력 규칙', () => {
  describe('테스트 가격', () => {
    it.each([
      ['4900', 4900],
      ['4,900', 4900],
      [' 100 ', 100],
      ['1000000', 1000000],
    ])('%s 를 원 단위 정수 %d 로 읽는다', (input, expected) => {
      expect(parsePrice(input)).toBe(expected);
    });

    it.each(['', '99', '0', '4900.5', '-100', '4천', 'abc'])(
      '%s 는 100원 이상 정수가 아니라 null이다',
      (input) => {
        expect(parsePrice(input)).toBeNull();
      },
    );
  });

  describe('검색 키워드', () => {
    it('쉼표로 나누고 앞뒤 공백을 지우고 빈 값을 버린다', () => {
      expect(parseKeywords(' 닭가슴살 ,, 컵밥 , ')).toEqual(['닭가슴살', '컵밥']);
    });

    it('비어 있으면 빈 목록이다', () => {
      expect(parseKeywords('  ')).toEqual([]);
    });
  });

  describe('필수값·형식 검사', () => {
    it('모두 채우면 오류가 없다', () => {
      expect(validateProductCreate(FILLED)).toEqual({});
    });

    it('비어 있는 필수 칸마다 오류 문구를 둔다', () => {
      const errors = validateProductCreate(EMPTY_PRODUCT_CREATE_VALUES);
      expect(errors).toEqual({
        name: PRODUCT_CREATE_MESSAGES.name,
        midCategoryId: PRODUCT_CREATE_MESSAGES.midCategoryId,
        price: PRODUCT_CREATE_MESSAGES.price,
        subCategoryId: PRODUCT_CREATE_MESSAGES.subCategoryId,
        unitLabel: PRODUCT_CREATE_MESSAGES.unitLabel,
        keyFeatures: PRODUCT_CREATE_MESSAGES.keyFeatures,
        description: PRODUCT_CREATE_MESSAGES.description,
      });
    });

    it('공백만 넣은 칸은 비어 있는 것으로 본다', () => {
      const errors = validateProductCreate({ ...FILLED, name: '   ', keyFeatures: ' \n ' });
      expect(errors.name).toBe(PRODUCT_CREATE_MESSAGES.name);
      expect(errors.keyFeatures).toBe(PRODUCT_CREATE_MESSAGES.keyFeatures);
    });

    it('테스트 가격이 100원 미만이면 형식 오류다', () => {
      expect(validateProductCreate({ ...FILLED, price: '50' }).price).toBe(
        PRODUCT_CREATE_MESSAGES.price,
      );
    });

    it(`검색 키워드가 ${KEYWORD_MAX_COUNT}개를 넘으면 오류다`, () => {
      const eleven = Array.from({ length: 11 }, (_, index) => `키워드${index}`).join(',');
      expect(validateProductCreate({ ...FILLED, keywords: eleven }).keywords).toBe(
        PRODUCT_CREATE_MESSAGES.keywords,
      );
      const ten = Array.from({ length: 10 }, (_, index) => `키워드${index}`).join(',');
      expect(validateProductCreate({ ...FILLED, keywords: ten }).keywords).toBeUndefined();
    });
  });

  it('모든 칸이 비었는지 판단한다', () => {
    expect(isProductCreateEmpty(EMPTY_PRODUCT_CREATE_VALUES)).toBe(true);
    expect(isProductCreateEmpty({ ...EMPTY_PRODUCT_CREATE_VALUES, name: ' ' })).toBe(true);
    expect(isProductCreateEmpty({ ...EMPTY_PRODUCT_CREATE_VALUES, keywords: '컵밥' })).toBe(false);
  });

  it('검사를 통과한 값을 서버 값 규칙(앞뒤 공백 제거, 원 단위 정수, 키워드 목록)으로 바꾼다', () => {
    expect(toProductDraftInput(FILLED, 'img-1')).toEqual({
      name: '버터풍미 오징어채',
      categoryId: 101,
      price: 4900,
      keywords: ['오징어채', '버터'],
      unitLabel: '200g · 1개',
      keyFeatures: '버터 풍미 / 부드러운 식감',
      description: '고소한 버터풍미 오징어채.',
      mainProductImageId: 'img-1',
    });
  });

  describe('오류 요약 문구', () => {
    it('비어 있는 칸과 형식 오류 칸을 받침에 맞는 조사로 이어 쓴다', () => {
      expect(
        buildErrorSummary({
          errors: {
            price: PRODUCT_CREATE_MESSAGES.price,
            subCategoryId: PRODUCT_CREATE_MESSAGES.subCategoryId,
          },
          values: { ...FILLED, price: '', subCategoryId: '' },
        }),
      ).toBe(
        '진열 요청 전에 확인해 주세요: 테스트 가격, 소분류가 비어 있어요. 입력한 내용은 그대로 남아 있어요.',
      );

      expect(
        buildErrorSummary({
          errors: { name: PRODUCT_CREATE_MESSAGES.name, price: PRODUCT_CREATE_MESSAGES.price },
          values: { ...FILLED, name: '', price: '50' },
        }),
      ).toBe(
        '진열 요청 전에 확인해 주세요: 상품명이 비어 있어요. 테스트 가격을 다시 확인해 주세요. 입력한 내용은 그대로 남아 있어요.',
      );
    });

    it('금지어가 있으면 칸 이름과 개수, 단어를 함께 쓴다', () => {
      expect(
        buildErrorSummary({
          errors: {},
          values: FILLED,
          forbiddenHits: [{ field: 'description', words: ['비비고'] }],
        }),
      ).toBe(
        '진열 요청 전에 확인해 주세요: 상세 설명에 금지어 1개(비비고)가 있어요. 입력한 내용은 그대로 남아 있어요.',
      );
    });

    it('ROC-45: 대표 이미지가 없으면 비어 있는 칸 끝에, 올리는 중이면 따로 알린다(Figma 50:537)', () => {
      expect(
        buildErrorSummary({
          errors: { price: PRODUCT_CREATE_MESSAGES.price },
          values: { ...FILLED, price: '' },
          imageIssue: 'missing',
        }),
      ).toBe(
        '진열 요청 전에 확인해 주세요: 테스트 가격, 대표 이미지가 비어 있어요. 입력한 내용은 그대로 남아 있어요.',
      );
      expect(buildErrorSummary({ errors: {}, values: FILLED, imageIssue: 'uploading' })).toBe(
        '진열 요청 전에 확인해 주세요: 대표 이미지를 올리는 중이에요. 입력한 내용은 그대로 남아 있어요.',
      );
    });

    it('확인할 것이 없으면 undefined다', () => {
      expect(buildErrorSummary({ errors: {}, values: FILLED })).toBeUndefined();
    });
  });
});
