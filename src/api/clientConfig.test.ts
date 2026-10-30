import type { AxiosAdapter, InternalAxiosRequestConfig } from 'axios';
import { describe, expect, it } from 'vitest';
import { API_BASE_PATH, createApiClient } from './client';

/** 요청을 보내지 않고, axios가 만든 최종 요청 주소(baseURL + url)를 돌려주는 어댑터. */
const echoAdapter: AxiosAdapter = async (config: InternalAxiosRequestConfig) => ({
  status: 200,
  statusText: '',
  headers: {},
  config,
  data: `${config.baseURL ?? ''}${config.url ?? ''}`,
});

describe('API 주소 (ROC-27)', () => {
  it.each([undefined, '', '   '])(
    'ROC-27: VITE_API_BASE_URL이 비어 있으면(%j) 같은 출처의 /api/v1로 보낸다(개발 서버 프록시)',
    async (apiOrigin) => {
      const client = createApiClient(apiOrigin);

      const response = await client.get<string>('/companies/me', { adapter: echoAdapter });

      expect(client.defaults.baseURL).toBe(API_BASE_PATH);
      expect(response.data).toBe('/api/v1/companies/me');
    },
  );

  it('ROC-27: 절대 주소가 있으면 {주소}/api/v1로 보낸다', () => {
    expect(createApiClient('http://api.example').defaults.baseURL).toBe(
      'http://api.example/api/v1',
    );
  });

  it('ROC-27: 주소 끝의 / 는 한 번만 이어 붙인다', () => {
    expect(createApiClient('http://api.example/').defaults.baseURL).toBe(
      'http://api.example/api/v1',
    );
  });
});
