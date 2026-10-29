import { Link } from 'react-router';
import { ROUTES } from '../../routes/paths';
import { Icon, type IconName } from '../ui';
import { cx, FOCUS_RING } from '../ui/classNames';
import { CONSUMER_MENU_LABEL, WORLD_CUP_LABEL } from './consumerMenu';
import { isCurrentMenu, useCurrentMenuPath } from './useCurrentMenuPath';

/** 하단 탭 높이: 위 테두리 1 + 위아래 8 + 아이콘 24 + 간격 2 + 글자 18(Caption). 본문이 탭에 가리지 않게 이만큼 띄운다. */
export const CONSUMER_TAB_BAR_SPACER_CLASS = 'h-15.25';

interface TabLinkProps {
  to: string;
  icon: IconName;
  label: string;
  currentPath: string;
}

/*
 * 현재 탭: 아이콘·글자 action/primary, 글자 Label/Badge(11 Bold).
 * 다른 탭: 아이콘·글자 text/caption, 글자 Caption(12 Regular). hover는 글자색을 한 단계 진하게(규칙 4, cap → sub).
 */
function TabLink({ to, icon, label, currentPath }: TabLinkProps) {
  const isCurrent = isCurrentMenu(to, currentPath);
  return (
    <li className="flex flex-1">
      <Link
        to={to}
        aria-current={isCurrent ? 'page' : undefined}
        className={cx(
          'flex flex-1 flex-col items-center gap-0.5 rounded-xs text-cap hover:text-sub',
          'aria-[current=page]:text-primary',
          FOCUS_RING,
        )}
      >
        <Icon name={icon} />
        <span className={isCurrent ? 'text-badge' : 'text-caption'}>{label}</span>
      </Link>
    </li>
  );
}

/**
 * 소비자 모바일 하단 탭(Tab Bar/Consumer 93:180): 홈·장보기·월드컵·마이. 1280px 미만에서 화면 아래에 고정한다.
 * 월드컵은 이동할 화면이 아직 없어 글자와 아이콘만 둔다.
 */
export function ConsumerTabBar({ activePath }: { activePath?: string }) {
  const currentPath = useCurrentMenuPath(activePath);
  return (
    <nav
      aria-label={CONSUMER_MENU_LABEL}
      className="fixed inset-x-0 bottom-0 z-10 border-t border-line3 bg-surface py-2 xl:hidden"
    >
      <ul className="flex items-start">
        <TabLink to={ROUTES.consumerHome.path} icon="home" label="홈" currentPath={currentPath} />
        <TabLink to={ROUTES.shop.path} icon="menu" label="장보기" currentPath={currentPath} />
        <li className="flex flex-1 flex-col items-center gap-0.5 text-cap">
          <Icon name="trophy" />
          <span className="text-caption">{WORLD_CUP_LABEL.mobile}</span>
        </li>
        <TabLink to={ROUTES.myPage.path} icon="user" label="마이" currentPath={currentPath} />
      </ul>
    </nav>
  );
}
