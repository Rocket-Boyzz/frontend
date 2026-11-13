import { ComparisonSection } from './ComparisonSection';
import { FaqSection } from './FaqSection';
import { OnboardingFooter } from './OnboardingFooter';
import { OnboardingHeader } from './OnboardingHeader';
import { OnboardingHero } from './OnboardingHero';
import { PrinciplesStrip } from './PrinciplesStrip';
import { ProcessSection } from './ProcessSection';
import { ReportAnatomySection } from './ReportAnatomySection';
import { SignupBand } from './SignupBand';

export interface BizOnboardingPageProps {
  /** 로그인한 기업 사용자면 true. 온보딩은 그대로 보이고 헤더 오른쪽만 "관리자 페이지로"로 바뀐다. */
  isCompanySignedIn?: boolean;
  /** 세션 복원 중이면 true. 헤더 오른쪽(로그인·시작하기 / 관리자 페이지로) 자리를 보이지 않는 빈 자리로 둔다. */
  isAuthPending?: boolean;
}

/**
 * SCR-037 기업 온보딩(/biz) 정식안(Figma 데스크톱 906:16158, 모바일 390 906:16857).
 * 로그인 폼 없이 서비스를 소개하는 공개 화면이다. API를 부르지 않고, 화면의 수치·문구는 모두 예시 데이터다.
 * 1280px 이상은 데스크톱 배치, 그보다 좁으면 모바일 배치다. 구역(섹션)·카드 단위로 컴포넌트를 나눠 두었다(모션은 ROC-335).
 */
export function BizOnboardingPage({
  isCompanySignedIn = false,
  isAuthPending = false,
}: BizOnboardingPageProps) {
  return (
    <div data-screen-id="SCR-037" className="min-h-dvh bg-bg text-fg">
      <OnboardingHeader isCompanySignedIn={isCompanySignedIn} isAuthPending={isAuthPending} />
      <main>
        <OnboardingHero />
        <PrinciplesStrip />
        <ComparisonSection />
        <ProcessSection />
        <ReportAnatomySection />
        <FaqSection />
        <SignupBand />
      </main>
      <OnboardingFooter />
    </div>
  );
}
