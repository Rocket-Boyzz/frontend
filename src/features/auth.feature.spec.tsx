import { describeFeature, loadFeature, type StepTest } from '@amiceli/vitest-cucumber';
import { cleanup, fireEvent, screen, within } from '@testing-library/react';
import { expect } from 'vitest';
import { clearSession, sessionAuthSource, startConsumerSignup } from '../auth/session';
import type { AuthState } from '../auth/types';
import { ACCESS_DENIED_SCREEN_ID, ROUTES, type ScreenRoute } from '../routes/paths';
import { COMPANY_STEP_SUBMIT_LABEL } from '../pages/auth/BizSignupPage';
import { SIGNUP_VALIDATION_MESSAGES } from '../pages/auth/bizSignupForm';
import { createMutableAuthSource } from '../test/createMutableAuthSource';
import { errorBody, mockApi } from '../test/mockApi';
import { renderWithRouteSource, TEST_AUTH_STATES } from '../test/renderWithRoute';

const feature = await loadFeature('./auth.feature');

/** `.feature`의 역할 이름 → 로그인 상태. 소비자는 추가 정보까지 마친 계정이다. */
const ROLE_STATES: Record<string, AuthState> = {
  소비자: TEST_AUTH_STATES.consumerComplete,
  기업: TEST_AUTH_STATES.company,
  운영자: TEST_AUTH_STATES.operator,
};

/**
 * `.feature`의 화면 이름(화면 흐름도 기준) → 실제 라우트.
 * 기업 대시보드는 기업 관리자 페이지(SCR-016·023), 운영자 요청 목록은 운영자 페이지(SCR-025)에 있다.
 */
const SCREENS: Record<string, ScreenRoute> = {
  '기업 대시보드': ROUTES.bizAdmin,
  '운영자 요청 목록': ROUTES.adminHome,
  장보기: ROUTES.shop,
  '소비자 로그인 화면': ROUTES.consumerLogin,
  '가입 화면': ROUTES.join,
};

/** `.feature`의 사용자 이름. 소셜 로그인으로 처음 온 소비자는 세션이 가입 진행 상태다. */
const ANONYMOUS_VISITOR = '로그인하지 않은 사용자';
const FIRST_VISIT_CONSUMER = '소셜 로그인으로 처음 온 소비자';

/** 가입 완료 요청(PUT /consumers/me/profile)에 서버가 돌려주는 응답. */
const SIGNED_UP = {
  id: 'u-1',
  nickname: '장보는곰',
  ageGroup: '30대',
  gender: '여',
  profileComplete: true,
  accessToken: 'access-1',
  tokenType: 'Bearer',
};
const JOIN_NICKNAME = '장보는곰';
const JOIN_SUBMIT_LABEL = '가입 완료';

function lookup<T>(table: Record<string, T>, key: string): T {
  const value = table[key];
  if (value === undefined) throw new Error(`연결 코드에 없는 값: ${key}`);
  return value;
}

function findAccessDeniedScreen() {
  return document.querySelector(`[data-screen-id="${ACCESS_DENIED_SCREEN_ID}"]`);
}

/** 서버가 이미 가입된 번호에 돌려주는 409 문구(백엔드 BIZ_REG_NO_TAKEN). */
const BIZ_REG_NO_TAKEN_MESSAGE = '이미 가입된 사업자등록번호입니다.';
const ACCOUNT_STEP_HEADING = '로그인 계정을 만들어 주세요';

/** 필수 칸은 이름 뒤에 '*' 표시가 붙는다. */
function fieldLabel(label: string) {
  return new RegExp(`^${label}\\*?$`);
}

function typeInto(label: string, value: string) {
  fireEvent.change(screen.getByLabelText(fieldLabel(label)), { target: { value } });
}

function radioLabels(groupName: string): string[] {
  return within(screen.getByRole('group', { name: groupName }))
    .getAllByRole('radio')
    .map((radio) => radio.closest('label')?.textContent ?? '');
}

describeFeature(feature, ({ AfterEachScenario, Scenario, ScenarioOutline }) => {
  let auth = createMutableAuthSource(TEST_AUTH_STATES.anonymous);
  let server: ReturnType<typeof mockApi> | undefined;
  /** 소셜 로그인으로 처음 온 소비자면 true. 가입 진행 상태는 세션이 가지므로 화면은 세션 공급자로 그린다. */
  let isFirstVisitConsumer = false;

  AfterEachScenario(() => {
    cleanup();
    server?.restore();
    server = undefined;
    auth = createMutableAuthSource(TEST_AUTH_STATES.anonymous);
    isFirstVisitConsumer = false;
    clearSession();
    window.sessionStorage.clear();
  });

  function currentSource() {
    return isFirstVisitConsumer ? sessionAuthSource : auth.source;
  }

  /** 가입 화면을 그리고 닉네임을 입력한다. 가입 완료 요청은 profileCalls로 확인한다. */
  function enterJoinScreenWithNickname() {
    server = mockApi(() => ({ status: 200, data: SIGNED_UP }));
    renderWithRouteSource(ROUTES.join.path, currentSource());
    fireEvent.change(screen.getByRole('textbox', { name: '닉네임' }), {
      target: { value: JOIN_NICKNAME },
    });
  }

  function profileCalls() {
    return server?.calls.filter((call) => call.url === '/consumers/me/profile') ?? [];
  }

  /** `<화면>에 들어가면`. 화면 이름은 SCREENS로 라우트를 찾는다. */
  function defineVisitScreenWhen(
    { When }: Pick<StepTest, 'When'>,
    variables: Record<string, string>,
  ) {
    When('<화면>에 들어가면', () => {
      renderWithRouteSource(lookup(SCREENS, variables['화면']).path, currentSource());
    });
  }

  /** 두 시나리오가 함께 쓰는 Given·When. */
  function defineLoginAndVisitSteps(
    { Given, When }: Pick<StepTest, 'Given' | 'When'>,
    variables: Record<string, string>,
  ) {
    Given('<역할> 계정으로 로그인해 있고', () => {
      auth.setState(lookup(ROLE_STATES, variables['역할']));
    });

    defineVisitScreenWhen({ When }, variables);
  }

  /** 소셜 로그인으로 처음 온 소비자를 시작하는 Given. 가입 화면 시나리오가 함께 쓴다. */
  function defineFirstVisitGiven({ Given }: Pick<StepTest, 'Given'>) {
    Given('소셜 로그인으로 처음 온 소비자이고', () => {
      startConsumerSignup('signup-1');
      isFirstVisitConsumer = true;
    });
  }

  /** 기업 가입 1단계 시나리오가 함께 쓰는 Given. */
  function defineAnonymousGiven({ Given }: Pick<StepTest, 'Given'>) {
    Given('로그인하지 않은 사용자이고', () => {
      auth.setState(TEST_AUTH_STATES.anonymous);
    });
  }

  ScenarioOutline(
    '계정 유형에 맞지 않는 화면에 들어가면 접근 권한 없음 화면을 보여준다',
    ({ Given, When, Then }, variables) => {
      defineLoginAndVisitSteps({ Given, When }, variables);

      Then('접근 권한 없음 화면이 보인다', () => {
        expect(findAccessDeniedScreen()).not.toBeNull();
        expect(screen.getByRole('heading', { level: 1 })).toBeInTheDocument();
      });
    },
  );

  ScenarioOutline(
    '계정 유형에 맞는 화면에는 들어갈 수 있다',
    ({ Given, When, Then }, variables) => {
      defineLoginAndVisitSteps({ Given, When }, variables);

      Then('<화면>이 보인다', () => {
        const { screenName } = lookup(SCREENS, variables['화면']);
        expect(screen.getByRole('heading', { level: 1, name: screenName })).toBeInTheDocument();
        expect(findAccessDeniedScreen()).toBeNull();
      });
    },
  );

  Scenario(
    '이미 가입된 사업자등록번호면 기업 가입 화면의 사업자등록번호 칸에 중복 안내가 보인다',
    ({ Given, And, When, Then }) => {
      defineAnonymousGiven({ Given });

      And('기업 가입 화면에서 회사명과 이미 가입된 사업자등록번호를 넣었고', () => {
        server = mockApi(() => ({
          status: 409,
          data: errorBody('BIZ_REG_NO_TAKEN', BIZ_REG_NO_TAKEN_MESSAGE),
        }));
        renderWithRouteSource(ROUTES.bizSignup.path, auth.source);
        typeInto('회사명', '가온식품');
        typeInto('사업자등록번호', '123-45-67890');
      });

      When('사업자등록번호 확인 버튼을 누르면', () => {
        fireEvent.click(screen.getByRole('button', { name: COMPANY_STEP_SUBMIT_LABEL }));
      });

      Then('사업자등록번호 칸 아래에 "이미 가입된 사업자등록번호입니다."가 보이고', async () => {
        expect(await screen.findByText(BIZ_REG_NO_TAKEN_MESSAGE)).toBeInTheDocument();
        expect(server?.calls[0]).toMatchObject({
          method: 'POST',
          url: '/companies/bizno-check',
          body: { name: '가온식품', bizRegNo: '1234567890' },
        });
      });

      And('로그인 계정 입력 단계로 넘어가지 않는다', () => {
        expect(
          screen.queryByRole('heading', { level: 1, name: ACCOUNT_STEP_HEADING }),
        ).not.toBeInTheDocument();
      });
    },
  );

  Scenario(
    '가입 화면의 연령대 선택지는 5구간이고 성별 선택지는 2개다',
    ({ Given, When, Then, And }) => {
      defineFirstVisitGiven({ Given });

      When('가입 화면에 들어가면', () => {
        renderWithRouteSource(ROUTES.join.path, currentSource());
      });

      Then('연령대 선택지 {any}가 이 순서로 보이고', (_, options: string) => {
        expect(radioLabels('연령대')).toEqual(options.split('·'));
      });

      And('성별 선택지 {any}이 보인다', (_, options: string) => {
        expect(radioLabels('성별')).toEqual(options.split('·'));
      });
    },
  );

  Scenario(
    '가입 화면에서 연령대와 성별을 고르고 가입을 완료하면 환영 화면이 보인다',
    ({ Given, And, When, Then }) => {
      defineFirstVisitGiven({ Given });

      And(
        '가입 화면에서 닉네임을 입력하고 연령대 {any}, 성별 {any}을 골랐고',
        (_, ageGroup: string, gender: string) => {
          enterJoinScreenWithNickname();
          fireEvent.click(screen.getByRole('radio', { name: ageGroup }));
          fireEvent.click(screen.getByRole('radio', { name: gender }));
        },
      );

      When('가입 완료 버튼을 누르면', () => {
        fireEvent.click(screen.getByRole('button', { name: JOIN_SUBMIT_LABEL }));
      });

      Then('가입 완료 환영 화면이 보인다', async () => {
        expect(
          await screen.findByRole('heading', { level: 1, name: /가입이 끝났어요, 장보는곰 님/ }),
        ).toBeInTheDocument();
        expect(screen.getByRole('link', { name: '장보기 시작하기' })).toBeInTheDocument();
        // 입력 단계는 지나갔다.
        expect(screen.queryByRole('textbox', { name: '닉네임' })).not.toBeInTheDocument();
        // 고른 값이 그대로 서버로 갔다.
        expect(profileCalls()).toMatchObject([
          { method: 'PUT', body: { nickname: JOIN_NICKNAME, ageGroup: '30대', gender: '여' } },
        ]);
      });
    },
  );

  ScenarioOutline(
    '가입 화면에서 연령대나 성별을 고르지 않으면 가입을 완료할 수 없고 수집 목적이 보인다',
    ({ Given, And, When, Then }, variables) => {
      defineFirstVisitGiven({ Given });

      And('가입 화면에서 닉네임을 입력했고', () => {
        enterJoinScreenWithNickname();
      });

      // '연령대 30대'·'성별 여성'처럼 항목 이름과 고른 값이 한 칸에 있다.
      When('<고른 값>만 고르면', () => {
        const [, option] = variables['고른 값'].split(' ');
        fireEvent.click(screen.getByRole('radio', { name: option }));
      });

      Then('가입 완료 버튼은 누를 수 없고', () => {
        const button = screen.getByRole('button', { name: JOIN_SUBMIT_LABEL });
        expect(button).toHaveAttribute('aria-disabled', 'true');
        fireEvent.click(button);
        expect(profileCalls()).toHaveLength(0);
      });

      And('"<안내>"가 보이고', () => {
        expect(screen.getByText(variables['안내'])).toBeInTheDocument();
      });

      And('수집 목적 안내가 보인다', () => {
        // 데스크톱·모바일 문구가 따로 있다(CSS로 하나만 보임).
        expect(
          screen.getByText(/기업이 상품 반응을 연령대·성별로 나눠 보는 데만 쓰여요/),
        ).toBeInTheDocument();
        expect(screen.getByText(/기업은 이름 없이 연령대·성별 통계만 봐요/)).toBeInTheDocument();
      });
    },
  );

  ScenarioOutline(
    '소비자 로그인·가입 화면에는 기업 가입 입력이 없다',
    ({ Given, When, Then }, variables) => {
      Given('<사용자>이고', () => {
        const visitor = variables['사용자'];
        if (visitor === FIRST_VISIT_CONSUMER) {
          startConsumerSignup('signup-1');
          isFirstVisitConsumer = true;
        } else if (visitor !== ANONYMOUS_VISITOR) {
          throw new Error(`연결 코드에 없는 사용자: ${visitor}`);
        }
      });

      defineVisitScreenWhen({ When }, variables);

      Then('회사명·사업자등록번호 입력칸이 보이지 않는다', () => {
        // 화면이 그려졌는지 먼저 본다. 아무것도 안 그려도 "없다"가 통과하지 않게 한다.
        expect(screen.getByRole('heading', { level: 1 })).toBeInTheDocument();
        expect(screen.queryByLabelText(fieldLabel('회사명'))).not.toBeInTheDocument();
        expect(screen.queryByLabelText(fieldLabel('사업자등록번호'))).not.toBeInTheDocument();
      });
    },
  );

  Scenario(
    '기업 가입 화면은 별도 경로에서 회사명과 사업자등록번호를 먼저 받는다',
    ({ Given, When, Then, And }) => {
      defineAnonymousGiven({ Given });

      When('기업 가입 화면에 들어가면', () => {
        renderWithRouteSource(ROUTES.bizSignup.path, auth.source);
      });

      Then('회사명·사업자등록번호 입력칸이 보이고', () => {
        expect(screen.getByLabelText(fieldLabel('회사명'))).toBeInTheDocument();
        expect(screen.getByLabelText(fieldLabel('사업자등록번호'))).toBeInTheDocument();
      });

      And('"사업자등록번호는 형식과 중복 가입 여부만 확인해요."가 보인다', () => {
        expect(
          screen.getByText('사업자등록번호는 형식과 중복 가입 여부만 확인해요.'),
        ).toBeInTheDocument();
      });
    },
  );

  ScenarioOutline(
    '기업 가입 화면은 사업자등록번호가 숫자 10자리가 아니면 다음 단계로 넘어가지 않는다',
    ({ Given, And, When, Then }, variables) => {
      defineAnonymousGiven({ Given });

      And(
        '기업 가입 화면에서 회사명을 입력하고 사업자등록번호 칸에 <사업자등록번호>를 넣었고',
        () => {
          server = mockApi(() => ({ status: 200, data: { available: true } }));
          renderWithRouteSource(ROUTES.bizSignup.path, auth.source);
          typeInto('회사명', '가온식품');
          typeInto('사업자등록번호', variables['사업자등록번호']);
        },
      );

      When('사업자등록번호 확인 버튼을 누르면', () => {
        fireEvent.click(screen.getByRole('button', { name: COMPANY_STEP_SUBMIT_LABEL }));
      });

      Then(
        '사업자등록번호 칸 아래에 "사업자등록번호 숫자 10자리를 입력해 주세요."가 보이고',
        () => {
          const message = '사업자등록번호 숫자 10자리를 입력해 주세요.';
          expect(SIGNUP_VALIDATION_MESSAGES.bizRegNo).toBe(message);
          expect(screen.getByText(message)).toBeInTheDocument();
          expect(screen.getByLabelText(fieldLabel('사업자등록번호'))).toHaveAccessibleDescription(
            expect.stringContaining(message),
          );
          // 형식이 틀리면 서버에 묻지 않는다.
          expect(server?.calls).toHaveLength(0);
        },
      );

      And('로그인 계정 입력 단계로 넘어가지 않는다', () => {
        expect(
          screen.queryByRole('heading', { level: 1, name: ACCOUNT_STEP_HEADING }),
        ).not.toBeInTheDocument();
      });
    },
  );

  Scenario('가입 화면은 닉네임·연령대·성별만 입력받는다', ({ Given, When, Then, And }) => {
    defineFirstVisitGiven({ Given });

    When('가입 화면에 들어가면', () => {
      renderWithRouteSource(ROUTES.join.path, currentSource());
    });

    Then('입력 항목은 닉네임·연령대·성별뿐이다', () => {
      const controls = Array.from(document.querySelectorAll('input, select, textarea'));
      const radios = controls.filter((control) => control.matches('input[type="radio"]'));
      const textInputs = controls.filter((control) => control.matches('input[type="text"]'));
      // 글 입력칸은 닉네임 하나, 나머지는 연령대 5개·성별 2개 선택지뿐이다.
      expect(controls).toHaveLength(textInputs.length + radios.length);
      expect(screen.getAllByRole('textbox')).toEqual([
        screen.getByRole('textbox', { name: '닉네임' }),
      ]);
      expect(radioLabels('연령대')).toHaveLength(5);
      expect(radioLabels('성별')).toHaveLength(2);
      expect(radios).toHaveLength(5 + 2);
    });

    And('소득·직업·생년월일·연락처 입력칸은 보이지 않는다', () => {
      for (const label of ['소득', '직업', '생년월일', '연락처']) {
        expect(screen.queryByLabelText(new RegExp(label))).not.toBeInTheDocument();
      }
    });
  });
});
