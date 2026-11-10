import { describeFeature, loadFeature, type StepTest } from '@amiceli/vitest-cucumber';
import { cleanup, fireEvent, screen } from '@testing-library/react';
import { expect } from 'vitest';
import type { AuthState } from '../auth/types';
import { ACCESS_DENIED_SCREEN_ID, ROUTES, type ScreenRoute } from '../routes/paths';
import { COMPANY_STEP_SUBMIT_LABEL } from '../pages/auth/BizSignupPage';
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
};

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
function typeInto(label: string, value: string) {
  fireEvent.change(screen.getByLabelText(new RegExp(`^${label}\\*?$`)), { target: { value } });
}

describeFeature(feature, ({ AfterEachScenario, Scenario, ScenarioOutline }) => {
  let auth = createMutableAuthSource(TEST_AUTH_STATES.anonymous);
  let server: ReturnType<typeof mockApi> | undefined;

  AfterEachScenario(() => {
    cleanup();
    server?.restore();
    server = undefined;
    auth = createMutableAuthSource(TEST_AUTH_STATES.anonymous);
  });

  /** 두 시나리오가 함께 쓰는 Given·When. */
  function defineLoginAndVisitSteps(
    { Given, When }: Pick<StepTest, 'Given' | 'When'>,
    variables: Record<string, string>,
  ) {
    Given('<역할> 계정으로 로그인해 있고', () => {
      auth.setState(lookup(ROLE_STATES, variables['역할']));
    });

    When('<화면>에 들어가면', () => {
      renderWithRouteSource(lookup(SCREENS, variables['화면']).path, auth.source);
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
      Given('로그인하지 않은 사용자이고', () => {
        auth.setState(TEST_AUTH_STATES.anonymous);
      });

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
});
