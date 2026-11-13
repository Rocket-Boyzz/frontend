import { cx } from '../../components/ui/classNames';
import { LANDING_CONTAINER } from './landingLayout';
import { SectionLabel } from './SectionLabel';

/** 가계부 예시 값. 실제 사용자 수치가 아니다. 화면에는 예시라고 표기하지 않고 sr-only 문구로만 안내한다(2026-11-14 사용자 결정). */
const LEDGER_EXAMPLE = {
  month: '11월 가계부',
  streakLabel: '무지출 14일째',
  streakDays: 14,
  stats: [
    { label: '가상 쇼핑', value: '9번' },
    { label: '담은 상품', value: '31개' },
    { label: '실제 지출', value: '₩0' },
  ],
  savedLabel: '이번 달 아낀 돈',
  savedAmount: '₩312,400',
} as const;

const STREAK_DAYS = Array.from({ length: LEDGER_EXAMPLE.streakDays }, (_, index) => index + 1);

/**
 * 무지출 도장 한 칸(Figma day N). 날짜 숫자 아래에 살짝 기운 동그란 도장이 찍혀 있다.
 * 마지막 날(14일)은 살구색으로 채운 도장이고 조금 더 기운다(14도, 나머지 12도). 모션(ROC-334)이 이 도장을 찍는다.
 */
function DayCell({ day, isLast }: { day: number; isLast: boolean }) {
  return (
    <li data-day={day} className="relative h-12 xl:h-16">
      <span className="absolute top-0 left-px text-day text-cap xl:left-0.5 xl:text-micro xl:font-medium">
        {day}
      </span>
      <span
        data-stamp=""
        className={cx(
          'absolute flex items-center justify-center rounded-full border-point-ink',
          'top-3.75 -left-px size-8.5 border-[1.5px] text-stamp-sm xl:top-5 xl:left-px xl:size-11',
          // 14일 도장은 살구색으로 채워 글자가 어두운 색(text-fg)이고, 14도로 더 기울며 테두리와 글자가 조금 더 굵고 크다.
          // 글자 색·크기·테두리 두께는 두 경우가 겹치지 않게 갈라 둔다(같은 속성 클래스를 함께 붙이면 CSS 순서로 이긴다).
          isLast
            ? 'rotate-14 bg-point text-fg xl:border-[2.5px] xl:text-stamp-lg'
            : 'rotate-12 text-point-ink xl:border-2 xl:text-stamp',
        )}
      >
        무지출
      </span>
    </li>
  );
}

/**
 * 짠테크 가계부(Figma ledger 906:6047, 모바일 906:6574). 연보라 바탕, 왼쪽 제목·설명, 오른쪽 예시 가계부 카드.
 * 카드는 예시다. 수치(무지출 14일째·9번·31개·₩312,400)는 실제 사용자 값이 아니라 화면 예시이고, 화면 읽기 프로그램에는 "예시 데이터" 문구로 알린다(Figma에 없는 눈에 보이는 예시 표기는 두지 않기로 2026-11-14에 사용자가 결정했다).
 * 통계 3칸은 데스크톱에만 있고 모바일 프레임에는 없다. 모션(ROC-334): 도장이 차례로 찍히고 아낀 돈 숫자가 올라간다. 정적 화면은 도장이 모두 찍히고 ₩312,400이 보이는 최종 모습이다.
 */
export function LedgerSection() {
  return (
    <section aria-labelledby="landing-ledger-title" className="bg-tint text-fg">
      <div className={LANDING_CONTAINER}>
        <div className="flex flex-col items-start gap-5 py-18 xl:flex-row xl:items-center xl:gap-24 xl:py-40">
          <div className="flex min-w-0 flex-col items-start gap-5 xl:flex-1 xl:gap-6">
            <SectionLabel>짠테크 가계부</SectionLabel>
            <h2
              id="landing-ledger-title"
              className="text-black-30 whitespace-nowrap xl:text-headline-xl"
            >
              만족감은 챙기고,
              <br />
              지출은 0원.
            </h2>
            <p className="text-copy-sm whitespace-nowrap text-fg2 xl:text-copy-lg">
              무지출 챌린지 중이어도 괜찮아요.
              <br />
              여기서 지른 건 가계부에 안 남아요.
            </p>
          </div>

          <div
            role="group"
            aria-label="11월 가계부 예시"
            className="flex w-full flex-col gap-4.5 bg-surface px-4.5 py-5.5 xl:w-125 xl:shrink-0 xl:gap-6 xl:p-8"
          >
            <p className="sr-only">예시 데이터예요. 실제 사용자의 수치가 아니에요.</p>
            <div className="flex items-center justify-between">
              <p className="text-panel xl:text-h3">{LEDGER_EXAMPLE.month}</p>
              <p className="rounded-full bg-ok-tint px-2.5 py-1 text-badge text-ok xl:px-3 xl:py-1.5 xl:text-body-sm-strong">
                {LEDGER_EXAMPLE.streakLabel}
              </p>
            </div>
            <ol className="grid grid-cols-7 gap-x-1 gap-y-4.5 xl:gap-x-2 xl:gap-y-2">
              {STREAK_DAYS.map((day) => (
                <DayCell key={day} day={day} isLast={day === LEDGER_EXAMPLE.streakDays} />
              ))}
            </ol>
            <dl className="flex border-t border-line pt-5 max-xl:hidden">
              {LEDGER_EXAMPLE.stats.map((stat) => (
                <div key={stat.label} className="flex min-w-0 flex-1 flex-col gap-1">
                  <dt className="text-body-sm font-medium text-sub">{stat.label}</dt>
                  <dd className="text-black-22 text-fg">{stat.value}</dd>
                </div>
              ))}
            </dl>
            <div className="flex items-center justify-between bg-ok-tint p-3.5 text-ok xl:p-5">
              <p className="text-body-sm-strong xl:text-copy-md xl:font-bold">
                {LEDGER_EXAMPLE.savedLabel}
              </p>
              <p
                data-odometer=""
                className="flex h-10 w-37.5 items-center justify-end overflow-hidden text-headline-xs leading-[1.4] xl:h-14 xl:w-60 xl:text-black-40"
              >
                {LEDGER_EXAMPLE.savedAmount}
              </p>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
