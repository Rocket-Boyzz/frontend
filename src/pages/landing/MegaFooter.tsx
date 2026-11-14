import { Link } from 'react-router';
import { buttonClassName } from '../../components/ui';
import { cx } from '../../components/ui/classNames';
import { ROUTES } from '../../routes/paths';
import { FOCUS_RING_ON_INK, LANDING_CONTAINER } from './landingLayout';
import { MarkedWord } from './MarkedWord';
import { SectionLabel } from './SectionLabel';
import { useSeen } from './useSeen';

/*
 * 바닥글 링크. 글자는 Figma 값 그대로 on-ink(흰색)다. 어두운 바탕 글자 링크 hover 규칙(ADR hover-rule-dark-background-link)은
 * "대비가 더 큰 쪽으로 한 단계"인데, 흰색은 이미 가장 큰 쪽이라 올릴 단계가 없어 hover 때 색을 바꾸지 않는다(밑줄 같은 새 표현도 만들지 않는다).
 */
const FOOTER_LINK = cx(
  'inline-flex min-h-6 items-center rounded-xs text-caption font-medium xl:text-body',
  FOCUS_RING_ON_INK,
);

/** 거대한 ₩0 글자. 모바일 240·데스크톱 520 한 곳에서만 쓰는 크기라 토큰을 두지 않고 여기 둔다(Black, 행간 1, 자간 -6%). */
const GIANT_ZERO_CLASS =
  'text-[15rem] leading-none font-black tracking-[-0.06em] xl:text-[32.5rem]';

/** 바닥글 링크. 이용약관·개인정보 처리방침은 SCR-036·035, 기업용 서비스는 기업 온보딩(/biz, SCR-037)으로 간다. 운영 문의는 이동할 화면이 아직 없어 글자만 둔다. */
function FooterLinks() {
  return (
    <ul className="flex flex-wrap items-start gap-x-4 gap-y-1.5 xl:gap-x-7">
      <li className="flex">
        <Link to={ROUTES.terms.path} className={FOOTER_LINK}>
          이용약관
        </Link>
      </li>
      <li className="flex">
        <Link to={ROUTES.privacy.path} className={FOOTER_LINK}>
          개인정보 처리방침
        </Link>
      </li>
      <li className="flex">
        <Link to={ROUTES.bizOnboarding.path} className={FOOTER_LINK}>
          기업용 서비스
        </Link>
      </li>
      <li className="flex min-h-6 items-center text-caption font-medium xl:text-body">운영 문의</li>
    </ul>
  );
}

/**
 * 메가 푸터(Figma mega footer 906:6186, 모바일 906:6686). 검정 바탕에 마지막 안내(라벨·"오늘은 참지 마세요."·시작 버튼)와
 * 바닥글(내일의 장·링크·©), 아래에 거대한 살구색 ₩0과 한 줄이 이어진다. 바닥글 역할(contentinfo)은 이 요소 전체가 맡는다.
 * 데스크톱은 높이 1180에 1440 프레임 좌표대로 놓고(내용 너비 1152 기준 absolute), 거대한 ₩0은 아래가 잘린다.
 * 모바일은 위에서 아래로 쌓고 ₩0(240px)을 높이 190으로 잘라 보인다. 모션(ROC-334)에서 줄별로 나타나고 ₩0이 올라온다.
 * "참지"만 살구색 형광펜을 칠한다. ₩0 글자는 꾸밈이라 화면 읽기 프로그램에서 숨기고, 한 줄 문구가 같은 뜻을 읽어 준다.
 * 모션(ROC-334, 각각 화면에 들어오면 한 번): 제목이 보이면 데스크톱은 줄이 마스크 아래에서 올라오고(모바일 Figma는 줄 모션이 없다) "참지" 형광펜이 칠해지고,
 * 거대한 ₩0이 보이면 아래에서 솟아오르며 데스크톱은 한 줄 문구가 나타난다. 마지막 시작 버튼은 3번만 두근거리고 멈춘다.
 * 동작 줄이기 설정이면 모두 꺼서 기본 모습을 그대로 보여 준다.
 */
export function MegaFooter() {
  const [titleRef, isTitleSeen] = useSeen<HTMLHeadingElement>(0.5);
  const [zeroRef, isZeroSeen] = useSeen<HTMLParagraphElement>(0.3);
  const [taglineRef, isTaglineSeen] = useSeen<HTMLParagraphElement>(0.5);
  const [ctaRef, isCtaSeen] = useSeen<HTMLDivElement>(0.5);

  return (
    <footer className="overflow-hidden bg-ink text-on-ink xl:h-295">
      <div className={cx(LANDING_CONTAINER, 'xl:h-full')}>
        <div className="relative flex flex-col items-start gap-5.5 pt-18 xl:block xl:h-full xl:pt-0">
          <div className="xl:absolute xl:top-34 xl:left-0">
            <SectionLabel tone="light">실제 결제 0원 · 30초면 시작</SectionLabel>
          </div>
          {/* 360 미만(320 등)에서는 "참지 마세요."가 한 줄에 들어가도록 글자를 64에서 48로 줄이고 형광펜도 함께 줄인다. */}
          <h2
            ref={titleRef}
            data-seen={isTitleSeen}
            className="text-black-64 [--rise:9.125rem] max-[359px]:text-black-48 xl:absolute xl:top-47 xl:left-0 xl:text-black-128"
          >
            <span className="block xl:line-mask">
              <span
                data-line=""
                className="seen-run block xl:h-34 xl:motion-safe:animate-footer-line-1"
              >
                오늘은
              </span>
            </span>
            <span className="block xl:line-mask">
              <span
                data-line=""
                className="seen-run flex items-center gap-3.5 whitespace-nowrap xl:h-34 xl:gap-8 xl:motion-safe:animate-footer-line-2"
              >
                <MarkedWord markerClassName="-inset-x-1.25 top-1 h-16 origin-left bg-point seen-run motion-safe:animate-marker-footer max-[359px]:top-0.75 max-[359px]:h-12 xl:-inset-x-3 xl:top-1.5 xl:h-31.25">
                  <span className="text-fg">참지</span>
                </MarkedWord>
                <span>마세요.</span>
              </span>
            </span>
          </h2>
          <div className="flex flex-col items-start gap-5.5 xl:absolute xl:top-95.5 xl:right-0 xl:items-end xl:gap-4">
            <p className="text-copy-sm font-medium text-on-ink/70 xl:text-right xl:text-copy-18">
              지르고, 또 질러도
              <br />
              통장 잔고는 그대로예요.
            </p>
            {/* 두근거림은 Figma 타임라인에 이 버튼의 값이 없어 첫 화면 시작 버튼(906:5970)과 같은 값을 쓴다. */}
            <div
              ref={ctaRef}
              data-seen={isCtaSeen}
              className="seen-run motion-safe:animate-cta-pulse-footer"
            >
              <Link
                to={ROUTES.consumerLogin.path}
                className={buttonClassName({ variant: 'point' })}
              >
                지금 0원으로 지르기
              </Link>
            </div>
          </div>
          <hr className="h-px w-full border-0 bg-on-ink xl:absolute xl:top-160 xl:left-0" />
          <div className="flex flex-col gap-2.5 xl:absolute xl:top-170 xl:left-0 xl:flex-row xl:gap-12">
            <div className="flex flex-col gap-2.5 xl:gap-2">
              <p className="text-h3 font-black xl:text-black-22">내일의 장</p>
              <p className="text-body-sm max-xl:hidden">
                가상 쇼핑 실험 서비스 · 결제와 배송은 실제로 일어나지 않아요.
              </p>
            </div>
            <FooterLinks />
            <p className="text-micro xl:hidden">
              결제와 배송은 실제로 일어나지 않아요. © 2026 내일의 장
            </p>
          </div>
          <p className="text-caption max-xl:hidden xl:absolute xl:top-171 xl:right-0">
            © 2026 내일의 장
          </p>
          <p
            ref={zeroRef}
            data-seen={isZeroSeen}
            aria-hidden="true"
            className={cx(
              'h-47.5 w-full overflow-hidden text-point select-none xl:absolute xl:top-186.5 xl:-left-6 xl:h-auto xl:w-auto xl:overflow-visible',
              GIANT_ZERO_CLASS,
            )}
          >
            <span className="seen-run -mt-4 -ml-2 block whitespace-nowrap [--rise:12.5rem] motion-safe:animate-giant-zero xl:mt-0 xl:ml-0 xl:[--rise:16.25rem]">
              ₩0
            </span>
          </p>
          <p
            ref={taglineRef}
            data-seen={isTaglineSeen}
            className="seen-run text-h2 text-on-ink/70 max-xl:hidden xl:absolute xl:top-271 xl:right-0 xl:motion-safe:animate-footer-tagline"
          >
            결제는 가짜, 만족감은 진짜.
          </p>
        </div>
      </div>
    </footer>
  );
}
