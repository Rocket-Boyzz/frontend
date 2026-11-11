import { describe, expect, it } from 'vitest';
import {
  buildErrorSummary,
  DESCRIPTION_MAX_LENGTH,
  DESCRIPTION_TOO_LONG_MESSAGE,
  descriptionLength,
  EMPTY_PRODUCT_CREATE_VALUES,
  isProductCreateEmpty,
  KEYWORD_MAX_COUNT,
  toForbiddenHits,
  parseKeywords,
  parsePrice,
  parseTotalAmount,
  PRODUCT_CREATE_MESSAGES,
  TOTAL_AMOUNT_INVALID_MESSAGE,
  TOTAL_AMOUNT_MAX,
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
  totalAmount: ' 600 ',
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

  describe('전체 중량(ROC-44, 서버 규칙: 0보다 큼·소수 둘째 자리까지·99999999.99 이하)', () => {
    it.each([
      ['600', 600],
      [' 600 ', 600],
      ['600.5', 600.5],
      ['600.50', 600.5],
      ['600.500', 600.5],
      ['0.01', 0.01],
      ['1,200', 1200],
      ['99999999.99', TOTAL_AMOUNT_MAX],
      ['99999999.990', TOTAL_AMOUNT_MAX],
      ['00600', 600],
    ])('%s 를 숫자 %d 로 읽는다', (input, expected) => {
      expect(parseTotalAmount(input)).toBe(expected);
    });

    it.each([
      '',
      '  ',
      '0',
      '0.00',
      '-5',
      '600.001',
      '99999999.999',
      '100000000',
      '99999999.991',
      '6e2',
      '600g',
      '.5',
      '1.',
      'abc',
    ])('%s 는 서버 규칙에 맞지 않아 null이다', (input) => {
      expect(parseTotalAmount(input)).toBeNull();
    });
  });

  // TC 시나리오 없음: ROC-292 — 상품 상세 설명은 앞뒤 공백을 뺀 글자 수가 500자를 넘으면 안 된다(ADR-068, 공백 포함·코드 포인트 단위)
  describe('ROC-292 상품 상세 설명 500자', () => {
    it('제한은 500자다', () => {
      expect(DESCRIPTION_MAX_LENGTH).toBe(500);
    });

    it('글자 수는 앞뒤 공백을 빼고 안쪽 공백은 세며, 이모지는 1자다', () => {
      expect(descriptionLength('  가 나\n다  ')).toBe(5);
      expect(descriptionLength('😀😀')).toBe(2);
      expect(descriptionLength('')).toBe(0);
    });

    it('500자까지는 통과하고 501자부터 오류다', () => {
      const ok = validateProductCreate({ ...FILLED, description: '가'.repeat(500) });
      expect(ok.description).toBeUndefined();
      const tooLong = validateProductCreate({ ...FILLED, description: '가'.repeat(501) });
      expect(tooLong.description).toBe(DESCRIPTION_TOO_LONG_MESSAGE);
    });

    it('앞뒤 공백은 세지 않아 500자 + 공백은 통과하고, 안쪽 공백은 센다', () => {
      expect(
        validateProductCreate({ ...FILLED, description: `  ${'가'.repeat(500)}  \n` }).description,
      ).toBeUndefined();
      expect(
        validateProductCreate({ ...FILLED, description: `${'가'.repeat(250)} ${'나'.repeat(250)}` })
          .description,
      ).toBe(DESCRIPTION_TOO_LONG_MESSAGE);
    });

    it('이모지 500개는 코드 포인트 500자라 통과한다(UTF-16 길이로는 1000)', () => {
      const description = '😀'.repeat(500);
      expect(description.length).toBe(1000);
      expect(validateProductCreate({ ...FILLED, description }).description).toBeUndefined();
      expect(
        validateProductCreate({ ...FILLED, description: `${description}😀` }).description,
      ).toBe(DESCRIPTION_TOO_LONG_MESSAGE);
    });

    it('500자를 넘는 설명은 저장 요청으로 만들지 않는다', () => {
      expect(toProductDraftInput({ ...FILLED, description: '가'.repeat(501) }, 'img-1')).toBeNull();
      expect(
        toProductDraftInput({ ...FILLED, description: '가'.repeat(500) }, 'img-1'),
      ).not.toBeNull();
    });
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
        totalAmount: PRODUCT_CREATE_MESSAGES.totalAmount,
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

    it('전체 중량이 비면 입력 안내, 서버 규칙에 맞지 않으면 규칙 안내를 둔다', () => {
      expect(validateProductCreate({ ...FILLED, totalAmount: '' }).totalAmount).toBe(
        PRODUCT_CREATE_MESSAGES.totalAmount,
      );
      expect(validateProductCreate({ ...FILLED, totalAmount: '0' }).totalAmount).toBe(
        TOTAL_AMOUNT_INVALID_MESSAGE,
      );
      expect(validateProductCreate({ ...FILLED, totalAmount: '600.001' }).totalAmount).toBe(
        TOTAL_AMOUNT_INVALID_MESSAGE,
      );
      expect(validateProductCreate({ ...FILLED, totalAmount: '600' }).totalAmount).toBeUndefined();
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
      totalAmount: 600,
      unitLabel: '200g · 1개',
      keyFeatures: '버터 풍미 / 부드러운 식감',
      description: '고소한 버터풍미 오징어채.',
      mainProductImageId: 'img-1',
    });
  });

  it('ROC-44: 전체 중량은 문자열이 아니라 숫자로 넘기고, 규칙에 맞지 않으면 넘기지 않는다', () => {
    expect(toProductDraftInput({ ...FILLED, totalAmount: '600.50' }, 'img-1')?.totalAmount).toBe(
      600.5,
    );
    expect(toProductDraftInput({ ...FILLED, totalAmount: '0' }, 'img-1')).toBeNull();
  });

  describe('ROC-44 서버 금지어 hits를 칸별 감지 단어로 바꾸기', () => {
    it('field별로 모으고 같은 단어는 한 번만 보인다', () => {
      expect(
        toForbiddenHits([
          { text: '비비고', field: 'description', start: 0, end: 3 },
          { text: '비비고', field: 'description', start: 20, end: 23 },
          { text: '백설', field: 'description', start: 30, end: 32 },
          { text: '농심', field: 'name', start: 0, end: 2 },
          { text: '청정원', field: 'keyFeatures', start: 5, end: 8 },
          { text: '오뚜기', field: 'unitLabel', start: 0, end: 3 },
        ]),
      ).toEqual([
        { field: 'description', words: ['비비고', '백설'] },
        { field: 'name', words: ['농심'] },
        { field: 'keyFeatures', words: ['청정원'] },
        { field: 'unitLabel', words: ['오뚜기'] },
      ]);
    });

    it('keywords[i]는 검색 키워드 칸으로 보낸다', () => {
      expect(
        toForbiddenHits([
          { text: '백설', field: 'keywords[0]', start: 0, end: 2 },
          { text: '해찬들', field: 'keywords[2]', start: 0, end: 3 },
        ]),
      ).toEqual([{ field: 'keywords', words: ['백설', '해찬들'] }]);
    });

    it('이 화면에 칸이 없는 field(옛 companyDescription 등)는 버린다', () => {
      expect(
        toForbiddenHits([{ text: '비비고', field: 'companyDescription', start: 0, end: 3 }]),
      ).toEqual([]);
    });

    it('걸린 표현이 없으면 빈 목록이다', () => {
      expect(toForbiddenHits([])).toEqual([]);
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

    it('ROC-44: 전체 중량은 용량·구성 다음 칸 순서로 요약에 쓴다', () => {
      expect(
        buildErrorSummary({
          errors: {
            unitLabel: PRODUCT_CREATE_MESSAGES.unitLabel,
            totalAmount: PRODUCT_CREATE_MESSAGES.totalAmount,
            keyFeatures: PRODUCT_CREATE_MESSAGES.keyFeatures,
          },
          values: { ...FILLED, unitLabel: '', totalAmount: '', keyFeatures: '' },
        }),
      ).toBe(
        '진열 요청 전에 확인해 주세요: 용량·구성, 전체 중량, 핵심 특징이 비어 있어요. 입력한 내용은 그대로 남아 있어요.',
      );
    });

    it('확인할 것이 없으면 undefined다', () => {
      expect(buildErrorSummary({ errors: {}, values: FILLED })).toBeUndefined();
    });
  });
});
