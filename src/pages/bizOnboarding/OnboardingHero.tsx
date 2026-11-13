import { Link } from 'react-router';
import { buttonClassName } from '../../components/ui';
import { cx } from '../../components/ui/classNames';
import { JudgementPill } from '../dashboard/DashboardSummary';
import { HeatCell, MockScale } from './mockParts';
import { SectionLabel } from './SectionLabel';
import {
  BIZ_ENTRY_PATH,
  EXAMPLE_DATA_LABEL,
  HEAT_COLUMNS,
  HEAT_ROWS,
  HERO_FACTS,
  LIVE_MESSAGES,
  SECTION_IDS,
  WEEKLY_BAR_HEIGHTS,
} from './onboardingContent';

/** 모바일 Figma(906:16857)는 데스크톱 리포트 카드(440)를 350으로 줄여 놓았다. */
const REPORT_CARD_WIDTH = 440;
const REPORT_CARD_MOBILE_WIDTH = 350;
/** 실시간 칩 창 한 줄 높이(px). 문구는 이 간격으로 아래에 이어 놓는다. */
const LIVE_MESSAGE_PITCH = 22;

const EXAMPLE_KPIS = [
  { label: '노출', value: '9,860' },
  { label: '상세 조회율', value: '31.4%' },
  { label: '가상 구매', value: '57건' },
] as const;

/** 반응 리포트 예시 카드(Figma layer · 반응 리포트 카드 906:16192). */
function ReportCard() {
  return (
    <div className="flex w-110 flex-col gap-4.5 overflow-hidden rounded-card bg-surface p-6 shadow-report-card">
      <div className="flex items-center justify-between">
        <div className="flex flex-col gap-0.5 whitespace-nowrap">
          <p className="text-h3 text-fg">매콤 닭가슴살 컵밥</p>
          <p className="text-caption text-cap">테스트 14일차 · {EXAMPLE_DATA_LABEL}</p>
        </div>
        <JudgementPill judgement={{ tone: 'positive', label: '출시 권장' }} />
      </div>
      <div className="flex gap-2.5 whitespace-nowrap">
        {EXAMPLE_KPIS.map((kpi) => (
          <div
            key={kpi.label}
            className="flex min-w-0 flex-1 flex-col gap-0.5 rounded-xl bg-sunk px-3.5 py-3"
          >
            <p className="text-caption text-sub">{kpi.label}</p>
            <p className="text-kpi text-fg">{kpi.value}</p>
          </div>
        ))}
      </div>
      <div className="flex h-20 items-end gap-2.5">
        {WEEKLY_BAR_HEIGHTS.map((height, index) => (
          <span
            key={`${index}-${height}`}
            style={{ height }}
            className={cx(
              'min-w-0 flex-1 rounded-sm',
              index === WEEKLY_BAR_HEIGHTS.length - 1 ? 'bg-chart-highlight' : 'bg-chart-main-soft',
            )}
          />
        ))}
      </div>
      <p className="text-caption whitespace-nowrap text-cap">주별 가상 구매 추이</p>
      <div className="h-px bg-line" />
      <div className="flex flex-col gap-2">
        <div className="flex justify-between whitespace-nowrap">
          <p className="text-body-sm-strong text-fg">연령대·성별 상세 조회율</p>
          <p className="text-caption text-cap">{EXAMPLE_DATA_LABEL}</p>
        </div>
        <div className="flex gap-1.5">
          <span className="h-4 w-11" />
          {HEAT_COLUMNS.map((column) => (
            <p key={column} className="flex-1 text-center text-caption text-sub">
              {column}
            </p>
          ))}
        </div>
        {HEAT_ROWS.map((row) => (
          <div key={row.age} className="flex items-center gap-1.5">
            <p className="flex h-5 w-11 text-caption whitespace-nowrap text-fg2">{row.age}</p>
            {row.cells.map((cell, index) => (
              <HeatCell key={HEAT_COLUMNS[index]} {...cell} className="h-11" />
            ))}
          </div>
        ))}
      </div>
    </div>
  );
}

/** 카드에 걸친 AI 인사이트 예시(Figma Insight Card 906:16244). 데스크톱만. */
function FloatingInsightCard() {
  return (
    <div className="absolute top-62.5 left-82.5 hidden w-75 flex-col gap-1.5 rounded-md border border-line bg-surface p-4 text-body-sm drop-shadow-insight-float xl:flex">
      <p className="font-bold text-sub">AI 인사이트 · 가격 반응</p>
      <p className="text-fg">
        7,900~8,900원을 적정하다고 본 응답이 가장 많아요. 30대 남성의 가상 구매 전환이 평균보다
        높아요.
      </p>
    </div>
  );
}

/**
 * "방금 …" 실시간 반응 칩(Figma chip · 실시간 반응 906:16245). 데스크톱만.
 * 창(ticker window)은 한 줄 높이라 첫 문구만 보인다. 나머지 문구는 창 아래에 이어 놓아, 위로 넘기는 모션(ROC-335)을 나중에 붙일 수 있다.
 */
function LiveChip() {
  return (
    <div className="absolute top-0 left-62.5 hidden items-center gap-2 rounded-full bg-surface px-3.5 py-2 shadow-live-chip xl:flex">
      <span aria-hidden="true" className="size-2 rounded-full bg-ok" />
      <div className="relative h-5.5 w-65 overflow-hidden">
        <div className="absolute top-0 left-0 w-65 text-body-sm-strong whitespace-nowrap text-fg">
          {LIVE_MESSAGES.map((message, index) => (
            <p
              key={message}
              className={cx(index > 0 && 'absolute left-0')}
              style={index > 0 ? { top: index * LIVE_MESSAGE_PITCH } : undefined}
            >
              {message}
            </p>
          ))}
        </div>
      </div>
    </div>
  );
}

/**
 * 첫 화면(Figma hero 906:16174, 모바일 hero 906:16865·hero-visual 906:16872).
 * 데스크톱은 왼쪽 글 + 오른쪽 회색 바탕 위 예시 카드 모음, 모바일은 글 아래 회색 띠 위에 예시 카드 하나를 둔다.
 * 데스크톱의 회색 바탕은 안쪽 내용(1152) 가운데에서 40px 왼쪽부터 화면 오른쪽 끝까지다.
 */
export function OnboardingHero() {
  return (
    <section
      aria-labelledby="biz-onboarding-title"
      className="relative bg-surface xl:h-195 xl:overflow-hidden"
    >
      <div className="mx-auto box-content max-w-288 px-5 pt-8 pb-6 xl:px-4 xl:pt-47 xl:pb-0">
        <div className="flex flex-col gap-4 xl:w-125 xl:gap-6">
          <SectionLabel size="sm">출시 전 수요 검증 서비스</SectionLabel>
          <h1
            id="biz-onboarding-title"
            className="text-headline-sm text-fg xl:text-headline-xl xl:whitespace-nowrap"
          >
            출시는 감이 아니라, <br />
            반응으로 정합니다.
          </h1>
          <p className="text-body text-sub xl:text-body-lg">
            <span className="xl:hidden">
              신상품을 가상 쇼핑몰에 먼저 진열하고, 실제 소비자 반응을 리포트로 받아 보세요.
            </span>
            <span className="hidden xl:inline">
              신상품을 가상 쇼핑몰에 먼저 진열하고, 실제 소비자의 조회·담기·가상 구매 반응을 모아
              리포트로 드려요. 만들기 전에 팔릴지 확인하세요.
            </span>
          </p>
          <div className="flex gap-3 xl:pt-2">
            <Link
              to={BIZ_ENTRY_PATH}
              className={buttonClassName({ variant: 'primary', className: 'w-full xl:w-auto' })}
            >
              테스트 상품 등록하기
            </Link>
            <span className="hidden xl:contents">
              <a href={`#${SECTION_IDS.report}`} className={buttonClassName()}>
                리포트 구성 보기 ↓
              </a>
            </span>
          </div>
          <ul className="hidden items-center gap-4 pt-4 xl:flex">
            {HERO_FACTS.map((fact, index) => (
              <li key={fact} className="flex items-center gap-4">
                {index > 0 && <span aria-hidden="true" className="h-3 w-px bg-line2" />}
                <span className="text-body-sm-strong whitespace-nowrap text-cap">{fact}</span>
              </li>
            ))}
          </ul>
        </div>
      </div>

      <div className="flex justify-center bg-sunk px-4 py-7 xl:absolute xl:inset-y-0 xl:right-0 xl:left-[calc(50%-40px)] xl:block xl:p-0">
        {/*
          왼쪽 여백은 1440에서 Figma 값(80)이다. 회색 바탕이 그보다 좁은 1280~1439에서는 AI 인사이트 카드(오른쪽 끝 630)가 화면 밖으로 잘리지 않게 줄어든다.
        */}
        {/* 예시 카드 모음은 장식이라 화면 읽기 프로그램에서 숨긴다. 카드 안의 "예시 데이터" 표기는 눈에 보인다. */}
        <div
          aria-hidden="true"
          className="relative w-full xl:absolute xl:top-17.5 xl:left-[min(5rem,calc(100%-40rem))] xl:size-155"
        >
          <div className="xl:absolute xl:top-12.5 xl:left-0">
            <MockScale designWidth={REPORT_CARD_WIDTH} figmaWidth={REPORT_CARD_MOBILE_WIDTH}>
              <ReportCard />
            </MockScale>
          </div>
          <FloatingInsightCard />
          <LiveChip />
        </div>
      </div>
    </section>
  );
}
