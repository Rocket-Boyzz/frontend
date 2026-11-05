import { fireEvent, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { readLoginProvider, saveLoginProvider } from '../../auth/loginMethod';
import { clearSession, sessionAuthSource, startConsumerSignup } from '../../auth/session';
import { readSignupToken, saveSignupToken } from '../../auth/signupToken';
import { LOCATION_TEST_ID, renderWithRouteSource } from '../../test/renderWithRoute';

const JOIN_HEADING = '연령대와 성별을 알려 주세요';

// 세션은 앱 시작 때 복원 중(loading)으로 시작하므로(ROC-30), 테스트마다 비로그인에서 시작한다.
beforeEach(() => {
  clearSession();
});

afterEach(() => {
  clearSession();
  sessionStorage.clear();
  localStorage.clear();
});

function expectPathname(pathname: string) {
  expect(screen.getByTestId(LOCATION_TEST_ID)).toHaveTextContent(new RegExp(`^${pathname}$`));
}

function expectHeading(name: string) {
  expect(screen.getByRole('heading', { level: 1, name })).toBeInTheDocument();
}

describe('신규 소비자 가입 진행 상태에서 벗어나기 (ROC-27)', () => {
  it('ROC-27: 가입 진행 중에는 /join에 들어갈 수 있다', () => {
    startConsumerSignup('signup-1');

    renderWithRouteSource('/join', sessionAuthSource);

    expectPathname('/join');
    expectHeading(JOIN_HEADING);
  });

  it('ROC-27: /join의 처음으로를 누르면 랜딩에 머물고 가입 진행 세션과 signupToken을 지운다', async () => {
    startConsumerSignup('signup-1');
    renderWithRouteSource('/join', sessionAuthSource);

    fireEvent.click(screen.getAllByRole('link', { name: /처음으로/ })[0]);

    await waitFor(() => expect(sessionAuthSource.getSnapshot()).toEqual({ status: 'anonymous' }));
    expectPathname('/');
    expect(readSignupToken()).toBeNull();
  });

  it('ROC-27: 가입 진행 중 /login에 오면 소비자 로그인을 보이고 가입 진행을 지운다', async () => {
    startConsumerSignup('signup-1');

    renderWithRouteSource('/login', sessionAuthSource);

    expectPathname('/login');
    expectHeading('가상 쇼핑 시작하기');
    await waitFor(() => expect(sessionAuthSource.getSnapshot()).toEqual({ status: 'anonymous' }));
    expect(readSignupToken()).toBeNull();
  });

  it('ROC-39: 가입을 그만두고(/login에 오면) 기억해 둔 로그인 방식도 지운다', async () => {
    saveLoginProvider('kakao');
    startConsumerSignup('signup-1');

    renderWithRouteSource('/login', sessionAuthSource);

    await waitFor(() => expect(readSignupToken()).toBeNull());
    expect(readLoginProvider()).toBeNull();
  });

  it('ROC-39: /join의 처음으로를 눌러 그만둘 때도 기억해 둔 로그인 방식을 지운다', async () => {
    saveLoginProvider('naver');
    startConsumerSignup('signup-1');
    renderWithRouteSource('/join', sessionAuthSource);

    fireEvent.click(screen.getAllByRole('link', { name: /처음으로/ })[0]);

    await waitFor(() => expect(sessionAuthSource.getSnapshot()).toEqual({ status: 'anonymous' }));
    expect(readLoginProvider()).toBeNull();
  });

  it.each([
    ['/biz/login', '기업 로그인'],
    ['/admin/login', '운영자 로그인'],
  ])('ROC-27: 가입 진행 중에도 %s 는 /join으로 끌려가지 않는다', (path, heading) => {
    startConsumerSignup('signup-1');

    renderWithRouteSource(path, sessionAuthSource);

    expectPathname(path);
    expectHeading(heading);
  });
});

describe('남은 signupToken 정리 (ROC-27)', () => {
  it('ROC-27: 새로고침 등으로 세션은 비로그인인데 signupToken이 남아 있으면 /login에 들어올 때 지운다', async () => {
    saveSignupToken('orphan-token');

    renderWithRouteSource('/login', sessionAuthSource);

    await waitFor(() => expect(readSignupToken()).toBeNull());
  });

  it('ROC-27: 랜딩(/)에 들어올 때도 지운다', async () => {
    saveSignupToken('orphan-token');

    renderWithRouteSource('/', sessionAuthSource);

    await waitFor(() => expect(readSignupToken()).toBeNull());
  });
});
