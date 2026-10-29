import { fireEvent, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { clearSession, sessionAuthSource } from '../../auth/session';
import { errorBody, mockApi, type MockApiReply } from '../../test/mockApi';
import { LOCATION_TEST_ID, renderWithRouteSource } from '../../test/renderWithRoute';
import { COMPANY_STEP_SUBMIT_LABEL } from './BizSignupPage';
import { SIGNUP_VALIDATION_MESSAGES } from './bizSignupForm';

const COMPANY = { id: 'c-1', name: '가온식품', maskedBizRegNo: '123-45-*****' };
const SIGNUP_PATH = '/biz/signup';
const COMPANY_HEADING = '회사 정보를 입력해 주세요';
const ACCOUNT_HEADING = '로그인 계정을 만들어 주세요';
const BIZ_REG_NO_TAKEN =
  '이미 가입된 사업자등록번호예요. 기업 로그인을 이용하거나 운영자에게 문의해 주세요.';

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

function replyWith(reply: MockApiReply) {
  server = mockApi(() => reply);
}

/** 필수 칸은 이름 뒤에 '*' 표시가 붙는다. */
function field(label: string) {
  return screen.getByLabelText(new RegExp(`^${label}\\*?$`));
}

function typeInto(label: string, value: string) {
  fireEvent.change(field(label), { target: { value } });
}

function submitCompany(name = '가온식품', bizRegNo = '123-45-67890') {
  typeInto('회사명', name);
  typeInto('사업자등록번호', bizRegNo);
  fireEvent.click(screen.getByRole('button', { name: COMPANY_STEP_SUBMIT_LABEL }));
}

function submitAccount(loginId = 'gaon_food', password = 'password1', passwordConfirm = password) {
  typeInto('로그인 아이디', loginId);
  typeInto('비밀번호', password);
  typeInto('비밀번호 확인', passwordConfirm);
  fireEvent.click(screen.getByRole('button', { name: '가입 완료' }));
}

function expectHeading(name: string) {
  expect(screen.getByRole('heading', { level: 1, name })).toBeInTheDocument();
}

function expectPathname(pathname: string) {
  expect(screen.getByTestId(LOCATION_TEST_ID)).toHaveTextContent(new RegExp(`^${pathname}$`));
}

describe('기업 회원가입(SCR-015) 연동 (ROC-27)', () => {
  it('ROC-27: 1단계 형식 오류는 서버를 부르지 않고 칸 아래에 보인다', () => {
    replyWith({ status: 201 });
    renderWithRouteSource(SIGNUP_PATH, sessionAuthSource);

    submitCompany(' ', '123-45');

    expect(screen.getByText(SIGNUP_VALIDATION_MESSAGES.name)).toBeInTheDocument();
    expect(screen.getByText(SIGNUP_VALIDATION_MESSAGES.bizRegNo)).toBeInTheDocument();
    expectHeading(COMPANY_HEADING);
    expect(server?.calls).toHaveLength(0);
  });

  it('ROC-27: 1단계 형식이 맞으면 서버 호출 없이 2단계로 가고 가린 번호를 보인다', () => {
    replyWith({ status: 201 });
    renderWithRouteSource(SIGNUP_PATH, sessionAuthSource);

    submitCompany();

    expectHeading(ACCOUNT_HEADING);
    expect(screen.getByText('가온식품 · 123-45-***** 번호 확인 완료')).toBeInTheDocument();
    expect(server?.calls).toHaveLength(0);
  });

  it('ROC-27: 2단계 형식 오류는 서버를 부르지 않는다', () => {
    replyWith({ status: 201 });
    renderWithRouteSource(SIGNUP_PATH, sessionAuthSource);
    submitCompany();

    submitAccount('Gaon', 'short', 'other');

    expect(screen.getByText(SIGNUP_VALIDATION_MESSAGES.loginId)).toBeInTheDocument();
    expect(screen.getByText(SIGNUP_VALIDATION_MESSAGES.password)).toBeInTheDocument();
    expect(screen.getByText(SIGNUP_VALIDATION_MESSAGES.passwordConfirm)).toBeInTheDocument();
    expect(server?.calls).toHaveLength(0);
  });

  it('ROC-27: 가입하면 POST /companies 후 로그인 상태로 완료 화면을 보이고, 관리자 페이지로 갈 수 있다', async () => {
    replyWith({
      status: 201,
      data: { accessToken: 'access-c', tokenType: 'Bearer', company: COMPANY },
    });
    renderWithRouteSource(SIGNUP_PATH, sessionAuthSource);
    submitCompany();

    submitAccount();

    await screen.findByRole('heading', { level: 1, name: '가입이 끝났어요' });
    expect(server?.calls[0]).toMatchObject({
      method: 'POST',
      url: '/companies',
      body: {
        name: '가온식품',
        bizRegNo: '1234567890',
        loginId: 'gaon_food',
        password: 'password1',
        passwordConfirm: 'password1',
      },
    });
    expect(sessionAuthSource.getSnapshot()).toEqual({ status: 'authenticated', role: 'company' });
    expectPathname(SIGNUP_PATH);

    fireEvent.click(screen.getByRole('link', { name: '관리자 페이지' }));

    await waitFor(() => expectPathname('/biz/admin'));
  });

  it('ROC-27: 409 LOGIN_ID_TAKEN이면 2단계에 남아 아이디 칸에 서버 문구를 보인다', async () => {
    replyWith({ status: 409, data: errorBody('LOGIN_ID_TAKEN', '이미 쓰고 있는 아이디예요.') });
    renderWithRouteSource(SIGNUP_PATH, sessionAuthSource);
    submitCompany();

    submitAccount();

    expect(await screen.findByText('이미 쓰고 있는 아이디예요.')).toBeInTheDocument();
    expectHeading(ACCOUNT_HEADING);
    expect(sessionAuthSource.getSnapshot()).toEqual({ status: 'anonymous' });
  });

  it('ROC-27: 409 BIZ_REG_NO_TAKEN이면 1단계로 돌아가 번호 칸에 서버 문구를 보이고 입력값을 유지한다', async () => {
    replyWith({ status: 409, data: errorBody('BIZ_REG_NO_TAKEN', BIZ_REG_NO_TAKEN) });
    renderWithRouteSource(SIGNUP_PATH, sessionAuthSource);
    submitCompany();

    submitAccount();

    expect(await screen.findByText(BIZ_REG_NO_TAKEN)).toBeInTheDocument();
    expectHeading(COMPANY_HEADING);
    expect(field('회사명')).toHaveValue('가온식품');
    expect(field('사업자등록번호')).toHaveValue('123-45-67890');
  });

  it('ROC-27: 2단계 이전 버튼은 입력값을 유지한 채 1단계로 돌아간다', () => {
    replyWith({ status: 201 });
    renderWithRouteSource(SIGNUP_PATH, sessionAuthSource);
    submitCompany();

    fireEvent.click(screen.getByRole('button', { name: '이전' }));

    expectHeading(COMPANY_HEADING);
    expect(field('회사명')).toHaveValue('가온식품');
  });
});
