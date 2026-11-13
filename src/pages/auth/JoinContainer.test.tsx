import { QueryClientProvider } from '@tanstack/react-query';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, useNavigate } from 'react-router';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import App from '../../App';
import { AuthProvider } from '../../auth/AuthProvider';
import { RETRY_LATER_MESSAGE } from '../../api/apiError';
import {
  clearSession,
  getSession,
  sessionAuthSource,
  startConsumerSignup,
} from '../../auth/session';
import { readSignupToken, saveSignupToken } from '../../auth/signupToken';
import { errorBody, mockApi, type MockApiReply } from '../../test/mockApi';
import { LocationProbe } from '../../test/LocationProbe';
import {
  createTestQueryClient,
  LOCATION_TEST_ID,
  renderWithRouteSource,
} from '../../test/renderWithRoute';
import { JOIN_MESSAGES } from './joinMessages';

const JOIN_PATH = '/join';
const SUBMIT = '가입 완료';
const PROFILE_HEADING = '연령대와 성별을 알려 주세요';
const SIGNED_UP = {
  id: 'u-1',
  nickname: '장보는곰',
  ageGroup: '20대',
  gender: '여',
  profileComplete: true,
  accessToken: 'access-1',
  tokenType: 'Bearer',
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
  sessionStorage.clear();
});

function replyWith(reply: MockApiReply) {
  server = mockApi(() => reply);
}

function renderJoin(signupToken: string | null = 'signup-1') {
  if (signupToken) startConsumerSignup(signupToken);
  renderWithRouteSource(JOIN_PATH, sessionAuthSource);
}

function fillProfile(nickname = '장보는곰') {
  fireEvent.change(screen.getByRole('textbox', { name: '닉네임' }), {
    target: { value: nickname },
  });
  fireEvent.click(screen.getByRole('radio', { name: '20대' }));
  fireEvent.click(screen.getByRole('radio', { name: '여성' }));
}

function submit() {
  fireEvent.click(screen.getByRole('button', { name: SUBMIT }));
}

function expectPathname(pathname: string) {
  expect(screen.getByTestId(LOCATION_TEST_ID)).toHaveTextContent(new RegExp(`^${pathname}$`));
}

function profileCalls() {
  return server?.calls.filter((call) => call.url === '/consumers/me/profile') ?? [];
}

describe('추가 정보 입력 가입 연동 (ROC-29)', () => {
  it('ROC-29: 닉네임이 공백뿐이면 가입 완료를 보낼 수 없다(FR-001)', () => {
    replyWith({ status: 200, data: SIGNED_UP });
    renderJoin();

    fillProfile('   ');

    expect(screen.getByRole('button', { name: SUBMIT })).toHaveAttribute('aria-disabled', 'true');
    expect(screen.getByText('닉네임을 입력해 주세요.')).toBeInTheDocument();
    expect(profileCalls()).toHaveLength(0);
  });

  it('ROC-29: 가입 완료는 signupToken을 Bearer로 붙여 PUT /consumers/me/profile 을 보내고, 성공하면 /join에서 환영 화면을 보인다', async () => {
    replyWith({ status: 200, data: { ...SIGNED_UP, nickname: '장보는곰' } });
    renderJoin();

    fillProfile('  장보는곰  ');
    submit();

    expect(
      await screen.findByRole('heading', { level: 1, name: /가입이 끝났어요, 장보는곰 님/ }),
    ).toBeInTheDocument();
    const [call] = profileCalls();
    expect(call).toMatchObject({
      method: 'PUT',
      body: { nickname: '장보는곰', ageGroup: '20대', gender: '여' },
    });
    expect(call.headers.get('Authorization')).toBe('Bearer signup-1');
    // 가드가 환영 화면을 보기 전에 /home으로 보내지 않는다.
    expectPathname(JOIN_PATH);
    expect(screen.getByText('홈에서 20대가 좋아할 신상품부터 보여 드려요.')).toBeInTheDocument();
  });

  it('ROC-29: 장보기 시작하기를 누르면 소비자 로그인 상태(profileComplete)로 /home에 간다', async () => {
    replyWith({ status: 200, data: SIGNED_UP });
    renderJoin();
    fillProfile();
    submit();
    await screen.findByRole('link', { name: '장보기 시작하기' });

    fireEvent.click(screen.getByRole('link', { name: '장보기 시작하기' }));

    await waitFor(() => expectPathname('/home'));
    expect(sessionAuthSource.getSnapshot()).toEqual({
      status: 'authenticated',
      role: 'consumer',
      profileComplete: true,
    });
    expect(getSession()).toMatchObject({
      role: 'consumer',
      accessToken: 'access-1',
      consumer: { id: 'u-1', nickname: '장보는곰' },
    });
    expect(readSignupToken()).toBeNull();
  });

  it('ROC-29: 요청 중에는 버튼을 막고, 같은 렌더 안에서 두 번 제출해도 한 번만 보낸다', async () => {
    replyWith({ status: 200, data: SIGNED_UP, delayMs: 50 });
    renderJoin();
    fillProfile();

    const button = screen.getByRole('button', { name: SUBMIT });
    const form = button.closest('form');
    if (!form) throw new Error('form 없음');
    act(() => {
      fireEvent.submit(form);
      fireEvent.submit(form);
    });

    await waitFor(() =>
      expect(screen.getByRole('button', { name: SUBMIT })).toHaveAttribute('aria-disabled', 'true'),
    );
    await screen.findByRole('link', { name: '장보기 시작하기' });
    expect(profileCalls()).toHaveLength(1);
  });

  describe('닉네임 칸 오류', () => {
    it('ROC-29: NICKNAME_TAKEN은 닉네임 칸 아래에 서버 문구를 보이고, 닉네임을 고치면 지운다', async () => {
      replyWith({
        status: 409,
        data: errorBody('NICKNAME_TAKEN', '이미 사용 중인 닉네임입니다.'),
      });
      renderJoin();
      fillProfile();
      submit();

      const input = screen.getByRole('textbox', { name: '닉네임' });
      await waitFor(() =>
        expect(input).toHaveAccessibleDescription('이미 사용 중인 닉네임입니다.'),
      );
      expect(input).toHaveAttribute('aria-invalid', 'true');
      expect(screen.queryByRole('alert')).not.toBeInTheDocument();
      expect(screen.getByRole('button', { name: SUBMIT })).not.toHaveAttribute(
        'aria-disabled',
        'true',
      );

      fireEvent.change(input, { target: { value: '장보는곰2' } });
      expect(input).not.toHaveAttribute('aria-invalid');
    });

    it('ROC-29: INVALID_INPUT의 nickname 필드 이유를 닉네임 칸 아래에 보인다', async () => {
      replyWith({
        status: 400,
        data: errorBody('INVALID_INPUT', '입력값을 확인해 주세요.', {
          fields: [{ field: 'nickname', reason: '닉네임을 입력해 주세요.' }],
        }),
      });
      renderJoin();
      fillProfile();
      submit();

      const input = screen.getByRole('textbox', { name: '닉네임' });
      await waitFor(() => expect(input).toHaveAttribute('aria-invalid', 'true'));
      expect(input).toHaveAccessibleDescription('닉네임을 입력해 주세요.');
    });
  });

  describe('화면 오류(Notice)', () => {
    it.each([
      ['PROFILE_REQUIRED', '연령대와 성별을 모두 선택해 주세요.'],
      ['INVALID_PROFILE_VALUE', '허용되지 않는 연령대 또는 성별입니다.'],
    ])('ROC-29: %s는 서버 문구와 요청 ID를 오류 Notice로 보인다', async (code, message) => {
      replyWith({ status: 400, data: errorBody(code, message) });
      renderJoin();
      fillProfile();
      submit();

      const alert = await screen.findByRole('alert');
      expect(alert).toHaveTextContent(message);
      expect(alert).toHaveTextContent('req_test');
      expectPathname(JOIN_PATH);
    });

    it.each([
      ['서버 오류(500)', { status: 500, data: errorBody('INTERNAL_ERROR', '내부 오류') }],
      ['연결 실패', 'network-error'],
    ] as [string, MockApiReply][])(
      'ROC-29: %s는 통일 문구를 보이고 다시 보내지 않는다',
      async (_, reply) => {
        replyWith(reply);
        renderJoin();
        fillProfile();
        submit();

        expect(await screen.findByRole('alert')).toHaveTextContent(RETRY_LATER_MESSAGE);
        expect(profileCalls()).toHaveLength(1);
        expect(screen.getByRole('button', { name: SUBMIT })).not.toHaveAttribute(
          'aria-disabled',
          'true',
        );
      },
    );
  });

  describe('다시 로그인해야 하는 경우', () => {
    it('ROC-29: 가입용 토큰이 거절되면(401) 가입 진행을 지우고 소비자 로그인에 이유를 보인다', async () => {
      replyWith({ status: 401, data: errorBody('UNAUTHORIZED', '인증이 필요합니다.') });
      renderJoin();
      fillProfile();
      submit();

      await waitFor(() => expectPathname('/login'));
      expect(await screen.findByText(JOIN_MESSAGES.signupExpired)).toBeInTheDocument();
      await waitFor(() => expect(sessionAuthSource.getSnapshot()).toEqual({ status: 'anonymous' }));
      expect(readSignupToken()).toBeNull();
      expect(profileCalls()).toHaveLength(1);
    });

    it('ROC-29: 이미 가입된 계정(409 CONFLICT)이면 가입 진행을 지우고 소비자 로그인에 서버 문구를 보인다', async () => {
      replyWith({ status: 409, data: errorBody('CONFLICT', '이미 가입된 계정입니다.') });
      renderJoin();
      fillProfile();
      submit();

      await waitFor(() => expectPathname('/login'));
      expect(await screen.findByText('이미 가입된 계정입니다.')).toBeInTheDocument();
      await waitFor(() => expect(sessionAuthSource.getSnapshot()).toEqual({ status: 'anonymous' }));
      expect(readSignupToken()).toBeNull();
    });

    it('ROC-29: 제출 전에 signupToken이 만료됐으면 요청 없이 401과 같이 처리한다', async () => {
      replyWith({ status: 200, data: SIGNED_UP });
      renderJoin();
      // 10분이 지나 저장값이 만료된 상태(세션은 아직 가입 진행 중).
      saveSignupToken('signup-1', Date.now() - 11 * 60 * 1000);
      fillProfile();
      submit();

      await waitFor(() => expectPathname('/login'));
      expect(await screen.findByText(JOIN_MESSAGES.signupExpired)).toBeInTheDocument();
      expect(profileCalls()).toHaveLength(0);
    });
  });

  describe('처음으로', () => {
    it('ROC-29: 입력 단계의 처음으로는 가입을 그만두고 랜딩에 머문다', async () => {
      renderJoin();
      expect(screen.getByRole('heading', { level: 1, name: PROFILE_HEADING })).toBeInTheDocument();

      fireEvent.click(screen.getAllByRole('link', { name: /처음으로/ })[0]);

      await waitFor(() => expect(sessionAuthSource.getSnapshot()).toEqual({ status: 'anonymous' }));
      expectPathname('/');
      expect(readSignupToken()).toBeNull();
    });

    it('ROC-29: 환영 단계의 처음으로는 로그인 상태로 마치고 홈으로 간다', async () => {
      replyWith({ status: 200, data: SIGNED_UP });
      renderJoin();
      fillProfile();
      submit();
      await screen.findByRole('link', { name: '장보기 시작하기' });

      fireEvent.click(screen.getAllByRole('button', { name: '처음으로' })[0]);

      await waitFor(() => expectPathname('/home'));
      expect(getSession()).toMatchObject({ role: 'consumer', profileComplete: true });
    });
  });

  describe('화면을 떠나는 다른 방법 (검토 지적)', () => {
    const BROWSER_BACK = '테스트: 브라우저 뒤로 가기';
    const CONSUMER_SIGNED_IN = { status: 'authenticated', role: 'consumer', profileComplete: true };

    /** 브라우저 뒤로 가기처럼 history를 한 칸 되돌린다. */
    function HistoryBackButton() {
      const navigate = useNavigate();
      return (
        <button type="button" onClick={() => navigate(-1)}>
          {BROWSER_BACK}
        </button>
      );
    }

    /** /join 앞에 다른 화면이 history에 있는 상태로 그린다. */
    function renderJoinAfter(previousPath: string) {
      startConsumerSignup('signup-1');
      render(
        <QueryClientProvider client={createTestQueryClient()}>
          <AuthProvider source={sessionAuthSource}>
            <MemoryRouter initialEntries={[previousPath, JOIN_PATH]} initialIndex={1}>
              <App />
              <LocationProbe />
              <HistoryBackButton />
            </MemoryRouter>
          </AuthProvider>
        </QueryClientProvider>,
      );
    }

    it.each(['/login', '/'])(
      'ROC-29: 환영 단계에서 브라우저 뒤로 가기로 %s 에 가도 소비자 로그인 상태가 된다',
      async (previousPath) => {
        replyWith({ status: 200, data: SIGNED_UP });
        renderJoinAfter(previousPath);
        fillProfile();
        submit();
        await screen.findByRole('link', { name: '장보기 시작하기' });

        fireEvent.click(screen.getByRole('button', { name: BROWSER_BACK }));

        await waitFor(() => expect(sessionAuthSource.getSnapshot()).toEqual(CONSUMER_SIGNED_IN));
        expect(getSession()).toMatchObject({ accessToken: 'access-1' });
        await waitFor(() => expectPathname('/home'));
        expect(readSignupToken()).toBeNull();
      },
    );

    it('ROC-29: StrictMode(effect 두 번 실행)에서도 가입 성공 뒤 환영 화면이 /join에 남는다', async () => {
      replyWith({ status: 200, data: SIGNED_UP });
      startConsumerSignup('signup-1');
      renderWithRouteSource(JOIN_PATH, sessionAuthSource, { isStrictMode: true });
      fillProfile();
      submit();

      await screen.findByRole('link', { name: '장보기 시작하기' });
      expectPathname(JOIN_PATH);
      // 환영 화면을 떠나기 전에는 로그인 상태로 바꾸지 않는다(바꾸면 JoinGuard가 /home으로 보낸다).
      expect(getSession()).toBeNull();
    });

    it('ROC-29: 요청 중 처음으로로 떠난 뒤 401이 와도 /login으로 끌고 가지 않는다', async () => {
      replyWith({
        status: 401,
        data: errorBody('UNAUTHORIZED', '인증이 필요합니다.'),
        delayMs: 50,
      });
      renderJoin();
      fillProfile();
      submit();

      fireEvent.click(screen.getAllByRole('link', { name: /처음으로/ })[0]);
      expectPathname('/');
      await act(() => new Promise((resolve) => setTimeout(resolve, 100)));

      expectPathname('/');
      expect(sessionAuthSource.getSnapshot()).toEqual({ status: 'anonymous' });
      expect(profileCalls()).toHaveLength(1);
    });

    it('ROC-29: 요청 중 처음으로로 떠난 뒤 가입이 성공하면 소비자 로그인 상태가 된다', async () => {
      replyWith({ status: 200, data: SIGNED_UP, delayMs: 50 });
      renderJoin();
      fillProfile();
      submit();

      fireEvent.click(screen.getAllByRole('link', { name: /처음으로/ })[0]);

      await waitFor(() => expect(sessionAuthSource.getSnapshot()).toEqual(CONSUMER_SIGNED_IN));
      await waitFor(() => expectPathname('/home'));
    });
  });
});
