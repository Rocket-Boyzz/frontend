import { describe, expect, it } from 'vitest';
import { ApiError } from '../../api/apiError';
import { DRAFT_NOT_FOUND_CODE, toSaveFailure } from './productDraftErrors';

function apiError(
  status: number | null,
  code: string,
  message: string,
  fields?: Array<{ field: string; reason: string }>,
) {
  return new ApiError({
    status,
    code,
    message,
    requestId: 'req_9',
    ...(fields && { details: { fields } }),
  });
}

describe('ROC-44 수정본 저장 오류를 입력칸·화면 수준으로 나누기', () => {
  it('REQUIRED_FIELD_MISSING·INVALID_INPUT의 details.fields는 해당 입력칸에 서버 문구로 보인다', () => {
    const failure = toSaveFailure(
      apiError(400, 'REQUIRED_FIELD_MISSING', '필수 항목이 비어 있어요.', [
        { field: 'name', reason: '상품명을 입력해 주세요.' },
        { field: 'totalAmount', reason: '전체 중량을 입력해 주세요.' },
        { field: 'keyFeatures', reason: '핵심 특징을 입력해 주세요.' },
        { field: 'unitLabel', reason: '용량·구성을 입력해 주세요.' },
        { field: 'description', reason: '상품 상세 설명을 입력해 주세요.' },
        { field: 'price', reason: '테스트 가격을 입력해 주세요.' },
      ]),
    );

    expect(failure.fieldErrors).toEqual({
      name: '상품명을 입력해 주세요.',
      totalAmount: '전체 중량을 입력해 주세요.',
      keyFeatures: '핵심 특징을 입력해 주세요.',
      unitLabel: '용량·구성을 입력해 주세요.',
      description: '상품 상세 설명을 입력해 주세요.',
      price: '테스트 가격을 입력해 주세요.',
    });
    expect(failure.error).toBeUndefined();
  });

  it('categoryId는 소분류 칸에, mainProductImageId는 대표 이미지 문구로 보인다', () => {
    const failure = toSaveFailure(
      apiError(400, 'INVALID_INPUT', '입력 값을 확인해 주세요.', [
        { field: 'categoryId', reason: '세부 카테고리를 선택해 주세요.' },
        { field: 'mainProductImageId', reason: '없는 이미지입니다.' },
      ]),
    );

    expect(failure.fieldErrors).toEqual({ subCategoryId: '세부 카테고리를 선택해 주세요.' });
    expect(failure.imageError).toBe('없는 이미지입니다.');
    expect(failure.error).toBeUndefined();
  });

  it('keywords·keywords[0] 같은 필드는 검색 키워드 칸에 보인다', () => {
    const failure = toSaveFailure(
      apiError(400, 'INVALID_INPUT', '입력 값을 확인해 주세요.', [
        { field: 'keywords[1]', reason: '키워드를 확인해 주세요.' },
      ]),
    );

    expect(failure.fieldErrors).toEqual({ keywords: '키워드를 확인해 주세요.' });
  });

  it('details가 없는 INVALID_TEST_PRICE·TOO_MANY_KEYWORDS는 코드로 가격·키워드 칸에 서버 문구를 보인다', () => {
    expect(
      toSaveFailure(apiError(400, 'INVALID_TEST_PRICE', '테스트 가격은 100원 이상이어야 합니다.'))
        .fieldErrors,
    ).toEqual({ price: '테스트 가격은 100원 이상이어야 합니다.' });
    expect(
      toSaveFailure(apiError(400, 'TOO_MANY_KEYWORDS', '키워드는 최대 10개입니다.')).fieldErrors,
    ).toEqual({ keywords: '키워드는 최대 10개입니다.' });
  });

  it('details가 없는 오류는 서버 message와 요청 ID를 담은 화면 수준 오류다(409 PRODUCT_LISTED·403·404 포함)', () => {
    for (const [status, code, message] of [
      [409, 'PRODUCT_LISTED', '진열 중인 상품은 수정할 수 없어요.'],
      [403, 'FORBIDDEN_COMPANY', '다른 기업의 등록 건이에요.'],
      [404, DRAFT_NOT_FOUND_CODE, '등록 건을 찾을 수 없어요.'],
      [400, 'INVALID_INPUT', '요청 본문을 읽을 수 없어요.'],
    ] as const) {
      const failure = toSaveFailure(apiError(status, code, message));
      expect(failure.fieldErrors).toEqual({});
      expect(failure.error).toEqual({ message, requestId: 'req_9' });
    }
  });

  it('연결 실패·서버 내부 오류는 다시 시도 문구의 화면 수준 오류다', () => {
    expect(toSaveFailure(apiError(null, 'NETWORK_ERROR', '')).error?.message).toMatch(
      /다시 시도해 주세요/,
    );
    expect(toSaveFailure(apiError(500, 'INTERNAL_ERROR', '서버 내부 문구')).error?.message).toMatch(
      /다시 시도해 주세요/,
    );
  });

  it('칸에 연결할 수 없는 필드뿐이면 화면 수준 오류로 보인다', () => {
    const failure = toSaveFailure(
      apiError(400, 'INVALID_INPUT', '입력 값을 확인해 주세요.', [
        { field: 'somethingNew', reason: '새 칸 오류' },
      ]),
    );

    expect(failure.fieldErrors).toEqual({});
    expect(failure.error?.message).toBe('입력 값을 확인해 주세요.');
  });

  it('등록 건이 없다는 오류만 등록 건을 새로 만들어야 하는 오류로 알린다', () => {
    expect(toSaveFailure(apiError(404, DRAFT_NOT_FOUND_CODE, '없음')).isDraftMissing).toBe(true);
    expect(toSaveFailure(apiError(409, 'PRODUCT_LISTED', '진열 중')).isDraftMissing).toBe(false);
  });
});
