import type { ReactNode } from 'react';
import { AdminLoginPage } from '../auth/AdminLoginPage';
import { BizLoginPage } from '../auth/BizLoginPage';
import { BizSignupPage } from '../auth/BizSignupPage';
import { ConsumerLoginPage } from '../auth/ConsumerLoginPage';
import type { SocialConsentProps } from '../auth/SocialConsent';
import { LandingPage } from '../landing/LandingPage';

export interface ScreenState {
  /** 주소에 쓰는 이름. /__dev/screens/{id} */
  id: string;
  screenId: string;
  title: string;
  /** 비교할 Figma 프레임. 없으면 Figma에 없는 상태. */
  figmaNodes: readonly string[];
  render: () => ReactNode;
}

/*
 * 아래 문구는 Figma 상태 프레임에 적힌 예시 값이다. 실제 화면에서는 서버 오류 message·응답 값이 들어간다.
 * Figma에 없는 상태(figmaNodes 빈 배열)의 문구는 화면 모양을 보기 위한 예시다.
 */
const FIGMA_LOGIN_FAILED = '아이디 또는 비밀번호가 맞지 않아요. 다시 입력해 주세요.';
const FIGMA_ADMIN_LOGIN_FAILED = '운영자 ID 또는 비밀번호가 맞지 않아요. 다시 확인해 주세요.';
const FIGMA_BIZ_REG_NO_TAKEN =
  '이미 가입된 사업자등록번호예요. 기업 로그인을 이용하거나 운영자에게 문의해 주세요.';
const VERIFIED_COMPANY = { name: '가온식품', maskedBizRegNo: '123-45-*****' };

const KAKAO_CONSENT: SocialConsentProps = {
  provider: 'kakao',
  profile: { nickname: '장보는곰', ageRange: null, gender: null },
};

export const SCREEN_STATES: readonly ScreenState[] = [
  {
    id: 'landing',
    screenId: 'SCR-001',
    title: '랜딩 v3 · 기본',
    figmaNodes: ['208:2835', '209:2866'],
    render: () => <LandingPage />,
  },
  {
    id: 'landing-logged-out',
    screenId: 'SCR-001',
    title: '랜딩 · 로그아웃 후 Toast',
    figmaNodes: ['201:3795', '201:3923'],
    render: () => <LandingPage showLoggedOutToast />,
  },
  {
    id: 'consumer-login',
    screenId: 'SCR-002',
    title: '소비자 로그인·회원가입 · 기본',
    figmaNodes: ['181:1696', '182:1769'],
    render: () => <ConsumerLoginPage />,
  },
  {
    id: 'consumer-login-error',
    screenId: 'SCR-002',
    title: '소비자 로그인 · 오류(Figma에 없음)',
    figmaNodes: [],
    render: () => (
      <ConsumerLoginPage errorMessage="탈퇴한 계정이에요. 다른 계정으로 시작해 주세요." />
    ),
  },
  {
    id: 'consumer-login-pending',
    screenId: 'SCR-002',
    title: '소비자 로그인 · 요청 중(Figma에 없음)',
    figmaNodes: [],
    render: () => <ConsumerLoginPage isPending />,
  },
  {
    id: 'social-consent',
    screenId: 'SCR-003',
    title: '소셜 모의 인증 · 기본(카카오)',
    figmaNodes: ['181:1751'],
    render: () => <ConsumerLoginPage consent={KAKAO_CONSENT} />,
  },
  {
    id: 'social-consent-provided',
    screenId: 'SCR-003',
    title: '소셜 모의 인증 · 연령대·성별 제공(네이버, Figma에 없음)',
    figmaNodes: [],
    render: () => (
      <ConsumerLoginPage
        consent={{
          provider: 'naver',
          profile: { nickname: '장보는곰', ageRange: '30대', gender: '여성' },
        }}
      />
    ),
  },
  {
    id: 'social-consent-error',
    screenId: 'SCR-003',
    title: '소셜 모의 인증 · 오류(Figma에 없음)',
    figmaNodes: [],
    render: () => (
      <ConsumerLoginPage
        consent={{
          ...KAKAO_CONSENT,
          errorMessage: '이미 쓰고 있는 닉네임이에요. 닉네임을 바꿔 주세요.',
        }}
      />
    ),
  },
  {
    id: 'biz-login',
    screenId: 'SCR-014',
    title: '기업 로그인 · 기본',
    figmaNodes: ['188:3313', '189:3398'],
    render: () => <BizLoginPage />,
  },
  {
    id: 'biz-login-failed',
    screenId: 'SCR-014',
    title: '기업 로그인 · 로그인 실패',
    figmaNodes: ['188:3371'],
    render: () => <BizLoginPage errorMessage={FIGMA_LOGIN_FAILED} />,
  },
  {
    id: 'biz-login-submitting',
    screenId: 'SCR-014',
    title: '기업 로그인 · 요청 중(Figma에 없음)',
    figmaNodes: [],
    render: () => <BizLoginPage isSubmitting />,
  },
  {
    id: 'biz-signup-company',
    screenId: 'SCR-015',
    title: '기업 회원가입 · 1단계 회사 정보',
    figmaNodes: ['188:3429', '189:3430'],
    render: () => <BizSignupPage step="company" />,
  },
  {
    id: 'biz-signup-duplicate',
    screenId: 'SCR-015',
    title: '기업 회원가입 · 1단계 번호 중복',
    figmaNodes: ['188:3493'],
    render: () => (
      <BizSignupPage
        step="company"
        companyDefaults={{ name: '가온식품', bizRegNo: '123-45-67890' }}
        fieldErrors={{ bizRegNo: FIGMA_BIZ_REG_NO_TAKEN }}
      />
    ),
  },
  {
    id: 'biz-signup-account',
    screenId: 'SCR-015',
    title: '기업 회원가입 · 2단계 로그인 계정',
    figmaNodes: ['188:3557', '195:3877'],
    render: () => (
      <BizSignupPage step="account" verifiedCompany={VERIFIED_COMPANY} onBack={() => {}} />
    ),
  },
  {
    id: 'biz-signup-account-error',
    screenId: 'SCR-015',
    title: '기업 회원가입 · 2단계 입력 오류(Figma에 없음)',
    figmaNodes: [],
    render: () => (
      <BizSignupPage
        step="account"
        verifiedCompany={VERIFIED_COMPANY}
        onBack={() => {}}
        fieldErrors={{
          loginId: '이미 쓰고 있는 아이디예요.',
          passwordConfirm: '비밀번호가 서로 달라요.',
        }}
      />
    ),
  },
  {
    id: 'biz-signup-complete',
    screenId: 'SCR-015',
    title: '기업 회원가입 · 가입 완료',
    figmaNodes: ['188:3629', '189:3465'],
    render: () => <BizSignupPage step="complete" verifiedCompany={VERIFIED_COMPANY} />,
  },
  {
    id: 'admin-login',
    screenId: 'SCR-024',
    title: '운영자 로그인 · 기본',
    figmaNodes: ['201:534'],
    render: () => <AdminLoginPage />,
  },
  {
    id: 'admin-login-failed',
    screenId: 'SCR-024',
    title: '운영자 로그인 · 로그인 실패',
    figmaNodes: ['201:592'],
    render: () => <AdminLoginPage errorMessage={FIGMA_ADMIN_LOGIN_FAILED} />,
  },
  {
    id: 'admin-login-logged-out',
    screenId: 'SCR-024',
    title: '운영자 로그인 · 로그아웃 후',
    figmaNodes: ['201:661'],
    render: () => <AdminLoginPage showLoggedOutToast />,
  },
];
