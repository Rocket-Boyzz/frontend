import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { createStaticAuthSource } from '../../auth/staticAuthSource';
import type { AuthState } from '../../auth/types';
import {
  LOCATION_TEST_ID,
  renderWithRouteSource,
  TEST_AUTH_STATES,
} from '../../test/renderWithRoute';

const SIGNUP_PENDING_CONSUMER: AuthState = {
  status: 'authenticated',
  role: 'consumer',
  profileComplete: false,
  isSignupPending: true,
};

const DOCUMENTS = [
  { path: '/privacy', heading: '개인정보 처리방침' },
  { path: '/terms', heading: '이용약관' },
] as const;

const VIEWERS: ReadonlyArray<readonly [string, AuthState]> = [
  ['비로그인', TEST_AUTH_STATES.anonymous],
  ['세션 복원 중', TEST_AUTH_STATES.loading],
  ['프로필을 완성한 소비자', TEST_AUTH_STATES.consumerComplete],
  ['프로필 미완성 소비자', TEST_AUTH_STATES.consumerIncomplete],
  ['가입 진행 중 소비자(아직 계정 없음)', SIGNUP_PENDING_CONSUMER],
  ['기업', TEST_AUTH_STATES.company],
  ['운영자', TEST_AUTH_STATES.operator],
];

describe('/privacy·/terms 공개 라우트(ROC-254)', () => {
  describe.each(DOCUMENTS)('$path', ({ path, heading }) => {
    it.each(VIEWERS)('%s도 가드에 막히지 않고 열리며 주소가 바뀌지 않는다', (_name, authState) => {
      renderWithRouteSource(path, createStaticAuthSource(authState));

      expect(screen.getByRole('heading', { level: 1, name: heading })).toBeInTheDocument();
      expect(screen.getByTestId(LOCATION_TEST_ID)).toHaveTextContent(new RegExp(`^${path}$`));
    });
  });

  it('ROC-254: 탭 링크로 두 문서를 오갈 수 있다', async () => {
    const user = userEvent.setup();
    renderWithRouteSource('/privacy', createStaticAuthSource(TEST_AUTH_STATES.anonymous));

    const tabs = () => within(screen.getByRole('navigation', { name: '약관 종류' }));

    await user.click(tabs().getByRole('link', { name: '이용약관' }));
    expect(screen.getByRole('heading', { level: 1, name: '이용약관' })).toBeInTheDocument();
    expect(screen.getByTestId(LOCATION_TEST_ID)).toHaveTextContent(/^\/terms$/);

    await user.click(tabs().getByRole('link', { name: '개인정보 처리방침' }));
    expect(
      screen.getByRole('heading', { level: 1, name: '개인정보 처리방침' }),
    ).toBeInTheDocument();
    expect(screen.getByTestId(LOCATION_TEST_ID)).toHaveTextContent(/^\/privacy$/);
  });
});
