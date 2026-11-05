import {
  isSocialProvider,
  SOCIAL_PROVIDER_META,
  type SocialProvider,
} from '../components/auth/socialProviders';
import { registerSignOutCleanup } from './signOutCleanup';

/*
 * 로그인 방식 기억(ROC-39, 사용자 결정). 로그인 응답·내 정보 API에는 소셜 제공자가 없어서, 프론트가 소셜 로그인에 성공할 때
 * 누른 제공자를 브라우저에 기억해 마이페이지 프로필 카드("카카오 로그인")에 보여 준다.
 * 제공자 이름(kakao·naver·google)만 저장한다. 토큰·개인정보는 저장하지 않는다.
 *
 * localStorage에 둔다: 로그인 상태는 refreshToken 쿠키로 새 탭·재시작 뒤에도 복원되므로 같은 수명이 되게 한다.
 * 로그아웃·세션 만료 때 지운다(registerLoginProviderCleanup). 새 로그인 때는 지우지 않는다. 신규 회원은 콜백에서 저장한 뒤
 * 추가 정보 입력을 마치고 로그인하는데, 그 로그인에서 지우면 값이 사라지기 때문이다. 다시 소셜 로그인하면 덮어쓴다.
 * 저장소를 쓸 수 없어도(사생활 보호 모드 등) 화면이 멈추지 않게 모두 예외를 삼키고 경고만 남긴다.
 */

export const LOGIN_PROVIDER_STORAGE_KEY = 'naeil.auth.loginProvider';

function warn(action: string, error: unknown): void {
  // 값은 남기지 않는다. 오류 이름만 남긴다.
  console.warn(`[auth] 로그인 방식을 ${action}하지 못했습니다.`, (error as Error)?.name);
}

/** 소셜 로그인에 성공했을 때 부른다. 마지막 제공자로 덮어쓴다. */
export function saveLoginProvider(provider: SocialProvider): void {
  try {
    localStorage.setItem(LOGIN_PROVIDER_STORAGE_KEY, provider);
  } catch (error) {
    warn('저장', error);
  }
}

/** 기억한 제공자. 없거나 알 수 없는 값이거나 저장소를 읽을 수 없으면 null(이 기능 전에 로그인한 사용자 포함). */
export function readLoginProvider(): SocialProvider | null {
  try {
    const value = localStorage.getItem(LOGIN_PROVIDER_STORAGE_KEY);
    return isSocialProvider(value) ? value : null;
  } catch (error) {
    warn('읽', error);
    return null;
  }
}

export function clearLoginProvider(): void {
  try {
    localStorage.removeItem(LOGIN_PROVIDER_STORAGE_KEY);
  } catch (error) {
    warn('지우', error);
  }
}

/** 프로필 카드 표기. "카카오 로그인", "네이버 로그인", "Google 로그인"(Figma Social Button 177:122의 이름). */
export function loginMethodLabel(provider: SocialProvider): string {
  return `${SOCIAL_PROVIDER_META[provider].name} 로그인`;
}

/** 로그아웃·세션 만료 때 기억한 제공자를 지우도록 등록한다(앱 시작, main.tsx). 해제 함수를 돌려준다. */
export function registerLoginProviderCleanup(): () => void {
  return registerSignOutCleanup(clearLoginProvider);
}
