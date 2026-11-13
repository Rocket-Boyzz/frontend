import { describe, expect, it } from 'vitest';
import { buildIntroDraftRequest } from './introDraftForm';
import {
  EMPTY_PRODUCT_CREATE_VALUES,
  PRODUCT_CREATE_MESSAGES,
  type ProductCreateValues,
  TOTAL_AMOUNT_INVALID_MESSAGE,
} from './productCreateForm';

const VALUES: ProductCreateValues = {
  name: ' 버터풍미 오징어채 ',
  midCategoryId: '10',
  subCategoryId: '101',
  price: '4,900',
  keywords: '오징어채, 버터',
  unitLabel: '200g · 1개 ',
  totalAmount: '200',
  keyFeatures: ' 버터 풍미 ',
  description: '',
};

describe('ROC-262 설명 초안 요청 만들기', () => {
  it('앞뒤 공백을 지우고 소분류 id·가격을 정수로, 있는 선택 값만 담는다', () => {
    const { errors, request } = buildIntroDraftRequest({
      ...VALUES,
      description: ' 직접 쓴 설명 ',
    });

    expect(errors).toEqual({});
    expect(request).toEqual({
      name: '버터풍미 오징어채',
      categoryId: 101,
      price: 4900,
      unitLabel: '200g · 1개',
      keyFeatures: '버터 풍미',
      description: '직접 쓴 설명',
      keywords: ['오징어채', '버터'],
      totalAmount: 200,
    });
  });

  it('상세 설명·키워드·전체 중량은 비어 있어도 요청할 수 있고 요청에 담지 않는다', () => {
    const { request } = buildIntroDraftRequest({
      ...VALUES,
      keywords: ' , ',
      totalAmount: '',
      description: '  ',
    });

    expect(request).toEqual({
      name: '버터풍미 오징어채',
      categoryId: 101,
      price: 4900,
      unitLabel: '200g · 1개',
      keyFeatures: '버터 풍미',
    });
  });

  it('필수 5칸이 모두 비면 칸마다 안내하고 요청하지 않는다(공백뿐인 칸 포함)', () => {
    const { errors, request } = buildIntroDraftRequest({
      ...EMPTY_PRODUCT_CREATE_VALUES,
      name: '   ',
    });

    expect(request).toBeNull();
    expect(errors).toEqual({
      name: PRODUCT_CREATE_MESSAGES.name,
      subCategoryId: PRODUCT_CREATE_MESSAGES.subCategoryId,
      price: PRODUCT_CREATE_MESSAGES.price,
      unitLabel: PRODUCT_CREATE_MESSAGES.unitLabel,
      keyFeatures: PRODUCT_CREATE_MESSAGES.keyFeatures,
    });
  });

  it.each(['99', '4900.5', '사천원'])(
    '테스트 가격 "%s"는 100원 이상 정수가 아니라 가격 칸에 안내한다',
    (price) => {
      const { errors, request } = buildIntroDraftRequest({ ...VALUES, price });

      expect(request).toBeNull();
      expect(errors).toEqual({ price: PRODUCT_CREATE_MESSAGES.price });
    },
  );

  it('키워드가 10개를 넘거나 전체 중량이 규칙에 맞지 않으면 그 칸에 안내한다', () => {
    const keywords = Array.from({ length: 11 }, (_, index) => `키워드${index}`).join(', ');

    const { errors, request } = buildIntroDraftRequest({
      ...VALUES,
      keywords,
      totalAmount: '0',
    });

    expect(request).toBeNull();
    expect(errors).toEqual({
      keywords: PRODUCT_CREATE_MESSAGES.keywords,
      totalAmount: TOTAL_AMOUNT_INVALID_MESSAGE,
    });
  });
});
