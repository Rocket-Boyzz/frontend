import { useRef, useState } from 'react';
import { cx } from '../../components/ui/classNames';
import { BrowsePanel, OrderPanel, SignInPanel } from './HowPanels';
import { LANDING_CONTAINER } from './landingLayout';
import { SectionLabel } from './SectionLabel';

const PANEL_COUNT = 3;

/**
 * 장면 줄(strip) 왼쪽 시작 여백. 내용 너비(데스크톱 1152)의 왼쪽 끝에 첫 장면이 맞고, 좁은 화면은 20이다.
 * 가로 스크롤 칸이 화면 전체 폭이라 % 기준이 칸 폭이다.
 */
const STRIP_EDGE = 'max(1.25rem, calc((100% - 72rem) / 2))';

function twoDigits(value: number): string {
  return String(value).padStart(2, '0');
}

/** 데스크톱 오른쪽 위 진행 표시(Figma progress 906:6139): 현재 장면 번호 / 03 + 막대 3개. */
function ProgressCounter({ activeIndex }: { activeIndex: number }) {
  return (
    <div aria-hidden="true" className="flex items-center gap-4 max-xl:hidden">
      <p className="w-9 text-black-22">{twoDigits(activeIndex + 1)}</p>
      <p className="text-ticker text-cap">/ {twoDigits(PANEL_COUNT)}</p>
      <div className="flex gap-1.5">
        {Array.from({ length: PANEL_COUNT }, (_, index) => (
          <span key={index} className="h-1 w-16 overflow-hidden bg-sunk2">
            <span className={cx('block h-full bg-fg', index <= activeIndex ? 'w-full' : 'w-px')} />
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
 * 이용 방법 가로 3장면(Figma how 906:6133, 모바일 906:6648). 제목 "시작은 30초면 충분해요." 아래에 장면 3장이 가로로 늘어서고,
 * 정적 화면은 01 장면이 보이고 02 장면이 오른쪽에 살짝 보인다.
 * 장면 줄은 스냅이 걸린 가로 스크롤 칸(region)이다. 키보드로 포커스를 받아 좌우 화살표로 넘길 수 있고, 스크롤하면 진행 표시가 따라간다.
 * 모션(ROC-334)에서 세로 스크롤에 맞춰 줄이 가로로 흐르는 방식으로 바꿀 때 이 칸과 진행 표시를 대신한다.
 */
export function HowSection() {
  const [activeIndex, setActiveIndex] = useState(0);
  const stripRef = useRef<HTMLDivElement>(null);

  function handleScroll() {
    const strip = stripRef.current;
    const panels = strip?.querySelectorAll<HTMLElement>('[data-panel]');
    if (!strip || !panels || panels.length < 2) return;
    // 장면 한 칸 이동 거리 = 장면 너비 + 간격. 레이아웃이 없는 환경(jsdom)에서는 0이라 건너뛴다.
    const step = panels[1].offsetLeft - panels[0].offsetLeft;
    if (step <= 0) return;
    setActiveIndex(Math.min(PANEL_COUNT - 1, Math.max(0, Math.round(strip.scrollLeft / step))));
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
        <ol className="flex w-max gap-3 pe-5 xl:gap-8 xl:pe-16">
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
