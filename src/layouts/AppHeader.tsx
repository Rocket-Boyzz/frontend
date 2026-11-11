import { Link } from 'react-router';
import { Logo } from '../components/ui';
import { cx, FOCUS_RING } from '../components/ui/classNames';

interface AppHeaderProps {
  homePath: string;
}

/**
 * 메뉴 없는 공통 상단 영역(404, 프로필 미완성 소비자의 접근 불가 안내). 로고(Figma Logo/Horizontal 132×36)만 둔다.
 * 기업·운영자 헤더는 BackofficeHeader, 소비자 헤더는 ConsumerHeader가 맡는다.
 */
export function AppHeader({ homePath }: AppHeaderProps) {
  return (
    <header className="border-b border-line bg-surface px-6 py-3">
      <Link to={homePath} className={cx('inline-block rounded-xs', FOCUS_RING)}>
        <Logo variant="horizontal" className="h-9 w-33" />
      </Link>
    </header>
  );
}
