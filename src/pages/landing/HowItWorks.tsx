import type { ReactNode } from 'react';
import { cx } from '../../components/ui/classNames';

/*
 * 참여 단계 그림(208:2877·208:2890·208:2901). 그림 칸(320.67×170) 안의 Figma 좌표를 그대로 옮긴 장식이다.
 * 데스크톱(1280px 이상) 카드 너비가 Figma와 같을 때만 보인다.
 */
function BrowseIllustration() {
  return (
    <div className="relative h-42.5 w-full overflow-hidden rounded-illust bg-illust-indigo">
      <span className="absolute top-6 left-15 h-30.5 w-50 rounded-xl bg-surface shadow-illust" />
      <span className="absolute top-9 left-19 text-badge whitespace-nowrap text-primary">
        NEW ARRIVALS
      </span>
      <span className="absolute top-15 left-19.5 h-17.5 w-11.5 rounded-md bg-illust-violet" />
      <span className="absolute top-13 left-34.25 h-19.5 w-11.5 rounded-md bg-point" />
      <span className="absolute top-16.5 left-49 h-16 w-11.5 rounded-md bg-illust-gray" />
    </div>
  );
}

function PickIllustration() {
  return (
    <div className="relative h-42.5 w-full overflow-hidden rounded-illust bg-illust-apricot">
      <div className="absolute top-[17.47px] left-17.5 flex h-[123.436px] w-[104.712px] items-center justify-center">
        <span className="h-28 w-22.5 shrink-0 -rotate-8 rounded-illust bg-illust-violet" />
      </div>
      <div className="absolute top-6.5 left-[154.41px] flex h-[123.436px] w-[104.712px] items-center justify-center">
        <span className="h-28 w-22.5 shrink-0 rotate-8 rounded-illust bg-point" />
      </div>
      <span className="absolute top-18 left-36.5 text-body-strong text-fg">VS</span>
    </div>
  );
}

const INSIGHT_BARS = [
  { position: 'top-24 left-20.5 h-10', color: 'bg-primary/40' },
  { position: 'top-20 left-27.5 h-14', color: 'bg-primary/55' },
  { position: 'top-22 left-34.5 h-12', color: 'bg-primary/50' },
  { position: 'top-16.5 left-41.5 h-17.5', color: 'bg-primary/70' },
  { position: 'top-18.5 left-48.5 h-15.5', color: 'bg-primary/70' },
  { position: 'top-12 left-55.5 h-22', color: 'bg-primary' },
] as const;

function InsightIllustration() {
  return (
    <div className="relative h-42.5 w-full overflow-hidden rounded-illust bg-illust-lavender">
      <span className="absolute top-5.5 left-15 h-32 w-50 rounded-xl bg-surface shadow-illust" />
      {INSIGHT_BARS.map((bar) => (
        <span
          key={bar.position}
          className={cx('absolute w-4.5 rounded-bar', bar.position, bar.color)}
        />
      ))}
    </div>
  );
}

interface Step {
  number: string;
  /** 데스크톱 카드 */
  label: string;
  title: string;
  description: string;
  footnote: string;
  illustration: ReactNode;
  /** 모바일 목록(209:2886 등) */
  mobileTitle: string;
  mobileDescription: string;
  mobileBadge: string;
}

const STEPS: readonly Step[] = [
  {
    number: '01',
    label: '01 · 둘러보기',
    title: '미리 만나는 신상품',
    description: '출시 전 상품을 기존 상품과 함께 둘러보고, 마음에 들면 장바구니에 담아 보세요.',
    footnote: '결제 없이 자유롭게',
    illustration: <BrowseIllustration />,
    mobileTitle: '신상품 둘러보기',
    mobileDescription: '결제 없이 담고 가상으로 사 봐요',
    mobileBadge: 'bg-illust-indigo',
  },
  {
    number: '02',
    label: '02 · 고르기',
    title: '취향으로 고르는 월드컵',
    description: '둘 중 더 나왔으면 하는 상품을 골라 주세요. 작은 선택이 큰 신호가 돼요.',
    footnote: '내 취향을 발견하는 재미',
    illustration: <PickIllustration />,
    mobileTitle: '월드컵으로 고르기',
    mobileDescription: '둘 중 더 나왔으면 하는 상품 선택',
    mobileBadge: 'bg-illust-apricot',
  },
  {
    number: '03',
    label: '03 · 반응이 데이터로',
    title: '선택이 만드는 인사이트',
    description: '둘러보기·가상 구매 반응이 이름 없이 모여 기업이 더 나은 상품을 준비해요.',
    footnote: '실제 행동으로 확인하는 수요',
    illustration: <InsightIllustration />,
    mobileTitle: '반응이 데이터로',
    mobileDescription: '이름 없이 모여 다음 상품이 돼요',
    mobileBadge: 'bg-illust-lavender',
  },
];

/** "이렇게 참여해요" 단계 소개(데스크톱 208:2868, 모바일 209:2884). 두 배치의 내용이 달라 각각 그린다. */
export function HowItWorks() {
  return (
    <section
      aria-labelledby="landing-how-title"
      className="mx-auto box-content flex max-w-288 flex-col gap-3 px-4 pt-7 pb-4 xl:gap-7 xl:pt-24 xl:pb-12"
    >
      <div className="flex items-end justify-between">
        <div className="flex flex-col gap-2">
          <p className="text-body-sm-strong text-primary">이렇게 참여해요</p>
          <h2 id="landing-how-title" className="hidden text-display-section text-fg xl:block">
            쇼핑의 즐거움, 출시 전부터.
          </h2>
        </div>
        <p className="hidden text-body-sm text-sub xl:block">
          둘러보고, 고르고, 가상으로 사 보세요.
          <br />그 반응이 기업의 다음 상품이 돼요.
        </p>
      </div>

      <ol className="hidden gap-5 xl:flex">
        {STEPS.map((step) => (
          <li
            key={step.number}
            className="flex min-w-0 flex-1 flex-col gap-3.5 rounded-card border border-line3 bg-surface p-6"
          >
            <p className="text-badge text-primary">{step.label}</p>
            <div aria-hidden="true">{step.illustration}</div>
            <h3 className="text-h3 text-fg">{step.title}</h3>
            <p className="text-body-sm text-sub">{step.description}</p>
            <p className="flex justify-between border-t border-line3 pt-3 text-body-sm-strong">
              <span className="text-fg2">{step.footnote}</span>
              <span aria-hidden="true" className="text-primary">
                ↗
              </span>
            </p>
          </li>
        ))}
      </ol>

      <ol className="flex flex-col gap-3 xl:hidden">
        {STEPS.map((step) => (
          <li
            key={step.number}
            className="flex items-center gap-3 rounded-2xl border border-line3 bg-surface p-3.5"
          >
            <span
              className={cx(
                'flex size-11 shrink-0 items-center justify-center rounded-xl text-body-strong text-primary-ink',
                step.mobileBadge,
              )}
            >
              {step.number}
            </span>
            <span className="flex min-w-0 flex-1 flex-col gap-0.5">
              <span className="text-body-strong text-fg">{step.mobileTitle}</span>
              <span className="text-caption text-sub">{step.mobileDescription}</span>
            </span>
          </li>
        ))}
      </ol>
    </section>
  );
}
