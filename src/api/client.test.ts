import { afterEach, describe, expect, it } from 'vitest';
import { clearSession, signIn } from '../auth/session';
import { mockApi } from '../test/mockApi';
import { apiClient } from './client';

const COMPANY = { id: 'c-1', name: '가온식품', maskedBizRegNo: '123-45-*****' };

let server: ReturnType<typeof mockApi> | undefined;

afterEach(() => {
  server?.restore();
  server = undefined;
  clearSession();
});

describe('apiClient 인증 헤더 (ROC-27)', () => {
  it('ROC-27: 로그인 전에는 Authorization을 붙이지 않는다', async () => {
    server = mockApi(() => ({ status: 200 }));

    await apiClient.get('/consumers/me');

    expect(server.calls[0].headers.has('Authorization')).toBe(false);
  });

  it('ROC-27: 로그인하면 세션의 accessToken을 Bearer로 붙인다', async () => {
    server = mockApi(() => ({ status: 200 }));
    signIn({ role: 'company', accessToken: 'access-1', company: COMPANY });

    await apiClient.get('/companies/me');

    expect(server.calls[0].headers.get('Authorization')).toBe('Bearer access-1');
  });

  it('ROC-27: 요청에 Authorization을 직접 넣었으면(signupToken 등) 덮어쓰지 않는다', async () => {
    server = mockApi(() => ({ status: 200 }));
    signIn({ role: 'company', accessToken: 'access-1', company: COMPANY });

    await apiClient.put(
      '/consumers/me/profile',
      {},
      { headers: { Authorization: 'Bearer signup-1' } },
    );

    expect(server.calls[0].headers.get('Authorization')).toBe('Bearer signup-1');
  });
});
