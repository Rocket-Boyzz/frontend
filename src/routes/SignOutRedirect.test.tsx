import { screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import type { AuthState, SignOutInfo } from '../auth/types';
import { LANDING_LOGGED_OUT_MESSAGE } from '../pages/landing/LandingPage';
import { FROM_TEST_ID, LOCATION_TEST_ID, renderWithRoute } from '../test/renderWithRoute';

function signedOut(signOut: SignOutInfo): AuthState {
  return { status: 'anonymous', signOut };
}

describe('로그아웃·만료 뒤 가드 이동 (ROC-30)', () => {
  it.each([
    ['consumer', '/my'],
    ['company', '/biz/admin'],
  ] as const)(
    'ROC-30: %s가 로그아웃하면 보던 화면에서 랜딩(/)으로 가고 로그아웃 표시를 넘긴다',
    async (role, path) => {
      renderWithRoute(path, signedOut({ role, reason: 'logout' }));

      expect(await screen.findByTestId(LOCATION_TEST_ID)).toHaveTextContent(/^\/$/);
      // 랜딩이 상태를 읽고 바로 지우므로, 화면에 Toast가 떴는지로 확인한다.
      expect(screen.getByText(LANDING_LOGGED_OUT_MESSAGE)).toBeInTheDocument();
    },
  );

  it('ROC-30: 운영자가 로그아웃하면 운영자 로그인으로 가고 로그아웃 표시를 넘긴다', async () => {
    renderWithRoute('/admin', signedOut({ role: 'operator', reason: 'logout' }));

    expect(await screen.findByTestId(LOCATION_TEST_ID)).toHaveTextContent(/^\/admin\/login$/);
    // 운영자 로그인 화면이 상태를 읽고 바로 지우므로, 화면에 Toast가 떴는지로 확인한다.
    expect(screen.getByText('로그아웃했어요')).toBeInTheDocument();
  });

  it('ROC-30: 운영자가 장보기를 보다가 로그아웃해도 운영자 로그인으로 간다', async () => {
    renderWithRoute('/shop', signedOut({ role: 'operator', reason: 'logout' }));

    expect(await screen.findByTestId(LOCATION_TEST_ID)).toHaveTextContent(/^\/admin\/login$/);
  });

  it('ROC-30: 기업이 접근 불가 화면(/join)에서 로그아웃해도 랜딩으로 간다', async () => {
    renderWithRoute('/join', signedOut({ role: 'company', reason: 'logout' }));

    expect(await screen.findByTestId(LOCATION_TEST_ID)).toHaveTextContent(/^\/$/);
  });

  it('ROC-30: 만료되면 그 화면 주인의 로그인으로 보내고(from 유지) 서버 문구를 보여 준다', async () => {
    renderWithRoute(
      '/biz/admin',
      signedOut({ role: 'company', reason: 'expired', message: '이용이 정지된 기업 계정이에요.' }),
    );

    expect(await screen.findByTestId(LOCATION_TEST_ID)).toHaveTextContent(/^\/biz\/login$/);
    expect(screen.getByTestId(FROM_TEST_ID)).toHaveTextContent(/^\/biz\/admin$/);
    expect(screen.getByText('이용이 정지된 기업 계정이에요.')).toBeInTheDocument();
  });

  it('ROC-30: 탈퇴한 소비자는 소비자 로그인에서 서버 문구를 본다', async () => {
    renderWithRoute(
      '/home',
      signedOut({ role: 'consumer', reason: 'expired', message: '탈퇴한 계정이에요.' }),
    );

    expect(await screen.findByTestId(LOCATION_TEST_ID)).toHaveTextContent(/^\/login$/);
    expect(screen.getByText('탈퇴한 계정이에요.')).toBeInTheDocument();
  });

  it('ROC-30: 만료 문구는 같은 역할의 로그인에만 넘긴다', async () => {
    renderWithRoute(
      '/biz/admin',
      signedOut({ role: 'consumer', reason: 'expired', message: '탈퇴한 계정이에요.' }),
    );

    expect(await screen.findByTestId(LOCATION_TEST_ID)).toHaveTextContent(/^\/biz\/login$/);
    expect(screen.queryByText('탈퇴한 계정이에요.')).not.toBeInTheDocument();
  });

  it('ROC-30: 문구 없는 만료(401)는 ROC-27처럼 로그인으로만 보낸다', async () => {
    renderWithRoute('/admin', signedOut({ role: 'operator', reason: 'expired' }));

    expect(await screen.findByTestId(LOCATION_TEST_ID)).toHaveTextContent(/^\/admin\/login$/);
    expect(screen.getByTestId(FROM_TEST_ID)).toHaveTextContent(/^\/admin$/);
    expect(screen.queryByText('로그아웃했어요')).not.toBeInTheDocument();
  });
});
