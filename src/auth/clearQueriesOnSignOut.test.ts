import { QueryClient } from '@tanstack/react-query';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { mockApi } from '../test/mockApi';
import { clearQueriesOnSignOut } from './clearQueriesOnSignOut';
import { logOut } from './logout';
import { clearSession, sessionAuthSource, signIn } from './session';

const COMPANY = { id: 'c-1', name: '가온식품', maskedBizRegNo: '123-45-*****' };

let server: ReturnType<typeof mockApi> | undefined;
let queryClient: QueryClient;
let unsubscribe: (() => void) | undefined;

beforeEach(() => {
  clearSession();
  queryClient = new QueryClient();
  queryClient.setQueryData(['products', 'list'], { pages: [], pageParams: [] });
});

afterEach(() => {
  unsubscribe?.();
  unsubscribe = undefined;
  server?.restore();
  server = undefined;
  clearSession();
});

describe('로그아웃·만료 시 Query 캐시 정리 (ROC-32, ROC-30 후속)', () => {
  it('ROC-32: 로그아웃하면 TanStack Query 캐시를 모두 비운다', async () => {
    server = mockApi(() => ({ status: 204 }));
    signIn({ role: 'company', accessToken: 'a', company: COMPANY });
    unsubscribe = clearQueriesOnSignOut(sessionAuthSource, queryClient);

    await logOut();

    expect(queryClient.getQueryCache().getAll()).toHaveLength(0);
  });

  it('ROC-32: 세션이 만료로 비워져도(expired) 캐시를 비운다', () => {
    signIn({ role: 'company', accessToken: 'a', company: COMPANY });
    unsubscribe = clearQueriesOnSignOut(sessionAuthSource, queryClient);

    clearSession({ role: 'company', reason: 'expired' });

    expect(queryClient.getQueryCache().getAll()).toHaveLength(0);
  });

  it('ROC-32: 로그인하거나 비로그인 상태가 이어질 때는 캐시를 건드리지 않는다', () => {
    unsubscribe = clearQueriesOnSignOut(sessionAuthSource, queryClient);

    signIn({ role: 'company', accessToken: 'a', company: COMPANY });
    expect(queryClient.getQueryCache().getAll()).toHaveLength(1);

    clearSession();
    expect(queryClient.getQueryCache().getAll()).toHaveLength(0);

    // 이미 비로그인인 상태에서 이유만 지우는 변경(dismissSignOut 등)은 로그아웃이 아니다.
    queryClient.setQueryData(['anything'], 1);
    clearSession();
    expect(queryClient.getQueryCache().getAll()).toHaveLength(1);
  });

  it('ROC-32: 구독을 해제하면 더 이상 비우지 않는다', () => {
    signIn({ role: 'company', accessToken: 'a', company: COMPANY });
    const stop = clearQueriesOnSignOut(sessionAuthSource, queryClient);
    stop();

    clearSession({ role: 'company', reason: 'logout' });

    expect(queryClient.getQueryCache().getAll()).toHaveLength(1);
  });
});
