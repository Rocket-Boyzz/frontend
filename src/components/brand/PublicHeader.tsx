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
    // 36px 버튼이 있어도 Figma 헤더 높이(모바일 58, 데스크톱 72)와 한 줄을 지키도록 높이를 고정한다.
    <header className={cx(PUBLIC_CONTAINER, 'flex h-14.5 items-center justify-between xl:h-18')}>
      <Logo variant="horizontal" className="h-7.5 w-27.5 xl:h-9 xl:w-33" />
      <nav aria-label="처음 화면 메뉴" className="flex items-center gap-6">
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
