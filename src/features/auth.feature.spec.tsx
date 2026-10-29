import { describeFeature, loadFeature, type StepTest } from '@amiceli/vitest-cucumber';
import { cleanup, screen } from '@testing-library/react';
import { expect } from 'vitest';
import type { AuthState } from '../auth/types';
import { ACCESS_DENIED_SCREEN_ID, ROUTES, type ScreenRoute } from '../routes/paths';
import { createMutableAuthSource } from '../test/createMutableAuthSource';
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

describeFeature(feature, ({ AfterEachScenario, ScenarioOutline }) => {
  let auth = createMutableAuthSource(TEST_AUTH_STATES.anonymous);

  AfterEachScenario(() => {
    cleanup();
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
});
