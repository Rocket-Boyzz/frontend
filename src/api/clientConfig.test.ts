import { describe, expect, it, vi } from 'vitest';
import {
  ApiError,
  CLIENT_ERROR_CODES,
  CONFIG_MISSING_MESSAGE,
  getApiErrorMessage,
} from './apiError';
import { createApiClient } from './client';

describe('서버 주소 설정이 없을 때 (ROC-27)', () => {
  it('ROC-27: 클라이언트는 만들어지고(앱이 멈추지 않음), 요청할 때 CONFIG_ERROR로 실패한다', async () => {
    const client = createApiClient(undefined);
    const adapter = vi.fn();

    const request = client.get('/companies/me', { adapter });

    await expect(request).rejects.toBeInstanceOf(ApiError);
    await expect(request).rejects.toMatchObject({ code: CLIENT_ERROR_CODES.config, status: null });
    expect(adapter).not.toHaveBeenCalled();
  });

  it('ROC-27: 화면에는 서버 주소 설정이 없다는 문구를 보인다', () => {
    const error = new ApiError({ status: null, code: CLIENT_ERROR_CODES.config, message: '' });

    expect(getApiErrorMessage(error)).toBe(CONFIG_MISSING_MESSAGE);
  });

  it('ROC-27: 주소 끝의 / 는 한 번만 이어 붙인다', () => {
    expect(createApiClient('http://api.example/').defaults.baseURL).toBe(
      'http://api.example/api/v1',
    );
  });
});
