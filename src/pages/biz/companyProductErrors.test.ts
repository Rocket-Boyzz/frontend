import { describe, expect, it } from 'vitest';
import { ApiError } from '../../api/apiError';
import { toHideFailure } from './companyProductErrors';

function apiError(status: number | null, code: string, message = '', requestId?: string) {
  return new ApiError({ status, code, message, requestId });
}

describe('ROC-48 진열 중단(내리기) 오류 안내', () => {
  it('서버 문구와 requestId를 그대로 보인다', () => {
    const failure = toHideFailure(
      apiError(404, 'PRODUCT_NOT_FOUND', '상품을 찾을 수 없습니다.', 'req_1'),
    );

    expect(failure).toEqual({
      message: '상품을 찾을 수 없습니다. 목록을 새로 불러온 뒤 다시 확인해 주세요.',
      requestId: 'req_1',
    });
  });

  it('403 FORBIDDEN_COMPANY는 서버 문구만 보인다(사용자가 할 수 있는 일이 없다)', () => {
    expect(
      toHideFailure(apiError(403, 'FORBIDDEN_COMPANY', '다른 기업의 상품은 내릴 수 없습니다.')),
    ).toEqual({ message: '다른 기업의 상품은 내릴 수 없습니다.' });
  });

  it('서버 문구가 비어 있으면 코드별 기본 문구를 쓴다', () => {
    expect(toHideFailure(apiError(404, 'PRODUCT_NOT_FOUND')).message).toMatch(
      /상품을 찾을 수 없어요/,
    );
    expect(toHideFailure(apiError(403, 'FORBIDDEN_COMPANY')).message).toMatch(/다른 기업/);
  });

  it('연결 실패·5xx는 다시 시도 문구다', () => {
    expect(toHideFailure(apiError(null, 'NETWORK_ERROR')).message).toMatch(/다시 시도/);
    expect(toHideFailure(apiError(500, 'INTERNAL_ERROR', '내부 오류')).message).toMatch(
      /다시 시도/,
    );
  });

  it('알 수 없는 오류도 안내 문구가 있다', () => {
    expect(toHideFailure(new Error('x')).message).toMatch(/다시 시도/);
  });
});
