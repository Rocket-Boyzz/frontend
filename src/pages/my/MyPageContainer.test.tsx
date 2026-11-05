import { screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
  clearLoginProvider,
  registerLoginProviderCleanup,
  saveLoginProvider,
} from '../../auth/loginMethod';
import { clearSession, sessionAuthSource, signIn } from '../../auth/session';
import { renderWithRouteSource } from '../../test/renderWithRoute';

const CONSUMER = { id: 'u-1', nickname: '장보는곰', ageGroup: '20대', gender: '여' };

beforeEach(() => {
  clearSession();
  signIn({ role: 'consumer', accessToken: 'access-u', profileComplete: true, consumer: CONSUMER });
});

afterEach(() => {
  clearSession();
  clearLoginProvider();
});

describe('MyPageContainer 프로필 카드(ROC-39)', () => {
  it('세션의 닉네임·연령대·성별과 기억한 로그인 방식을 보여 준다', () => {
    saveLoginProvider('kakao');

    renderWithRouteSource('/my', sessionAuthSource);

    const profile = screen.getByRole('region', { name: '내 정보' });
    expect(profile).toHaveTextContent('장보는곰 님');
    expect(profile).toHaveTextContent('20대 · 여 · 카카오 로그인');
  });

  it.each([
    ['naver', '네이버 로그인'],
    ['google', 'Google 로그인'],
  ] as const)('%s로 로그인했으면 "%s"을 보여 준다', (provider, label) => {
    saveLoginProvider(provider);

    renderWithRouteSource('/my', sessionAuthSource);

    expect(screen.getByRole('region', { name: '내 정보' })).toHaveTextContent(
      `20대 · 여 · ${label}`,
    );
  });

  it('기억한 값이 없으면(이 기능 전에 로그인한 사용자) 로그인 방식 항목을 빼고 보여 준다', () => {
    renderWithRouteSource('/my', sessionAuthSource);

    const profile = screen.getByRole('region', { name: '내 정보' });
    expect(profile).toHaveTextContent('20대 · 여');
    expect(profile).not.toHaveTextContent('로그인');
    expect(profile).not.toHaveTextContent('·  ');
  });

  it('로그아웃으로 세션이 끝나면 기억한 값을 지워 다음 사용자에게 보이지 않는다', () => {
    const unregister = registerLoginProviderCleanup();
    saveLoginProvider('kakao');

    clearSession({ role: 'consumer', reason: 'logout' });
    unregister();
    signIn({
      role: 'consumer',
      accessToken: 'access-v',
      profileComplete: true,
      consumer: CONSUMER,
    });
    renderWithRouteSource('/my', sessionAuthSource);

    expect(screen.getByRole('region', { name: '내 정보' })).not.toHaveTextContent('카카오 로그인');
  });
});
