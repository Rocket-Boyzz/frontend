/** 소비자 소셜 로그인 제공자(ADR-009: kakao·naver·google만). 값은 API 명세의 provider 값과 같다. */
export type SocialProvider = 'kakao' | 'naver' | 'google';

export const SOCIAL_PROVIDERS: readonly SocialProvider[] = ['kakao', 'naver', 'google'];

/** 주소 파라미터처럼 바깥에서 온 값이 지원하는 제공자인지 확인한다. */
export function isSocialProvider(value: unknown): value is SocialProvider {
  return typeof value === 'string' && (SOCIAL_PROVIDERS as readonly string[]).includes(value);
}

export interface SocialProviderMeta {
  /** 화면에 보이는 이름. */
  name: string;
  /** "카카오로 계속하기"처럼 이름 뒤에 붙는 조사까지 쓴 형태. */
  continueLabel: string;
  /** "카카오가 넘겨줄 정보"처럼 주어로 쓸 때의 형태. */
  subject: string;
  /** 임시 마크 글자. Figma Guide H: 공식 로고를 받기 전까지 쓰는 임시 마크다. */
  markLetter: string;
}

export const SOCIAL_PROVIDER_META: Record<SocialProvider, SocialProviderMeta> = {
  kakao: {
    name: '카카오',
    continueLabel: '카카오로 계속하기',
    subject: '카카오가',
    markLetter: 'K',
  },
  naver: {
    name: '네이버',
    continueLabel: '네이버로 계속하기',
    subject: '네이버가',
    markLetter: 'N',
  },
  google: {
    name: 'Google',
    continueLabel: 'Google로 계속하기',
    subject: 'Google이',
    markLetter: 'G',
  },
};
