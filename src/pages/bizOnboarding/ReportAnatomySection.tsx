import type { ReactNode } from 'react';
import { cx } from '../../components/ui/classNames';
import { TagBadge } from '../biz/AnalysisBadges';
import { JudgementPill } from '../dashboard/DashboardSummary';
import { HeatCell } from './mockParts';
import { motion } from './motion';
import { HEAT_ROWS, PRICE_SPLIT, REPORT_PARTS, SECTION_IDS } from './onboardingContent';
import { Reveal } from './Reveal';
import { SectionLabel } from './SectionLabel';

/*
 * 리포트 구성 모션(ROC-335, Figma 906:16158 타임라인 13.2초 구간 · 구역이 화면에 들어온 때부터 잰 지연).
 * 카드 ①~④가 200ms 간격으로 500ms 동안 30px 떠오르고, 번호 표시는 카드가 다 보인 뒤(500ms 뒤)
 * 350ms 동안 0에서 살짝 넘치며 커진다. 가격 막대 셋은 800·950·1100ms에 500ms 동안 차오른다.
 */
const PART_CARD_STAGGER = 200;
const PART_CARD_RISE = { duration: 500, y: 30 } as const;
const MARKER_DELAY_AFTER_CARD = 500;
const PRICE_BAR_DELAYS = [800, 950, 1100] as const;

/** 카드 모서리에 걸친 번호 표시(Figma marker 906:16420). 어두운 띠와 같은 색 테두리로 카드에서 떠 보인다. */
function Marker({ number, delay }: { number: number; delay: number }) {
  const pop = motion('marker', { delay, scale: 0 });
  return (
    <span
      aria-hidden="true"
      className={cx(
        'absolute -top-2.5 -left-2.5 flex size-7.5 items-center justify-center rounded-full border-3 border-navy-950 bg-primary text-badge text-on-ink',
        pop.className,
      )}
      style={pop.style}
    >
      {number}
    </span>
  );
}

function PartCard({ number, children }: { number: number; children: ReactNode }) {
  const cardDelay = (number - 1) * PART_CARD_STAGGER;
  const rise = motion('rise', { ...PART_CARD_RISE, delay: cardDelay });
  return (
    <div
      className={cx(
        'relative flex min-w-0 flex-col gap-3 rounded-panel bg-surface p-5.5 xl:flex-1',
        rise.className,
      )}
      style={rise.style}
    >
      <Marker number={number} delay={cardDelay + MARKER_DELAY_AFTER_CARD} />
      {children}
    </div>
  );
}

const PRICE_BAR_CLASS = ['bg-chart-main-soft', 'bg-primary', 'bg-point'] as const;

/** 오른쪽 예시 카드 2×2(Figma report parts 906:16417). 모바일은 한 줄에 하나씩 쌓는다. 장식이라 화면 읽기 프로그램에서 숨긴다. */
function ReportPartCards() {
  const heatRows = HEAT_ROWS.slice(0, 2);
  return (
    <div
      aria-hidden="true"
      className="flex flex-col gap-3 select-none xl:min-w-0 xl:flex-1 xl:gap-4"
    >
      <div className="flex flex-col gap-3 xl:flex-row xl:gap-4">
        <PartCard number={1}>
          <div className="flex items-center justify-between">
            <p className="text-body-sm-strong whitespace-nowrap text-sub">출시 판단</p>
            <JudgementPill judgement={{ tone: 'positive', label: '출시 권장' }} />
          </div>
          <div className="flex gap-5 whitespace-nowrap">
            <div className="flex flex-col gap-0.5">
              <p className="text-caption text-sub">상세 조회율</p>
              <p className="text-kpi-black text-fg">31.4%</p>
            </div>
            <div className="flex flex-col gap-0.5">
              <p className="text-caption text-sub">가상 구매</p>
              <p className="text-kpi-black text-fg">57건</p>
            </div>
          </div>
        </PartCard>
        <PartCard number={2}>
          <p className="text-body-sm-strong whitespace-nowrap text-sub">연령대·성별 상세 조회율</p>
          {heatRows.map((row) => (
            <div key={row.age} className="flex items-center gap-1.5">
              <p className="flex h-5 w-9 text-caption whitespace-nowrap text-fg2">{row.age}</p>
              {row.cells.map((cell, index) => (
                /* Figma는 표본 수 줄을 빈 글자(" ")로 비워 두어, 비율이 칸 가운데가 아니라 위쪽에 놓인다. 같은 높이를 남기려고 줄바꿈 없는 공백을 넣는다. */
                <HeatCell
                  key={index}
                  level={cell.level}
                  rate={cell.rate}
                  n={'\u00a0'}
                  className="h-10"
                />
              ))}
            </div>
          ))}
        </PartCard>
      </div>
      <div className="flex flex-col gap-3 xl:flex-row xl:gap-4">
        <PartCard number={3}>
          <p className="text-body-sm-strong text-sub xl:whitespace-nowrap">
            적정하다는 응답이 가장 많은 가격
          </p>
          <p className="text-price-black whitespace-nowrap text-fg">7,900~8,900원</p>
          <div className="flex gap-0.5">
            {PRICE_SPLIT.map((part, index) => {
              const grow = motion('barW', { delay: PRICE_BAR_DELAYS[index] });
              return (
                <span
                  key={part.label}
                  // 비율만 의미 있다. 합이 1이라 막대가 너비를 가득 채우고, 모션은 flex-grow를 거의 0에서 이 값까지 키워 너비가 자란다.
                  style={{ flexGrow: part.percent / 100, ...grow.style }}
                  className={cx(
                    'h-2.5 flex-shrink-0 basis-0',
                    PRICE_BAR_CLASS[index],
                    grow.className,
                  )}
                />
              );
            })}
          </div>
          <p className="flex gap-3 text-caption whitespace-nowrap text-sub">
            {PRICE_SPLIT.map((part) => (
              <span key={part.label}>
                {part.label} {part.percent}%
              </span>
            ))}
          </p>
        </PartCard>
        <PartCard number={4}>
          <div className="flex items-center gap-2">
            <p className="text-body-sm-strong whitespace-nowrap text-sub">AI 제안</p>
            <TagBadge kind="suggest">제안</TagBadge>
          </div>
          <p className="text-body-strong text-fg2">
            30대 남성 반응이 가장 높아요. 이 고객층에 맞춰 1인분 구성과 8,900원 가격으로 출시를
            검토해 보세요.
          </p>
          <ul className="flex gap-1.5">
            {['근거: 상세 조회율 34.2%', '가격 응답 58%'].map((basis) => (
              <li
                key={basis}
                className="rounded-full bg-sunk px-2 py-0.75 text-caption whitespace-nowrap text-fg2"
              >
                {basis}
              </li>
            ))}
          </ul>
        </PartCard>
      </div>
    </div>
  );
}

/** 리포트 구성(Figma anatomy · 리포트 해부 906:16386, 모바일 anatomy). "리포트" 앵커의 도착 구역이다. */
export function ReportAnatomySection() {
  return (
    <section
      id={SECTION_IDS.report}
      aria-labelledby="biz-report-title"
      className="mx-auto box-content max-w-288 px-4 pt-12 xl:pt-28"
    >
      <Reveal className="flex flex-col gap-3.5 rounded-3xl bg-navy-950 px-5 py-7 xl:flex-row xl:items-center xl:gap-14 xl:rounded-4xl xl:p-16">
        <div className="flex flex-col gap-3.5 xl:w-95 xl:gap-5 xl:pb-16">
          <SectionLabel className="text-on-ink">리포트</SectionLabel>
          <h2
            id="biz-report-title"
            className="text-headline-xs whitespace-nowrap text-on-ink xl:text-headline-md"
          >
            숫자만 주지 않고, <br />
            근거와 다음 행동까지
          </h2>
          <ol className="flex flex-col gap-3.5 text-on-ink xl:gap-5">
            {REPORT_PARTS.map((part, index) => (
              <li key={part.title} className="flex items-center gap-2.5 xl:items-start xl:gap-3.5">
                <span
                  aria-hidden="true"
                  className="flex size-5.5 shrink-0 items-center justify-center rounded-full bg-primary text-badge xl:size-6.5"
                >
                  {index + 1}
                </span>
                <div className="flex min-w-0 flex-1 flex-col gap-0.5">
                  <p className="text-body-strong">
                    <span className="xl:hidden">{part.mobileTitle}</span>
                    <span className="hidden xl:inline">{part.title}</span>
                  </p>
                  {/* 설명은 제목보다 흐리다. Figma 시안의 값은 on-ink 65% 투명도다(모바일 Figma에는 설명이 없다). */}
                  <p className="hidden text-body-sm text-on-ink/65 xl:block">{part.description}</p>
                </div>
              </li>
            ))}
          </ol>
        </div>
        <ReportPartCards />
      </Reveal>
    </section>
  );
}
