import { fireEvent, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { RETRY_LATER_MESSAGE } from '../../api/apiError';
import { clearSession, sessionAuthSource } from '../../auth/session';
import { errorBody, mockApi, type MockApiReply } from '../../test/mockApi';
import { LOCATION_TEST_ID, renderWithRouteSource } from '../../test/renderWithRoute';
import { EMPTY_CREDENTIALS_MESSAGE } from './useCredentialLogin';

const COMPANY = { id: 'c-1', name: '가온식품', maskedBizRegNo: '123-45-*****' };
const OPERATOR = { id: 'o-1', loginId: 'admin' };
const INVALID = '아이디 또는 비밀번호가 맞지 않아요. 다시 입력해 주세요.';
const SUSPENDED = '이용이 정지된 계정이에요. 운영자에게 문의해 주세요.';

let server: ReturnType<typeof mockApi> | undefined;

// 세션은 앱 시작 때 복원 중(loading)으로 시작하므로(ROC-30), 테스트마다 비로그인에서 시작한다.
beforeEach(() => {
  clearSession();
});

afterEach(() => {
  server?.restore();
  server = undefined;
  clearSession();
});

function expectPathname(pathname: string) {
  expect(screen.getByTestId(LOCATION_TEST_ID)).toHaveTextContent(new RegExp(`^${pathname}$`));
}

interface LoginCase {
  title: string;
  loginPath: string;
  idLabel: string;
  apiPath: string;
  successData: unknown;
  role: 'company' | 'operator';
  homePath: string;
  /** 비로그인으로 들어가면 이 로그인으로 보내지는 보호 화면. 로그인 후 돌아와야 한다. */
  protectedPath: string;
}

const CASES: LoginCase[] = [
  {
    title: '기업 로그인(SCR-014)',
    loginPath: '/biz/login',
    idLabel: '아이디',
    apiPath: '/companies/login',
    successData: { accessToken: 'access-c', tokenType: 'Bearer', company: COMPANY },
    role: 'company',
    homePath: '/biz/admin',
    protectedPath: '/biz/create',
  },
  {
    title: '운영자 로그인(SCR-024)',
    loginPath: '/admin/login',
    idLabel: '운영자 ID',
    apiPath: '/operators/login',
    successData: { accessToken: 'access-o', tokenType: 'Bearer', operator: OPERATOR },
    role: 'operator',
    homePath: '/admin',
    protectedPath: '/admin/requests/r-1',
  },
];

describe.each(CASES)('$title 연동 (ROC-27)', (loginCase) => {
  function submit(loginId = 'gaon_food', password = 'password1') {
    fireEvent.change(screen.getByLabelText(loginCase.idLabel), { target: { value: loginId } });
    fireEvent.change(screen.getByLabelText('비밀번호'), { target: { value: password } });
    fireEvent.click(screen.getByRole('button', { name: '로그인' }));
  }

  function replyWith(reply: MockApiReply) {
    server = mockApi(() => reply);
  }

  it('ROC-27: 로그인 API를 부르고, 성공하면 로그인 상태가 되어 역할 홈으로 간다', async () => {
    replyWith({ status: 200, data: loginCase.successData });
    renderWithRouteSource(loginCase.loginPath, sessionAuthSource);

    submit();

    await waitFor(() => expectPathname(loginCase.homePath));
    // 역할 홈이 여는 조회(운영자 진열 요청 목록 등, ROC-51)는 빼고 로그인 요청만 센다.
    const loginCalls = server?.calls.filter((call) => call.url === loginCase.apiPath);
    expect(loginCalls).toHaveLength(1);
    expect(loginCalls?.[0]).toMatchObject({
      method: 'POST',
      url: loginCase.apiPath,
      body: { loginId: 'gaon_food', password: 'password1' },
    });
    expect(sessionAuthSource.getSnapshot()).toEqual({
      status: 'authenticated',
      role: loginCase.role,
    });
  });

  it('ROC-27: 보호 화면에서 로그인으로 왔으면 로그인 후 그 화면(from)으로 돌아간다', async () => {
    replyWith({ status: 200, data: loginCase.successData });
    renderWithRouteSource(loginCase.protectedPath, sessionAuthSource);
    expectPathname(loginCase.loginPath);

    submit();

    await waitFor(() => expectPathname(loginCase.protectedPath));
  });

  it('ROC-27: 401 INVALID_CREDENTIALS면 서버 문구를 보이고 로그인 화면에 남는다', async () => {
    replyWith({ status: 401, data: errorBody('INVALID_CREDENTIALS', INVALID) });
    renderWithRouteSource(loginCase.loginPath, sessionAuthSource);

    submit();

    expect(await screen.findByText(INVALID)).toBeInTheDocument();
    expectPathname(loginCase.loginPath);
    expect(sessionAuthSource.getSnapshot()).toEqual({ status: 'anonymous' });
  });

  it('ROC-27: 403 ACCOUNT_SUSPENDED면 서버 문구를 보인다', async () => {
    replyWith({ status: 403, data: errorBody('ACCOUNT_SUSPENDED', SUSPENDED) });
    renderWithRouteSource(loginCase.loginPath, sessionAuthSource);

    submit();

    expect(await screen.findByText(SUSPENDED)).toBeInTheDocument();
  });

  it('ROC-27: 연결 실패면 잠시 후 다시 시도 문구를 보인다', async () => {
    replyWith('network-error');
    renderWithRouteSource(loginCase.loginPath, sessionAuthSource);

    submit();

    expect(await screen.findByText(RETRY_LATER_MESSAGE)).toBeInTheDocument();
  });

  it('ROC-27: 아이디나 비밀번호가 비어 있으면 API를 부르지 않고 입력 안내를 보인다', async () => {
    replyWith({ status: 200, data: loginCase.successData });
    renderWithRouteSource(loginCase.loginPath, sessionAuthSource);

    submit('gaon_food', '');

    expect(await screen.findByText(EMPTY_CREDENTIALS_MESSAGE)).toBeInTheDocument();
    expect(server?.calls).toHaveLength(0);
  });
});
