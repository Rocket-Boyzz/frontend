import { Link } from 'react-router';
import { buttonClassName } from '../../components/ui';
import { ROUTES } from '../../routes/paths';
import { LANDING_CONTAINER } from './landingLayout';
import { MarkedWord } from './MarkedWord';
import { SectionLabel } from './SectionLabel';
import { ShoppingBagArt } from './ShoppingBagArt';
import { useSeen } from './useSeen';

/**
 * 첫 화면(Figma hero 906:5956, 모바일 hero-copy 906:6489 + brand art 906:6504).
 * 데스크톱: 높이 760. 왼쪽에 글(라벨·제목·설명·시작 버튼), 오른쪽 끝에 보라 면 640(좁은 화면에서는 줄어들되 그림은 가운데 640 그대로 잘린다).
 * 모바일: 글 아래에 보라 면(390 폭 비율)이 이어진다. 시작 버튼은 하단 고정 버튼이 맡아 여기에는 없다.
 * 제목은 줄마다 상자를 둔다. 형광펜은 "가짜."에만 있다.
 * 모션(ROC-334, 화면에 들어오면 한 번): 라벨·설명·시작 버튼 묶음 등장은 데스크톱만(모바일 프레임에 모션이 없다), 제목 줄은 줄 마스크 아래에서 올라오고,
 * "가짜." 형광펜이 칠해지며, 그림 면에서 상품이 떨어져 쇼핑백에 담긴다. 시작 버튼 두근거림은 반복한다(마우스를 올리거나 포커스가 들어가면 멈춘다).
 * 동작 줄이기 설정이면 모두 꺼서 기본 모습(제목·형광펜·상품 그림이 놓인 모습)을 그대로 보여 준다.
 */
export function HeroSection() {
  const [ref, isSeen] = useSeen<HTMLElement>(0.1);

  return (
    <section
      ref={ref}
      data-seen={isSeen}
      aria-labelledby="landing-hero-title"
      className="relative bg-surface xl:h-190 xl:overflow-hidden"
    >
      <div className={LANDING_CONTAINER}>
        <div className="flex flex-col items-start gap-5 pt-9 pb-8 xl:gap-0 xl:p-0 xl:pt-28">
          <div className="seen-run xl:motion-safe:animate-landing-fade">
            <SectionLabel>가상 쇼핑 · 실제 결제 0원</SectionLabel>
          </div>
          <h1
            id="landing-hero-title"
            className="text-black-48 text-fg [--rise:3.75rem] max-[339px]:text-headline-md max-[339px]:leading-[1.1] xl:mt-7 xl:text-black-96 xl:[--rise:7.125rem]"
          >
            <span className="line-mask block">
              <span
                data-line=""
                className="seen-run block h-15 pt-0.75 whitespace-nowrap motion-safe:animate-landing-line-1 xl:h-26 xl:pt-0"
              >
                사는 맛은 진짜,
              </span>
            </span>{' '}
            <span className="line-mask block">
              <span
                data-line=""
                className="seen-run flex h-15 items-start gap-3.5 pt-0.75 whitespace-nowrap motion-safe:animate-landing-line-2 xl:h-26 xl:gap-6.5 xl:pt-0"
              >
                <span>결제는</span>{' '}
                <MarkedWord markerClassName="-inset-x-1.25 top-7.25 h-4.5 origin-left bg-point seen-run motion-safe:animate-marker-hero xl:-inset-x-1.5 xl:top-14.5 xl:h-9">
                  가짜.
                </MarkedWord>
              </span>
            </span>
          </h1>
          <p className="seen-run text-copy-md whitespace-nowrap text-fg2 xl:mt-15.5 xl:text-copy-xl xl:motion-safe:animate-landing-sub-in">
            <span className="max-xl:hidden">
              구경하고, 고민하고, 담고, 결제 버튼까지.
              <br />
            </span>
            돈은 안 쓰고,
            <br className="xl:hidden" />
            <span className="max-xl:hidden"> </span>쇼핑의 만족감만 챙겨 가세요.
          </p>
          <div className="seen-run flex-col items-start gap-3.5 max-xl:hidden xl:mt-9.25 xl:flex xl:motion-safe:animate-landing-cta-in">
            <div className="motion-safe:animate-cta-pulse motion-safe:focus-within:[animation-play-state:paused] motion-safe:hover:[animation-play-state:paused]">
              <Link
                to={ROUTES.consumerLogin.path}
                className={buttonClassName({ variant: 'point', size: 'xl' })}
              >
                0원으로 쇼핑 시작
              </Link>
            </div>
            <p className="text-label-lg font-medium text-sub">
              30초면 시작해요 · 연령대·성별만 받아요
            </p>
          </div>
        </div>
      </div>
      {/* 그림 면. 모바일은 가로 전체가 보라색이고 그림(폭 390 비율)이 가운데, 데스크톱은 오른쪽 끝 640(좁으면 줄어든다)에 그림 640×760을 가운데 맞춰 둔다. */}
      <div className="relative bg-primary xl:absolute xl:inset-y-0 xl:right-0 xl:w-[min(40rem,calc(100%-50rem))] xl:overflow-hidden">
        <ShoppingBagArt className="mx-auto w-full max-w-97.5 xl:absolute xl:top-0 xl:left-1/2 xl:max-w-none xl:w-160 xl:-translate-x-1/2" />
      </div>
    </section>
  );
}
