import { NavLink } from 'react-router';
import { Icon } from '../components/ui';
import { cx, FOCUS_RING } from '../components/ui/classNames';
import { BUSINESS_MENU_ITEMS, BUSINESS_MENU_LABEL } from './businessMenu';

/** 하단 탭 높이(Tab Bar/Business 48:288). 본문이 탭에 가리지 않게 이만큼 띄운다. */
export const BUSINESS_TAB_BAR_SPACER_CLASS = 'h-15';

/*
 * 현재 탭: 아이콘·글자 action/primary, 글자 Label/Badge(11 Bold).
 * 다른 탭: 아이콘·글자 text/caption, 글자 Caption(12 Regular). hover는 글자색을 한 단계 진하게(규칙 4, cap → sub).
 */
const TAB_LINK_CLASS = cx(
  'flex min-w-0 flex-1 flex-col items-center gap-0.5 rounded-xs text-cap hover:text-sub',
  'aria-[current=page]:text-primary',
  FOCUS_RING,
);

/**
 * 기업 모바일 하단 탭(Tab Bar/Business 48:288): 관리자·상품 생성 도우미·월드컵. 1280px 미만에서 화면 아래에 고정한다.
 * 현재 탭은 NavLink가 aria-current로 알린다.
 */
export function BusinessTabBar() {
  return (
    <nav
      aria-label={BUSINESS_MENU_LABEL}
      className="fixed inset-x-0 bottom-0 z-10 h-15 border-t border-line bg-surface py-2 xl:hidden"
    >
      <ul className="flex items-start">
        {BUSINESS_MENU_ITEMS.map((item) => (
          <li key={item.to} className="flex flex-1">
            <NavLink to={item.to} className={TAB_LINK_CLASS}>
              {({ isActive }) => (
                <>
                  <Icon name={item.tabIcon} />
                  <span
                    className={cx('whitespace-nowrap', isActive ? 'text-badge' : 'text-caption')}
                  >
                    {item.tabLabel}
                  </span>
                </>
              )}
            </NavLink>
          </li>
        ))}
      </ul>
    </nav>
  );
}
