import { fireEvent, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { clearSession, sessionAuthSource } from '../../auth/session';
import { errorBody, mockApi, type MockApiCall, type MockApiReply } from '../../test/mockApi';
import { LOCATION_TEST_ID, renderWithRouteSource } from '../../test/renderWithRoute';
import { COMPANY_STEP_SUBMIT_LABEL } from './BizSignupPage';
import { SIGNUP_VALIDATION_MESSAGES } from './bizSignupForm';

const COMPANY = { id: 'c-1', name: '가온식품', maskedBizRegNo: '123-45-*****' };
const SIGNUP_PATH = '/biz/signup';
const COMPANY_HEADING = '회사 정보를 입력해 주세요';
const ACCOUNT_HEADING = '로그인 계정을 만들어 주세요';
const BIZ_REG_NO_TAKEN = '이미 가입된 사업자등록번호입니다.';
const BIZNO_CHECK_PATH = '/companies/bizno-check';
const BIZNO_CHECK_OK: MockApiReply = {
  status: 200,
  data: { available: true, maskedBizRegNo: '123-45-*****' },
};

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

/** 번호 확인(bizno-check)과 가입(POST /companies)에 각각 다른 응답을 준다. 확인은 기본으로 통과한다. */
function replyWith(signup: MockApiReply, bizNoCheck: MockApiReply = BIZNO_CHECK_OK) {
  server = mockApi((call: MockApiCall) => (call.url === BIZNO_CHECK_PATH ? bizNoCheck : signup));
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

/** 1단계를 서버 확인까지 통과해 2단계 화면이 보일 때까지 기다린다. */
async function passCompanyStep(name?: string, bizRegNo?: string) {
  submitCompany(name, bizRegNo);
  await screen.findByRole('heading', { level: 1, name: ACCOUNT_HEADING });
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

  it('ROC-245: 1단계 형식이 맞으면 POST /companies/bizno-check로 확인한 뒤 2단계로 가고 서버가 가린 번호를 보인다', async () => {
    replyWith(
      { status: 201 },
      { status: 200, data: { available: true, maskedBizRegNo: '123-45-*****' } },
    );
    renderWithRouteSource(SIGNUP_PATH, sessionAuthSource);

    await passCompanyStep(' 가온식품 ');

    expect(screen.getByText('가온식품 · 123-45-***** 번호 확인 완료')).toBeInTheDocument();
    expect(server?.calls).toHaveLength(1);
    expect(server?.calls[0]).toMatchObject({
      method: 'POST',
      url: BIZNO_CHECK_PATH,
      body: { name: '가온식품', bizRegNo: '1234567890' },
    });
  });

  it('ROC-245: 409 BIZ_REG_NO_TAKEN이면 1단계에 남아 번호 칸에 서버 문구를 보이고 입력값을 유지한다', async () => {
    replyWith(
      { status: 201 },
      { status: 409, data: errorBody('BIZ_REG_NO_TAKEN', BIZ_REG_NO_TAKEN) },
    );
    renderWithRouteSource(SIGNUP_PATH, sessionAuthSource);

    submitCompany();

    expect(await screen.findByText(BIZ_REG_NO_TAKEN)).toBeInTheDocument();
    expectHeading(COMPANY_HEADING);
    expect(field('회사명')).toHaveValue('가온식품');
    expect(field('사업자등록번호')).toHaveValue('123-45-67890');
    expect(field('사업자등록번호')).toHaveAccessibleDescription(
      expect.stringContaining(BIZ_REG_NO_TAKEN),
    );
    expect(server?.calls).toHaveLength(1);
  });

  it.each([
    ['COMPANY_NAME_REQUIRED', '회사명', '회사명을 입력해 주세요.'],
    ['INVALID_BIZ_REG_NO', '사업자등록번호', '올바르지 않은 사업자등록번호입니다.'],
  ])('ROC-245: 400 %s이면 1단계의 %s 칸에 서버 문구를 보인다', async (code, label, message) => {
    replyWith({ status: 201 }, { status: 400, data: errorBody(code, message) });
    renderWithRouteSource(SIGNUP_PATH, sessionAuthSource);

    submitCompany();

    expect(await screen.findByText(message)).toBeInTheDocument();
    expect(field(label)).toHaveAccessibleDescription(expect.stringContaining(message));
    expectHeading(COMPANY_HEADING);
  });

  it('ROC-245: 통신 오류처럼 칸에 대응하지 않는 오류는 1단계 폼 위 안내로 보이고 2단계로 가지 않는다', async () => {
    replyWith({ status: 201 }, 'network-error');
    renderWithRouteSource(SIGNUP_PATH, sessionAuthSource);

    submitCompany();

    expect(await screen.findByRole('alert')).toBeInTheDocument();
    expectHeading(COMPANY_HEADING);
    expect(field('회사명')).toHaveValue('가온식품');
  });

  it('ROC-245: 확인 요청 중에는 버튼이 막혀 다시 눌러도 서버를 한 번만 부른다', async () => {
    replyWith({ status: 201 }, { ...BIZNO_CHECK_OK, delayMs: 20 });
    renderWithRouteSource(SIGNUP_PATH, sessionAuthSource);

    submitCompany();

    const button = screen.getByRole('button', { name: COMPANY_STEP_SUBMIT_LABEL });
    await waitFor(() => expect(button).toHaveAttribute('aria-disabled', 'true'));
    fireEvent.submit(button.closest('form') as HTMLFormElement);
    fireEvent.click(button);

    await screen.findByRole('heading', { level: 1, name: ACCOUNT_HEADING });
    expect(server?.calls).toHaveLength(1);
  });

  it('ROC-245: 확인 요청 중 번호를 고쳐 Enter를 눌러도 가입 요청에는 서버가 확인한 번호가 실린다', async () => {
    replyWith(
      {
        status: 201,
        data: { accessToken: 'access-c', tokenType: 'Bearer', company: COMPANY },
      },
      { ...BIZNO_CHECK_OK, delayMs: 20 },
    );
    renderWithRouteSource(SIGNUP_PATH, sessionAuthSource);
    submitCompany('가온식품', '123-45-67890');
    await waitFor(() =>
      expect(screen.getByRole('button', { name: COMPANY_STEP_SUBMIT_LABEL })).toHaveAttribute(
        'aria-disabled',
        'true',
      ),
    );

    // 요청이 끝나기 전에 입력칸을 고치고 Enter(submit)를 누른다. 무시되어야 하고 확인한 값이 바뀌면 안 된다.
    typeInto('회사명', '다른회사');
    typeInto('사업자등록번호', '987-65-43210');
    fireEvent.submit(
      screen
        .getByRole('button', { name: COMPANY_STEP_SUBMIT_LABEL })
        .closest('form') as HTMLFormElement,
    );
    await screen.findByRole('heading', { level: 1, name: ACCOUNT_HEADING });
    submitAccount();

    await screen.findByRole('heading', { level: 1, name: '가입이 끝났어요' });
    expect(server?.calls.map((call) => call.url)).toEqual([BIZNO_CHECK_PATH, '/companies']);
    expect(server?.calls[0].body).toMatchObject({ name: '가온식품', bizRegNo: '1234567890' });
    expect(server?.calls[1].body).toMatchObject({ name: '가온식품', bizRegNo: '1234567890' });
  });

  it('ROC-245: 오류 뒤 번호를 고쳐 다시 확인하면 오류 안내가 사라지고 2단계로 간다', async () => {
    let attempts = 0;
    server = mockApi((call: MockApiCall) => {
      if (call.url !== BIZNO_CHECK_PATH) return { status: 201 };
      attempts += 1;
      return attempts === 1
        ? { status: 409, data: errorBody('BIZ_REG_NO_TAKEN', BIZ_REG_NO_TAKEN) }
        : BIZNO_CHECK_OK;
    });
    renderWithRouteSource(SIGNUP_PATH, sessionAuthSource);
    submitCompany();
    await screen.findByText(BIZ_REG_NO_TAKEN);

    fireEvent.click(screen.getByRole('button', { name: COMPANY_STEP_SUBMIT_LABEL }));

    await screen.findByRole('heading', { level: 1, name: ACCOUNT_HEADING });
    expect(screen.queryByText(BIZ_REG_NO_TAKEN)).not.toBeInTheDocument();
  });

  it('ROC-27: 2단계 형식 오류는 가입 요청을 보내지 않는다', async () => {
    replyWith({ status: 201 });
    renderWithRouteSource(SIGNUP_PATH, sessionAuthSource);
    await passCompanyStep();

    submitAccount('Gaon', 'short', 'other');

    expect(screen.getByText(SIGNUP_VALIDATION_MESSAGES.loginId)).toBeInTheDocument();
    expect(screen.getByText(SIGNUP_VALIDATION_MESSAGES.password)).toBeInTheDocument();
    expect(screen.getByText(SIGNUP_VALIDATION_MESSAGES.passwordConfirm)).toBeInTheDocument();
    // 가입(POST /companies)은 부르지 않고 1단계 번호 확인 한 번만 불렀다.
    expect(server?.calls.map((call) => call.url)).toEqual([BIZNO_CHECK_PATH]);
  });

  it('ROC-27: 가입하면 POST /companies 후 로그인 상태로 완료 화면을 보이고, 관리자 페이지로 갈 수 있다', async () => {
    replyWith({
      status: 201,
      data: { accessToken: 'access-c', tokenType: 'Bearer', company: COMPANY },
    });
    renderWithRouteSource(SIGNUP_PATH, sessionAuthSource);
    await passCompanyStep();

    submitAccount();

    await screen.findByRole('heading', { level: 1, name: '가입이 끝났어요' });
    expect(server?.calls[1]).toMatchObject({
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
    await passCompanyStep();

    submitAccount();

    expect(await screen.findByText('이미 쓰고 있는 아이디예요.')).toBeInTheDocument();
    expectHeading(ACCOUNT_HEADING);
    expect(sessionAuthSource.getSnapshot()).toEqual({ status: 'anonymous' });
  });

  it('ROC-27: 409 BIZ_REG_NO_TAKEN이면 1단계로 돌아가 번호 칸에 서버 문구를 보이고 입력값을 유지한다', async () => {
    replyWith({ status: 409, data: errorBody('BIZ_REG_NO_TAKEN', BIZ_REG_NO_TAKEN) });
    renderWithRouteSource(SIGNUP_PATH, sessionAuthSource);
    await passCompanyStep();

    submitAccount();

    expect(await screen.findByText(BIZ_REG_NO_TAKEN)).toBeInTheDocument();
    expectHeading(COMPANY_HEADING);
    expect(field('회사명')).toHaveValue('가온식품');
    expect(field('사업자등록번호')).toHaveValue('123-45-67890');
  });

  it('ROC-27: 2단계 이전 버튼은 입력값을 유지한 채 1단계로 돌아간다', async () => {
    replyWith({ status: 201 });
    renderWithRouteSource(SIGNUP_PATH, sessionAuthSource);
    await passCompanyStep();

    fireEvent.click(screen.getByRole('button', { name: '이전' }));

    expectHeading(COMPANY_HEADING);
    expect(field('회사명')).toHaveValue('가온식품');
  });
});
