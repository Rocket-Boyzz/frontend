import { useState } from 'react';
import { Link } from 'react-router';
import eyebrowDot7 from '../../assets/landing/eyebrow-dot-7.svg';
import eyebrowDot8 from '../../assets/landing/eyebrow-dot-8.svg';
import glowApricot from '../../assets/landing/hero-glow-apricot.svg';
import glowIndigo from '../../assets/landing/hero-glow-indigo.svg';
import glowPrimary from '../../assets/landing/hero-glow-primary.svg';
import { ReactionMockCard } from '../../components/brand/ReactionMockCard';
import { buttonClassName, Logo, Toast } from '../../components/ui';
import { cx, FOCUS_RING } from '../../components/ui/classNames';
import { ROUTES } from '../../routes/paths';
import { HowItWorks } from './HowItWorks';

/** Figma SCR-001 로그아웃 후(201:3913) Toast 문구. */
export const LANDING_LOGGED_OUT_MESSAGE = '로그아웃했어요 · 다음에 또 만나요';

/*
 * Toast 위치. 데스크톱(201:3795)은 아래 48px, 모바일(201:3923)은 하단 고정 버튼(높이 81) 위로 아래 100px.
 * 공통 Toast 기본값(48px)은 데스크톱 값과 같고, 모바일은 이 화면의 하단 고정 버튼 때문에 달라 화면에서 지정한다.
 */
const LANDING_TOAST_PLACEMENT = 'inset-x-4 bottom-25 xl:bottom-12';

/** 1280px 이상 데스크톱 배치(1440 프레임의 내용 너비 1152 + 좌우 여백). 그보다 좁으면 모바일 390 배치를 쓴다. */
const CONTAINER = 'mx-auto box-content max-w-288 px-4';

const NAV_LINK = cx(
  'rounded-xs text-body-sm-strong whitespace-nowrap text-fg2 hover:text-fg',
  FOCUS_RING,
);

export interface LandingPageProps {
  /** 로그아웃 직후 진입이면 true. "로그아웃했어요" Toast를 띄운다(201:3795·201:3923). 로그아웃 처리는 ROC-30. */
  showLoggedOutToast?: boolean;
}

function PublicHeader() {
  return (
    <header className={cx(CONTAINER, 'flex items-center justify-between py-3.5 xl:py-4.5')}>
      <Logo variant="horizontal" className="h-7.5 w-27.5 xl:h-9 xl:w-33" />
      <nav aria-label="처음 화면 메뉴" className="flex items-center gap-6">
        {/* 신상 월드컵은 이동할 화면이 정해지지 않아(화면 흐름도에 없음) 글자만 둔다. */}
        <span className="hidden text-body-sm-strong whitespace-nowrap text-fg2 xl:inline">
          신상 월드컵
        </span>
        <Link to={ROUTES.bizLogin.path} className={cx(NAV_LINK, 'hidden xl:inline')}>
          기업용 서비스
        </Link>
        <Link to={ROUTES.consumerLogin.path} className={NAV_LINK}>
          로그인
        </Link>
        <Link
          to={ROUTES.consumerLogin.path}
          className={buttonClassName({
            variant: 'primary',
            size: 'sm',
            className: 'hidden xl:inline-flex',
          })}
        >
          시작하기
        </Link>
      </nav>
    </header>
  );
}

const HERO_POINTS_DESKTOP = ['✓ 실제 결제 0원', '✓ 30초면 시작', '✓ 이름 없이 통계로만'];
const HERO_POINTS_MOBILE = ['✓ 결제 0원', '✓ 30초면 시작', '✓ 이름 없이 통계로만'];

/** hero(208:2843, 모바일 209:2871). 데스크톱은 500 높이에 요소를 겹쳐 배치하고, 모바일은 세로로 쌓는다. */
function Hero() {
  return (
    <div className={cx(CONTAINER, 'pt-1 xl:pt-2')}>
      <section
        aria-labelledby="landing-hero-title"
        className={cx(
          'relative flex flex-col gap-4 overflow-hidden rounded-3xl px-5.5 py-7',
          'bg-linear-139 from-hero-from from-14% via-hero-via via-57% to-hero-to to-86%',
          'xl:block xl:h-125 xl:rounded-hero xl:p-0 xl:shadow-hero',
          'xl:bg-linear-146 xl:from-7% xl:via-46% xl:to-79%',
        )}
      >
        {/* 흐린 빛(데스크톱). SVG 원본 크기(블러 여백 포함)대로 Figma 위치에서 블러 여백만큼 당겨 놓는다. */}
        <div aria-hidden="true" className="hidden xl:block">
          <img
            src={glowIndigo}
            alt=""
            width={540}
            height={540}
            className="absolute -top-42.5 left-167.5 max-w-none"
          />
          <img
            src={glowApricot}
            alt=""
            width={460}
            height={460}
            className="absolute top-47.5 left-217.5 max-w-none"
          />
          <img
            src={glowPrimary}
            alt=""
            width={400}
            height={400}
            className="absolute top-67.5 -left-37.5 max-w-none"
          />
        </div>

        <div className="contents xl:absolute xl:top-16 xl:left-16 xl:flex xl:flex-col xl:gap-5">
          <p className="flex items-center gap-1.5 self-start rounded-full bg-on-ink/10 py-1.25 pr-2.5 pl-2 text-caption text-on-ink xl:gap-2 xl:py-1.5 xl:pr-3 xl:pl-2.5 xl:text-body-sm-strong">
            <img src={eyebrowDot7} alt="" width={7} height={7} className="xl:hidden" />
            <img src={eyebrowDot8} alt="" width={8} height={8} className="hidden xl:block" />
            출시 전, 먼저 만나보는 쇼핑
          </p>
          <h1
            id="landing-hero-title"
            className="text-display-title whitespace-nowrap text-on-ink xl:text-display-hero"
          >
            내일의 신상품을
            <br />
            오늘, <span className="text-point">먼저 고르다.</span>
          </h1>
          <p className="text-body-sm text-hero-sub xl:text-body-lg xl:whitespace-nowrap">
            아직 세상에 없는 상품을 먼저 만나고, 담고, 골라 보세요.
            <span className="hidden xl:inline">
              <br />
              당신의 선택이 내일의 상품을 만듭니다.
            </span>
          </p>
          <div className="hidden gap-3 xl:flex">
            <Link to={ROUTES.consumerLogin.path} className={buttonClassName({ variant: 'point' })}>
              가상 쇼핑 시작하기
            </Link>
            <Link
              to={ROUTES.bizLogin.path}
              className={cx(
                'flex items-center rounded-md border border-on-ink/30 bg-on-ink/8 px-5 py-3 text-body-strong whitespace-nowrap text-on-ink hover:state-dim',
                FOCUS_RING,
              )}
            >
              기업용 서비스 →
            </Link>
          </div>
          {/* 모바일은 이 자리 앞에 로고 그림이 온다(아래 order). */}
          <ul className="order-last flex flex-wrap gap-x-2.5 gap-y-1.5 text-caption text-hero-sub xl:order-none xl:flex-nowrap xl:gap-4.5 xl:text-body-sm-strong">
            {HERO_POINTS_DESKTOP.map((point, index) => (
              <li key={point}>
                <span className="xl:hidden">{HERO_POINTS_MOBILE[index]}</span>
                <span className="hidden xl:inline">{point}</span>
              </li>
            ))}
          </ul>
        </div>

        {/* 로고 그림(모바일 210:2888): 흰 받침을 6도 기울인다. */}
        <div aria-hidden="true" className="flex justify-center py-2 xl:hidden">
          <div className="flex size-33 items-center justify-center">
            <span className="flex rotate-6 rounded-hero bg-surface p-4.5">
              <Logo variant="symbol" alt="" className="size-21" />
            </span>
          </div>
        </div>

        {/* 로고 그림(데스크톱 210:2881): 유리판 300 + 흰 받침 196 + 심볼 132, 6도 기울임. */}
        <div
          aria-hidden="true"
          className="absolute top-24 left-[728.64px] hidden size-[329.715px] items-center justify-center xl:flex"
        >
          <div className="relative size-75 shrink-0 rotate-6 overflow-hidden rounded-art border-emphasis border-on-ink/30 bg-on-ink/10 backdrop-blur-md">
            <span className="absolute top-[50.5px] left-[50.5px] size-49 overflow-hidden rounded-plate bg-surface shadow-plate">
              <Logo variant="symbol" alt="" className="absolute top-8 left-8 size-33" />
            </span>
          </div>
        </div>
        <div aria-hidden="true" className="hidden text-h2 text-on-ink xl:block">
          <span className="absolute top-22.5 left-270">✦</span>
          <span className="absolute top-90 left-182.5">✧</span>
          <span className="absolute top-92.5 left-272.5">✦</span>
        </div>
        <p
          aria-hidden="true"
          className="absolute top-113 left-16 hidden text-badge whitespace-nowrap text-hero-index xl:block"
        >
          01 / DISCOVER TOMORROW
        </p>
      </section>
    </div>
  );
}

const TRUST_ITEMS = [
  { icon: '₩', title: '실제 결제는 0원', description: '가상 결제라 돈이 나가지 않아요' },
  { icon: '👤', title: '연령대·성별만 받아요', description: '이름·연락처는 받지 않아요' },
  { icon: '📊', title: '이름 없이 통계로만', description: '기업은 집계 결과만 봐요' },
] as const;

/** 안심 안내 띠(208:2915). 데스크톱만. */
function TrustStrip() {
  return (
    <div className={cx(CONTAINER, 'hidden pt-6 pb-2 xl:block')}>
      <ul className="flex items-center justify-between rounded-2xl bg-sunk px-7 py-5">
        {TRUST_ITEMS.map((item) => (
          <li key={item.title} className="flex min-w-0 flex-1 items-center gap-3">
            <span
              aria-hidden="true"
              className="flex size-10 shrink-0 items-center justify-center rounded-full bg-surface text-body-strong text-primary"
            >
              {item.icon}
            </span>
            <span className="flex flex-col gap-0.5">
              <span className="text-body-strong text-fg">{item.title}</span>
              <span className="text-caption text-sub">{item.description}</span>
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}

const BIZ_PROCESS = ['상품 페이지 초안', '운영자 검토·진열', '반응 리포트'];

const MOBILE_KPIS = [
  { label: '노출', value: '986' },
  { label: '상세 조회율', value: '31.4%' },
  { label: '가상 구매', value: '57건' },
] as const;

const BIZ_LOGIN_TEXT_LINK = cx(
  'rounded-xs text-body-strong whitespace-nowrap text-tint2 hover:text-on-ink',
  FOCUS_RING,
);

/** 기업 소개 띠(데스크톱 208:3028, 모바일 209:2951). 두 배치의 내용이 달라 각각 그린다. */
function BusinessBand() {
  return (
    <>
      <section
        aria-labelledby="landing-biz-title"
        className={cx(CONTAINER, 'hidden pt-6 pb-18 xl:block')}
      >
        <div className="relative flex items-center gap-12 overflow-hidden rounded-hero bg-ink p-14">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute top-12 right-0 bottom-0 left-12 grid-lines"
          />
          <div className="relative flex min-w-0 flex-1 flex-col gap-5">
            <p className="text-badge tracking-eyebrow whitespace-pre text-tint2">
              {'FOR BUSINESS  ·  출시 전 수요 검증'}
            </p>
            <h2
              id="landing-biz-title"
              className="text-display-section whitespace-nowrap text-on-ink"
            >
              기업이라면,
              <br />
              출시 전에 반응부터 확인하세요
            </h2>
            <p className="text-body-lg text-on-ink opacity-72">
              아이디어 한 줄로 상품 페이지를 만들고, 운영자 승인 뒤 장보기에 진열해요. 연령대·성별
              반응과 AI 인사이트로 출시를 판단하세요.
            </p>
            <ol className="flex gap-2.5">
              {BIZ_PROCESS.map((label, index) => (
                <li
                  key={label}
                  className="flex min-w-0 flex-1 flex-col gap-1 border-t border-on-ink/20 pt-3"
                >
                  <span className="text-badge text-tint2">
                    {String(index + 1).padStart(2, '0')}
                  </span>
                  <span className="text-body-sm text-on-ink opacity-85">{label}</span>
                </li>
              ))}
            </ol>
            <div className="flex items-center gap-4">
              <Link to={ROUTES.bizLogin.path} className={buttonClassName({ variant: 'primary' })}>
                기업 서비스 시작하기
              </Link>
              <Link to={ROUTES.bizLogin.path} className={BIZ_LOGIN_TEXT_LINK}>
                이미 회원이에요 · 기업 로그인 ›
              </Link>
            </div>
          </div>
          <ReactionMockCard
            className="relative w-110 shrink-0 self-stretch"
            productName="매콤 닭가슴살 컵밥"
            summary="테스트 2주차 · 30대 남성 반응 높음"
            kpis={[
              { label: '노출', value: '986' },
              { label: '상세 조회율', value: '31.4%' },
              { label: '가상 구매', value: '57건' },
            ]}
          />
        </div>
      </section>

      <section aria-labelledby="landing-biz-title-mobile" className="px-4 pt-4 pb-6 xl:hidden">
        <div className="flex flex-col gap-3.5 rounded-card bg-ink p-6">
          <p className="text-badge tracking-eyebrow text-tint2">FOR BUSINESS</p>
          <h2 id="landing-biz-title-mobile" className="text-h1 text-on-ink">
            기업이라면,
            <br />
            출시 전에 반응부터
          </h2>
          <p className="text-body-sm text-on-ink opacity-75">
            상품 페이지 초안 → 운영자 검토·진열 → 반응 리포트
          </p>
          <ul aria-label="예시 데이터" className="flex gap-2 text-on-ink">
            {MOBILE_KPIS.map((kpi) => (
              <li
                key={kpi.label}
                className="flex min-w-0 flex-1 flex-col gap-0.5 rounded-tile bg-on-ink/8 p-2.5"
              >
                <span className="text-caption opacity-70">{kpi.label}</span>
                <span className="text-h3">{kpi.value}</span>
              </li>
            ))}
          </ul>
          <p className="text-caption text-on-ink opacity-45">예시 데이터</p>
          <Link
            to={ROUTES.bizLogin.path}
            className={buttonClassName({ variant: 'primary', className: 'w-full' })}
          >
            기업 서비스 시작하기
          </Link>
        </div>
      </section>
    </>
  );
}

/** 시작 방식 고르기(208:2935). 데스크톱만. */
function StartChoice() {
  return (
    <section
      aria-labelledby="landing-start-title"
      className={cx(CONTAINER, 'hidden pb-24 xl:block')}
    >
      <div className="flex items-center gap-8 rounded-3xl bg-linear-to-r from-start-from to-illust-indigo p-12">
        <div className="flex min-w-0 flex-1 flex-col gap-3">
          <p className="text-body-sm-strong text-primary">지금 시작해 볼까요?</p>
          <h2 id="landing-start-title" className="text-display-section whitespace-nowrap text-fg">
            내일의 장,
            <br />
            어떤 방식으로 시작할까요?
          </h2>
          <p className="text-body text-sub">
            소비자는 신상품을 먼저 경험하고, 기업은 그 반응으로 가능성을 확인해요.
          </p>
        </div>
        <div className="flex w-75 shrink-0 flex-col gap-2.5 rounded-card border-2 border-point bg-surface p-6">
          <p className="text-badge text-primary">FOR SHOPPERS</p>
          <h3 className="text-h3 text-fg">소비자로 시작하기</h3>
          <p className="text-body-sm text-sub">
            쇼핑하고, 비교하고, 마음에 드는 신상품을 골라 보세요.
          </p>
          <Link
            to={ROUTES.consumerLogin.path}
            className={buttonClassName({ variant: 'point', className: 'w-full' })}
          >
            가상 쇼핑 시작
          </Link>
        </div>
        <div className="flex w-75 shrink-0 flex-col gap-2.5 rounded-card border border-line3 bg-surface p-6">
          <p className="text-badge text-primary">FOR BUSINESSES</p>
          <h3 className="text-h3 text-fg">기업으로 시작하기</h3>
          <p className="text-body-sm text-sub">
            상품 아이디어를 페이지로 만들고 출시 전 반응을 확인하세요.
          </p>
          <Link
            to={ROUTES.bizLogin.path}
            className={buttonClassName({ variant: 'primary', className: 'w-full' })}
          >
            기업 서비스 시작
          </Link>
        </div>
      </div>
    </section>
  );
}

/** 바닥글(208:2950). 데스크톱만. 이용약관·개인정보 처리방침·운영 문의는 이동할 화면이 아직 없어 글자만 둔다. */
function PublicFooter() {
  return (
    <footer className="hidden bg-sunk xl:block">
      <div className={cx(CONTAINER, 'flex flex-col gap-1.5 pt-8 pb-10')}>
        <Logo variant="horizontal" className="h-7 w-25.5" />
        <p className="text-caption text-cap">
          내일 나올 상품, 오늘 먼저 장보기 · 결제와 배송은 실제로 일어나지 않아요.
        </p>
        <ul className="flex gap-5 text-caption text-fg2">
          <li>이용약관</li>
          <li>개인정보 처리방침</li>
          <li>
            <Link to={ROUTES.bizLogin.path} className={cx('rounded-xs hover:text-fg', FOCUS_RING)}>
              기업용 서비스
            </Link>
          </li>
          <li>운영 문의</li>
        </ul>
        <p className="text-caption text-cap">© 2026 내일의 장 · 가상 쇼핑 실험 서비스</p>
      </div>
    </footer>
  );
}

/**
 * SCR-001 랜딩 v3 정식안(기본 208:2835, 모바일 390 209:2866). 로그아웃 후 Toast는 v2 섹션(201:3795·201:3923) 기준.
 * 1280px 이상은 데스크톱 배치(내용 1152 고정 좌표), 그보다 좁으면 모바일 배치 + 하단 고정 버튼.
 */
export function LandingPage({ showLoggedOutToast = false }: LandingPageProps) {
  const [isToastOpen, setIsToastOpen] = useState(showLoggedOutToast);

  return (
    <div data-screen-id="SCR-001" className="min-h-dvh bg-bg text-fg">
      <PublicHeader />
      <main>
        <Hero />
        <TrustStrip />
        <HowItWorks />
        <BusinessBand />
        <StartChoice />
      </main>
      <PublicFooter />
      {/* 모바일 하단 고정 버튼(209:2905) */}
      <div className="sticky bottom-0 border-t border-line3 bg-surface px-4 pt-3 pb-5 xl:hidden">
        <Link
          to={ROUTES.consumerLogin.path}
          className={buttonClassName({ variant: 'point', className: 'w-full' })}
        >
          가상 쇼핑 시작하기
        </Link>
      </div>
      <Toast
        open={isToastOpen}
        message={LANDING_LOGGED_OUT_MESSAGE}
        onClose={() => setIsToastOpen(false)}
        placementClassName={LANDING_TOAST_PLACEMENT}
      />
    </div>
  );
}
