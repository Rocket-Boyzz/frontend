import { Link } from 'react-router';
import { buttonClassName } from '../../components/ui';
import { ROUTES } from '../../routes/paths';
import { LANDING_CONTAINER } from './landingLayout';
import { MarkedWord } from './MarkedWord';
import { SectionLabel } from './SectionLabel';
import { ShoppingBagArt } from './ShoppingBagArt';

/**
 * 첫 화면(Figma hero 906:5956, 모바일 hero-copy 906:6489 + brand art 906:6504).
 * 데스크톱: 높이 760. 왼쪽에 글(라벨·제목·설명·시작 버튼), 오른쪽 끝에 보라 면 640(좁은 화면에서는 줄어들되 그림은 가운데 640 그대로 잘린다).
 * 모바일: 글 아래에 보라 면(390 폭 비율)이 이어진다. 시작 버튼은 하단 고정 버튼이 맡아 여기에는 없다.
 * 제목은 줄마다 상자를 둔다(모션에서 줄 단위로 올라오게, ROC-334). 형광펜은 "가짜."에만 있다.
 */
export function HeroSection() {
  return (
    <section
      aria-labelledby="landing-hero-title"
      className="relative bg-surface xl:h-190 xl:overflow-hidden"
    >
      <div className={LANDING_CONTAINER}>
        <div className="flex flex-col items-start gap-5 pt-9 pb-8 xl:gap-0 xl:p-0 xl:pt-28">
          <SectionLabel>가상 쇼핑 · 실제 결제 0원</SectionLabel>
          <h1
            id="landing-hero-title"
            className="text-black-48 text-fg max-[339px]:text-headline-md max-[339px]:leading-[1.1] xl:mt-7 xl:text-black-96"
          >
            <span data-line="" className="block h-15 pt-0.75 whitespace-nowrap xl:h-26 xl:pt-0">
              사는 맛은 진짜,
            </span>{' '}
            <span
              data-line=""
              className="flex h-15 items-start gap-3.5 pt-0.75 whitespace-nowrap xl:h-26 xl:gap-6.5 xl:pt-0"
            >
              <span>결제는</span>{' '}
              <MarkedWord markerClassName="-inset-x-1.25 top-7.25 h-4.5 bg-point xl:-inset-x-1.5 xl:top-14.5 xl:h-9">
                가짜.
              </MarkedWord>
            </span>
          </h1>
          <p className="text-copy-md whitespace-nowrap text-fg2 xl:mt-15.5 xl:text-copy-xl">
            <span className="max-xl:hidden">
              구경하고, 고민하고, 담고, 결제 버튼까지.
              <br />
            </span>
            돈은 안 쓰고,
            <br className="xl:hidden" />
            <span className="max-xl:hidden"> </span>쇼핑의 만족감만 챙겨 가세요.
          </p>
          <div className="flex-col items-start gap-3.5 max-xl:hidden xl:mt-9.25 xl:flex">
            <Link
              to={ROUTES.consumerLogin.path}
              className={buttonClassName({ variant: 'point', size: 'xl' })}
            >
              0원으로 쇼핑 시작
            </Link>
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
