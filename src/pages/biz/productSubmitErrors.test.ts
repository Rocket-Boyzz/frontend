import { describe, expect, it } from 'vitest';
import { ApiError, CLIENT_ERROR_CODES, RETRY_LATER_MESSAGE } from '../../api/apiError';
import { toSubmitFailure } from './productSubmitErrors';

function apiError(
  status: number | null,
  code: string,
  message: string,
  details?: ApiError['details'],
) {
  return new ApiError({ status, code, message, requestId: 'req_49', details });
}

describe('ROC-49 진열 요청 오류를 안내로 나누기', () => {
  it('400 CONTENT_CHECK_FAILED의 details.hits는 검사 미통과 상태(Figma 51:1061)로 바꾼다', () => {
    const hits = [
      { text: '비비고', field: 'description', start: 0, end: 3 },
      { text: '백설', field: 'keywords[1]', start: 0, end: 2 },
    ];

    const failure = toSubmitFailure(
      apiError(400, 'CONTENT_CHECK_FAILED', '최신 수정본에 금지어가 남아 있습니다.', { hits }),
      new Date('2026-11-04T01:00:00Z'),
    );

    expect(failure.check).toEqual({
      result: 'fail',
      hits,
      checkedAt: '2026-11-04T01:00:00.000Z',
    });
    expect(failure.isDraftMissing).toBe(false);
  });

  it('CONTENT_CHECK_FAILED인데 hits가 비었거나 모양이 틀리면 검사 상태로 만들지 않고 서버 문구를 보인다', () => {
    for (const details of [{ hits: [] }, { hits: [{ text: '비비고' }] }, undefined]) {
      const failure = toSubmitFailure(
        apiError(400, 'CONTENT_CHECK_FAILED', '최신 수정본에 금지어가 남아 있습니다.', details),
      );
      expect(failure.check).toBeUndefined();
      expect(failure.error).toEqual({
        message: '최신 수정본에 금지어가 남아 있습니다.',
        requestId: 'req_49',
      });
    }
  });

  it('400 REQUIRED_FIELD_MISSING은 서버 문구 뒤에 빠진 항목 이름을 붙인다', () => {
    const failure = toSubmitFailure(
      apiError(400, 'REQUIRED_FIELD_MISSING', '필수 항목이 비어 있습니다.', {
        fields: [
          { field: 'name', reason: '상품명을 입력해 주세요.' },
          { field: 'categoryId', reason: '세부 카테고리를 선택해 주세요.' },
          { field: 'mainProductImageId', reason: '대표 이미지를 올려 주세요.' },
          { field: 'keywords[0]', reason: '키워드가 비어 있어요.' },
        ],
      }),
    );

    expect(failure.check).toBeUndefined();
    expect(failure.error).toEqual({
      message:
        '필수 항목이 비어 있습니다. 빠진 항목: 상품명, 소분류, 대표 이미지, 검색 키워드. ‘← 수정’에서 채워 주세요.',
      requestId: 'req_49',
    });
  });

  it('REQUIRED_FIELD_MISSING의 모르는 field는 서버 reason을 쓰고, 같은 항목은 한 번만 쓴다', () => {
    const failure = toSubmitFailure(
      apiError(400, 'REQUIRED_FIELD_MISSING', '필수 항목이 비어 있습니다.', {
        fields: [
          { field: 'name', reason: '상품명을 입력해 주세요.' },
          { field: 'name', reason: '상품명을 입력해 주세요.' },
          { field: 'brandStory', reason: '브랜드 이야기를 입력해 주세요.' },
        ],
      }),
    );

    expect(failure.error?.message).toBe(
      '필수 항목이 비어 있습니다. 빠진 항목: 상품명, 브랜드 이야기를 입력해 주세요. ‘← 수정’에서 채워 주세요.',
    );
  });

  it('REQUIRED_FIELD_MISSING에 fields가 없으면 서버 문구만 보인다', () => {
    const failure = toSubmitFailure(
      apiError(400, 'REQUIRED_FIELD_MISSING', '필수 항목이 비어 있습니다.'),
    );
    expect(failure.error?.message).toBe('필수 항목이 비어 있습니다.');
  });

  it('서버 문구만으로 다음 행동을 알 수 있는 코드는 서버 문구를 그대로 쓰고 requestId를 함께 둔다', () => {
    const cases = [
      [409, 'REVIEW_ALREADY_PENDING', '이미 심사 대기 중인 진열 요청이 있습니다.'],
      [409, 'PRODUCT_LISTED', '승인된 상품은 내용을 바꾸거나 다시 진열 요청할 수 없습니다.'],
      [403, 'FORBIDDEN_COMPANY', '다른 기업의 등록 건입니다.'],
    ] as const;
    for (const [status, code, message] of cases) {
      const failure = toSubmitFailure(apiError(status, code, message));
      expect(failure.error).toEqual({ message, requestId: 'req_49' });
      expect(failure.check).toBeUndefined();
    }
  });

  it('서버 문구가 있어도 다음 행동이 필요한 코드(CONFLICT·NO_REVISION)는 서버 문구 뒤에 안내를 덧붙인다', () => {
    expect(
      toSubmitFailure(apiError(409, 'CONFLICT', '요청을 처리할 수 없는 상태입니다.')).error,
    ).toEqual({
      message:
        '요청을 처리할 수 없는 상태입니다. 반려된 내용 그대로라면 ‘← 수정’에서 고쳐 저장한 뒤 다시 요청해 주세요.',
      requestId: 'req_49',
    });
    expect(
      toSubmitFailure(
        apiError(400, 'NO_REVISION', '저장된 수정본이 없습니다. 상품 정보를 먼저 저장해 주세요.'),
      ).error,
    ).toEqual({
      message:
        '저장된 수정본이 없습니다. 상품 정보를 먼저 저장해 주세요. ‘← 수정’에서 저장한 뒤 다시 요청해 주세요.',
      requestId: 'req_49',
    });
  });

  it('서버 문구가 비어 있으면 코드별 기본 문구를 쓴다', () => {
    expect(toSubmitFailure(apiError(409, 'REVIEW_ALREADY_PENDING', '')).error?.message).toBe(
      '이미 심사 대기 중인 진열 요청이 있어요.',
    );
    expect(toSubmitFailure(apiError(409, 'PRODUCT_LISTED', '')).error?.message).toBe(
      '승인된 상품은 내용을 바꾸거나 다시 진열 요청할 수 없어요.',
    );
    expect(toSubmitFailure(apiError(409, 'CONFLICT', '')).error?.message).toBe(
      '진열 요청을 보낼 수 없는 상태예요. 반려된 내용 그대로는 다시 요청할 수 없으니 ‘← 수정’에서 고쳐 저장한 뒤 요청해 주세요.',
    );
    expect(toSubmitFailure(apiError(400, 'NO_REVISION', '')).error?.message).toBe(
      '저장된 수정본이 없어요. ‘← 수정’에서 상품 정보를 먼저 저장해 주세요.',
    );
  });

  it('404 DRAFT_NOT_FOUND는 등록 건이 없다고 알리고 새로 저장해야 함을 표시한다', () => {
    const failure = toSubmitFailure(
      apiError(404, 'DRAFT_NOT_FOUND', '등록 건을 찾을 수 없습니다.'),
    );
    expect(failure.isDraftMissing).toBe(true);
    expect(failure.error).toEqual({
      message: '등록 건을 찾을 수 없습니다. ‘← 수정’에서 다시 저장해 주세요.',
      requestId: 'req_49',
    });
  });

  it('연결 실패·5xx·알 수 없는 오류는 다시 시도 문구를 쓴다(서버 내부 문구는 숨김)', () => {
    expect(toSubmitFailure(apiError(null, CLIENT_ERROR_CODES.network, '')).error).toEqual({
      message: RETRY_LATER_MESSAGE,
      requestId: 'req_49',
    });
    expect(toSubmitFailure(apiError(500, 'INTERNAL_ERROR', 'NullPointerException')).error).toEqual({
      message: RETRY_LATER_MESSAGE,
      requestId: 'req_49',
    });
    expect(toSubmitFailure(new Error('boom')).error).toEqual({ message: RETRY_LATER_MESSAGE });
  });
});

describe('ROC-47 진열 요청 결과를 모르는 실패 표시(Idempotency-Key 유지 판단)', () => {
  it.each<[string, unknown]>([
    ['연결 실패', apiError(null, CLIENT_ERROR_CODES.network, '')],
    ['5xx', apiError(500, 'INTERNAL_ERROR', '')],
    ['2xx인데 본문 모양이 틀림', apiError(201, CLIENT_ERROR_CODES.unexpectedResponse, '')],
  ])('%s는 결과를 모른다', (_name, error) => {
    expect(toSubmitFailure(error).isResultUnknown).toBe(true);
  });

  it.each<[string, unknown]>([
    ['409 CONFLICT', apiError(409, 'CONFLICT', '')],
    ['409 REVIEW_ALREADY_PENDING', apiError(409, 'REVIEW_ALREADY_PENDING', '')],
    [
      '400 CONTENT_CHECK_FAILED',
      apiError(400, 'CONTENT_CHECK_FAILED', '', {
        hits: [{ text: '백설', field: 'description', start: 0, end: 2 }],
      }),
    ],
  ])('%s는 업무 오류라 결과를 안다', (_name, error) => {
    expect(toSubmitFailure(error).isResultUnknown).toBe(false);
  });
});

describe('ROC-48 진열 요청 입력 오류를 입력칸 문구로 나누기', () => {
  it('REQUIRED_FIELD_MISSING·INVALID_INPUT의 details.fields를 칸별 문구와 대표 이미지 문구로 나눈다', () => {
    for (const code of ['REQUIRED_FIELD_MISSING', 'INVALID_INPUT']) {
      const failure = toSubmitFailure(
        apiError(400, code, '입력값을 확인해 주세요.', {
          fields: [
            { field: 'name', reason: '상품명을 입력해 주세요.' },
            { field: 'categoryId', reason: '소분류를 골라 주세요.' },
            { field: 'keywords[2]', reason: '키워드는 20자 이하여야 해요.' },
            { field: 'mainProductImageId', reason: '대표 이미지를 올려 주세요.' },
          ],
        }),
      );

      expect(failure.fieldErrors).toEqual({
        name: '상품명을 입력해 주세요.',
        subCategoryId: '소분류를 골라 주세요.',
        keywords: '키워드는 20자 이하여야 해요.',
      });
      expect(failure.imageError).toBe('대표 이미지를 올려 주세요.');
      // 칸에 보여도 화면 위 안내 문구는 그대로 있다(작성 화면이 칸에 보이면 위 안내는 숨긴다).
      expect(failure.error?.message).toContain('입력값을 확인해 주세요.');
    }
  });

  it('칸으로 나눌 수 없는 항목(Idempotency-Key 헤더 등)만 있으면 칸 문구는 비어 있다', () => {
    const failure = toSubmitFailure(
      apiError(400, 'INVALID_INPUT', '요청 형식이 올바르지 않습니다.', {
        fields: [{ field: 'Idempotency-Key', reason: '필수 헤더입니다.' }],
      }),
    );

    expect(failure.fieldErrors).toBeUndefined();
    expect(failure.error?.message).toBe('요청 형식이 올바르지 않습니다.');
  });

  it('다른 오류 코드는 details.fields가 있어도 칸 문구를 만들지 않는다', () => {
    const failure = toSubmitFailure(
      apiError(409, 'CONFLICT', '', { fields: [{ field: 'name', reason: '이유' }] }),
    );

    expect(failure.fieldErrors).toBeUndefined();
  });
});
