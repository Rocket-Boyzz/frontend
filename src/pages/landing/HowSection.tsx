import { useEffect, useRef, useState } from 'react';
import { cx } from '../../components/ui/classNames';
import { playHowSequence } from './howAutoplay';
import { BrowsePanel, OrderPanel, SignInPanel } from './HowPanels';
import { LANDING_CONTAINER } from './landingLayout';
import { SectionLabel } from './SectionLabel';
import { useSeen } from './useSeen';

const PANEL_COUNT = 3;
const REDUCED_MOTION_QUERY = '(prefers-reduced-motion: reduce)';

/**
 * 장면 줄(strip) 왼쪽 시작 여백. 내용 너비(데스크톱 1152)의 왼쪽 끝에 첫 장면이 맞고, 좁은 화면은 20이다.
 * 가로 스크롤 칸이 화면 전체 폭이라 % 기준이 칸 폭이다.
 */
const STRIP_EDGE = 'max(1.25rem, calc((100% - 72rem) / 2))';

function twoDigits(value: number): string {
  return String(value).padStart(2, '0');
}

/** 진행 표시 전환(Figma 906:6141~6151): 장면을 넘기는 시간(700ms)·곡선(ease-in-out)과 같다. 동작 줄이기 설정이면 바로 바뀐다. */
const PROGRESS_TRANSITION = 'duration-700 ease-in-out motion-reduce:transition-none';

/** 숫자 한 칸 높이(rem). Figma counter 906:6140이 28px 칸에 01·02·03을 세로로 쌓고 한 칸씩 올린다. */
const COUNTER_ROW_REM = 1.75;

/**
 * 데스크톱 오른쪽 위 진행 표시(Figma progress 906:6139): 현재 장면 번호 / 03 + 막대 3개.
 * 모션(ROC-334): 장면을 넘길 때 번호가 한 칸 올라가고 다음 막대가 채워진다. 번호는 01·02·03을 세로로 쌓아 두고 창에서 한 칸씩 올려 보인다.
 */
function ProgressCounter({ activeIndex }: { activeIndex: number }) {
  return (
    <div aria-hidden="true" className="flex items-center gap-4 max-xl:hidden">
      <div className="h-7 w-9 overflow-hidden text-black-22">
        <div
          data-counter=""
          style={{ translate: `0 ${-activeIndex * COUNTER_ROW_REM}rem` }}
          className={cx('transition-[translate]', PROGRESS_TRANSITION)}
        >
          {Array.from({ length: PANEL_COUNT }, (_, index) => (
            <p key={index} className="flex h-7 items-center">
              {twoDigits(index + 1)}
            </p>
          ))}
        </div>
      </div>
      <p className="text-ticker text-cap">/ {twoDigits(PANEL_COUNT)}</p>
      <div className="flex gap-1.5">
        {Array.from({ length: PANEL_COUNT }, (_, index) => (
          <span key={index} className="h-1 w-16 overflow-hidden bg-sunk2">
            <span
              className={cx(
                'block h-full bg-fg transition-[width]',
                PROGRESS_TRANSITION,
                index <= activeIndex ? 'w-full' : 'w-px',
              )}
            />
          </span>
        ))}
      </div>
    </div>
  );
}

/** 모바일 아래쪽 점 표시(Figma 906:6682): 지금 장면은 길쭉한 점이다. */
function ProgressDots({ activeIndex }: { activeIndex: number }) {
  return (
    <div aria-hidden="true" className="flex gap-1.5 xl:hidden">
      {Array.from({ length: PANEL_COUNT }, (_, index) => (
        <span
          key={index}
          className={cx('h-1.5 rounded-full', index === activeIndex ? 'w-6 bg-fg' : 'w-2 bg-sunk2')}
        />
      ))}
    </div>
  );
}

/**
 * 장면 줄의 스크롤 위치에서 가장 가까운 장면 번호(0부터). 장면 한 칸 이동 거리 = 장면 너비 + 간격이다.
 * 레이아웃이 없는 환경(jsdom)에서는 거리가 0이라 null을 돌려준다.
 */
function indexFromScroll(strip: HTMLElement): number | null {
  const panels = strip.querySelectorAll<HTMLElement>('[data-panel]');
  if (panels.length < 2) return null;
  const step = panels[1].offsetLeft - panels[0].offsetLeft;
  if (step <= 0) return null;
  return Math.min(PANEL_COUNT - 1, Math.max(0, Math.round(strip.scrollLeft / step)));
}

/**
 * 이용 방법 가로 3장면(Figma how 906:6133, 모바일 906:6648). 제목 "시작은 30초면 충분해요." 아래에 장면 3장이 가로로 늘어서고,
 * 정적 화면은 01 장면이 보이고 02 장면이 오른쪽에 살짝 보인다.
 * 장면 줄은 스냅이 걸린 가로 스크롤 칸(region)이다. 키보드로 포커스를 받아 좌우 화살표로 넘길 수 있고, 스크롤하면 진행 표시가 따라간다.
 * 모션(ROC-334): 장면 줄이 절반 이상 화면에 들어오면 한 번, 잠깐 뒤 01 → 02(700ms) → 02에 1700ms 머문 뒤 → 03으로 저절로 넘어가고 진행 표시가 같이 움직인다(Figma 906:6152).
 * 사용자가 휠·터치·키보드로 직접 넘기기 시작하면 저절로 넘기는 것을 멈추고, 동작 줄이기 설정이면 처음부터 하지 않는다(01 장면 그대로, 직접 넘겨서 본다).
 * 마지막 장면(03)이 맨 앞에 올 수 있게 줄 끝에 여백을 둔다(Figma strip이 -2064까지 움직인다). 정적 화면에는 보이지 않는 자리다.
 */
export function HowSection() {
  const [activeIndex, setActiveIndex] = useState(0);
  const isAutoplayingRef = useRef(false);
  const [stripRef, isStripSeen] = useSeen<HTMLDivElement>(0.5);

  useEffect(() => {
    const strip = stripRef.current;
    if (!isStripSeen || !strip) return;
    if (
      typeof window.matchMedia === 'function' &&
      window.matchMedia(REDUCED_MOTION_QUERY).matches
    ) {
      return;
    }
    // 이미 직접 넘겨 둔 상태면 끼어들지 않는다.
    if (strip.scrollLeft > 0) return;

    isAutoplayingRef.current = true;
    const stop = playHowSequence(strip, {
      onIndexChange: setActiveIndex,
      onFinish: () => {
        isAutoplayingRef.current = false;
        // 넘김 중에는 진행 표시를 넘김 시작에 맞춰 먼저 움직였다. 끝났거나 중간에 멈췄으면 실제 스크롤 위치로 다시 맞춘다.
        const index = indexFromScroll(strip);
        if (index !== null) setActiveIndex(index);
      },
    });
    // 사용자가 직접 넘기기 시작하면 멈춘다.
    const interruptions = ['wheel', 'touchstart', 'pointerdown', 'keydown'] as const;
    for (const type of interruptions) strip.addEventListener(type, stop, { passive: true });
    return () => {
      for (const type of interruptions) strip.removeEventListener(type, stop);
      stop();
    };
  }, [isStripSeen, stripRef]);

  function handleScroll() {
    // 저절로 넘기는 동안은 진행 표시를 넘김 시작에 맞춰 먼저 움직이므로 스크롤 위치로 덮어쓰지 않는다.
    if (isAutoplayingRef.current) return;
    const strip = stripRef.current;
    const index = strip && indexFromScroll(strip);
    if (typeof index === 'number') setActiveIndex(index);
  }

  return (
    <section aria-labelledby="landing-how-title" className="bg-surface text-fg">
      <div className={LANDING_CONTAINER}>
        <div className="flex items-end justify-between gap-6 pt-16 xl:pt-35">
          <div className="flex flex-col items-start gap-3.5 xl:gap-6">
            <SectionLabel>이용 방법</SectionLabel>
            <h2
              id="landing-how-title"
              className="text-black-30 xl:text-headline-xl xl:whitespace-nowrap"
            >
              시작은
              <br className="xl:hidden" />
              <span className="max-xl:hidden"> </span>30초면 충분해요.
            </h2>
          </div>
          <ProgressCounter activeIndex={activeIndex} />
        </div>
      </div>
      <div
        ref={stripRef}
        role="region"
        aria-label="이용 방법 3장면(좌우로 넘겨 보세요)"
        tabIndex={0}
        onScroll={handleScroll}
        style={{ paddingInlineStart: STRIP_EDGE, scrollPaddingInlineStart: STRIP_EDGE }}
        className={cx(
          'mt-7.5 snap-x snap-mandatory overflow-x-auto overscroll-x-contain scrollbar-none xl:mt-19.5',
          'rounded-xs focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-primary',
        )}
      >
        <ol className="flex w-max gap-3 pe-[calc(100%-19.375rem)] xl:gap-8 xl:pe-[calc(100%-62.5rem)]">
          <SignInPanel />
          <BrowsePanel />
          <OrderPanel />
        </ol>
      </div>
      <div className={cx(LANDING_CONTAINER, 'pt-6 pb-7.5 xl:pt-0 xl:pb-12.5')}>
        <ProgressDots activeIndex={activeIndex} />
      </div>
    </section>
  );
}
