import { Link } from 'react-router';
import { ROUTES } from '../../routes/paths';
import { Logo } from '../ui';
import { cx, FOCUS_RING } from '../ui/classNames';

/** 1280px 이상 데스크톱 배치(1440 프레임의 내용 너비 1152 + 좌우 여백). 그보다 좁으면 모바일 390 배치를 쓴다. */
export const PUBLIC_CONTAINER = 'mx-auto box-content max-w-288 px-4';

/**
 * 글자 링크. 글자 줄 높이가 약 20이라 그대로 두면 클릭·포커스 영역이 24보다 낮다(WCAG 2.2 목표 크기 24).
 * min-h-6과 inline-flex·items-center로 세로 영역만 24 이상으로 늘리고 글자는 가운데에 둔다.
 * 글자·간격·헤더 높이는 그대로다(헤더 안쪽 높이가 24보다 커서 높이가 늘지 않는다).
 */
const NAV_LINK = cx(
  'inline-flex min-h-6 items-center rounded-xs text-body-sm-strong whitespace-nowrap text-fg2 hover:text-fg',
  FOCUS_RING,
);

/**
 * 비회원 공개 화면의 상단(랜딩 SCR-001, 개인정보 처리방침·이용약관 SCR-035·036).
 * 데스크톱·모바일 모두 로고와 우측 텍스트 링크 두 개(기업용 서비스 · 로그인)를 둔다.
 * 기업 서비스로 가는 길은 이 링크와 바닥글 링크뿐이고, 둘 다 기업 온보딩(/biz, SCR-037)으로 간다(ROC-310·318·333).
 * 소비자 가입은 로그인 화면에서 이어지고 강조 버튼은 랜딩 히어로에 있어, 목적지가 같은 "시작하기"는 두지 않는다.
 */
export function PublicHeader() {
  return (
    /*
     * 높이는 최소값만 정한다. 100%에서는 Figma 헤더 높이(모바일 58, 데스크톱 72)에 한 줄이고, 글자를 키우면 줄이 늘어난다.
     * PUBLIC_CONTAINER가 box-content라 min-h는 내용 높이다. 모바일은 로고(30)와 링크(20)가 낮아 최소 38에 위아래 10을 더해 58을 받치고,
     * 데스크톱은 로고(36)에 위아래 18을 더해 72가 되므로 최소 높이를 걸지 않는다(걸면 38+36=74가 된다. 그래서 max-xl에만 건다).
     * 로고(shrink-0)와 메뉴가 한 줄에 못 들어가면 메뉴가 오른쪽 정렬된 다음 줄로 내려간다.
     */
    <header
      className={cx(
        PUBLIC_CONTAINER,
        'flex max-xl:min-h-9.5 flex-wrap items-center justify-between gap-y-2 py-2.5 xl:py-4.5',
      )}
    >
      <Logo variant="horizontal" className="h-7.5 w-27.5 xl:h-9 xl:w-33" />
      <nav
        aria-label="처음 화면 메뉴"
        className="ml-auto flex flex-wrap items-center justify-end gap-x-6 gap-y-2"
      >
        <Link to={ROUTES.bizOnboarding.path} className={NAV_LINK}>
          기업용 서비스
        </Link>
        <Link to={ROUTES.consumerLogin.path} className={NAV_LINK}>
          로그인
        </Link>
      </nav>
    </header>
  );
}
