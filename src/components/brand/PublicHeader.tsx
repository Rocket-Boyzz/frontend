import { Link } from 'react-router';
import { ROUTES } from '../../routes/paths';
import { buttonClassName, Logo } from '../ui';
import { cx, FOCUS_RING } from '../ui/classNames';

/** 1280px 이상 데스크톱 배치(1440 프레임의 내용 너비 1152 + 좌우 여백). 그보다 좁으면 모바일 390 배치를 쓴다. */
export const PUBLIC_CONTAINER = 'mx-auto box-content max-w-288 px-4';

const NAV_LINK = cx(
  'rounded-xs text-body-sm-strong whitespace-nowrap text-fg2 hover:text-fg',
  FOCUS_RING,
);

/**
 * 비회원 공개 화면의 상단(랜딩 SCR-001, 개인정보 처리방침·이용약관 SCR-035·036).
 * 데스크톱은 상품 월드컵·기업용 서비스·로그인·시작하기, 모바일은 로고·기업용 서비스·로그인을 둔다.
 * 기업 서비스로 가는 길은 이 작은 버튼과 바닥글 링크뿐이다(ROC-310).
 */
export function PublicHeader() {
  return (
    /*
     * 높이는 최소값만 정한다. 100%에서는 Figma 헤더 높이(모바일 58, 데스크톱 72)에 한 줄이고, 글자를 키우면 줄이 늘어난다.
     * PUBLIC_CONTAINER가 box-content라 min-h는 내용 높이다(모바일 38 + 위아래 10, 데스크톱 36 + 위아래 18).
     * 로고(shrink-0)와 메뉴가 한 줄에 못 들어가면 메뉴가 오른쪽 정렬된 다음 줄로 내려간다.
     */
    <header
      className={cx(
        PUBLIC_CONTAINER,
        'flex min-h-9.5 flex-wrap items-center justify-between gap-y-2 py-2.5 xl:min-h-9 xl:py-4.5',
      )}
    >
      <Logo variant="horizontal" className="h-7.5 w-27.5 xl:h-9 xl:w-33" />
      <nav
        aria-label="처음 화면 메뉴"
        className="ml-auto flex flex-wrap items-center justify-end gap-x-6 gap-y-2"
      >
        {/* 상품 월드컵은 소비자 로그인 전용 화면이라 비회원 공개 화면에서는 링크로 두지 않고 글자만 둔다. */}
        <span className="hidden text-body-sm-strong whitespace-nowrap text-fg2 xl:inline">
          상품 월드컵
        </span>
        {/* Button Style=Default, Size=S(시작하기 primary와 구별되는 흰 바탕 + 테두리). 모바일에서도 보인다. */}
        <Link to={ROUTES.bizLogin.path} className={buttonClassName({ size: 'sm' })}>
          기업용 서비스
        </Link>
        <Link to={ROUTES.consumerLogin.path} className={NAV_LINK}>
          로그인
        </Link>
        <Link
          to={ROUTES.consumerLogin.path}
          // 버튼 기본 클래스가 display를 inline-flex로 정해 둬 `hidden`이 이긴다는 보장이 없다. max-xl:hidden은 변형 규칙이라 항상 이긴다.
          className={buttonClassName({
            variant: 'primary',
            size: 'sm',
            className: 'max-xl:hidden',
          })}
        >
          시작하기
        </Link>
      </nav>
    </header>
  );
}
