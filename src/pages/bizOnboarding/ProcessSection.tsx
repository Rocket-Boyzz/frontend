import type { ReactNode } from 'react';
import { PROCESS_STEPS, SECTION_IDS } from './onboardingContent';
import { SectionLabel } from './SectionLabel';
import { IdeaInputMock, IntroDraftMock, MetricInsightMock, ReviewMock } from './StepMocks';

const STEP_MOCKS: Record<(typeof PROCESS_STEPS)[number]['id'], ReactNode> = {
  idea: <IdeaInputMock />,
  draft: <IntroDraftMock />,
  review: <ReviewMock />,
  report: <MetricInsightMock />,
};

/**
 * 단계 카드 하나(Figma step card 906:16323~, 모바일 step 01~04).
 * 데스크톱은 테두리 있는 흰 카드 안에 설명과 회색 무대를, 모바일은 카드 없이 설명 아래에 회색 무대를 둔다.
 * 무대 안 예시 부품은 장식이라 화면 읽기 프로그램에서 숨기고 누를 수 없게 한다.
 */
function StepCard({ step }: { step: (typeof PROCESS_STEPS)[number] }) {
  return (
    <li className="flex flex-col gap-2.5 xl:gap-5 xl:rounded-3xl xl:border xl:border-line xl:bg-surface xl:p-7">
      <div className="flex flex-col gap-2.5 xl:gap-1.5">
        <p className="text-badge text-primary-ink">{step.step}</p>
        <h3 className="text-h2 whitespace-nowrap text-fg">{step.title}</h3>
        <p className="text-body text-sub">
          <span className="xl:hidden">{step.mobile}</span>
          <span className="hidden xl:inline">{step.desktop}</span>
        </p>
      </div>
      <div
        aria-hidden="true"
        className="pointer-events-none flex items-center justify-center rounded-card bg-sunk p-4 select-none xl:flex-1 xl:rounded-2xl xl:p-6"
      >
        {STEP_MOCKS[step.id]}
      </div>
    </li>
  );
}

/** 진행 방식 4단계(Figma walkthrough · 4단계 906:16315, 모바일 walkthrough). "진행 방식" 앵커의 도착 구역이다. */
export function ProcessSection() {
  return (
    <section
      id={SECTION_IDS.process}
      aria-labelledby="biz-process-title"
      className="mx-auto box-content flex max-w-288 flex-col gap-7 px-5 pt-12 xl:gap-10 xl:px-4 xl:pt-28"
    >
      <div className="flex flex-col gap-7 xl:gap-3.5">
        <SectionLabel>진행 방식</SectionLabel>
        <h2
          id="biz-process-title"
          className="text-headline-xs text-fg xl:text-headline-lg xl:whitespace-nowrap"
        >
          <span className="hidden xl:inline">
            아이디어에서 출시 판단까지, <br />
          </span>
          네 단계면 충분해요
        </h2>
      </div>
      <ol className="flex flex-col gap-7 xl:grid xl:grid-cols-2 xl:gap-6">
        {PROCESS_STEPS.map((step) => (
          <StepCard key={step.id} step={step} />
        ))}
      </ol>
    </section>
  );
}
