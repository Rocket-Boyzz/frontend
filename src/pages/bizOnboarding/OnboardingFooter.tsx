import { Link } from 'react-router';
import { Logo } from '../../components/ui';
import { cx, FOCUS_RING, TEXT_LINK_CLASS } from '../../components/ui/classNames';
import { ROUTES } from '../../routes/paths';
import { CONSUMER_HOME_PATH } from './onboardingContent';

/**
 * 바닥글(Figma footer 906:16503, 모바일 footer). 이용약관·개인정보 처리방침은 SCR-036·035로, 소비자 서비스는 소비자 랜딩(/)으로 간다.
 * 운영 문의는 이동할 화면이 아직 없어 글자만 둔다(랜딩 바닥글과 같다).
 */
export function OnboardingFooter() {
  return (
    <footer className="bg-sunk">
      <div className="mx-auto box-content flex max-w-288 flex-col gap-1.5 px-4 pt-6 pb-8 xl:pt-8 xl:pb-10">
        <Logo variant="horizontal" className="h-7 w-25.5" />
        <p className="text-caption text-cap">
          출시 전 신상품 수요 검증 · 결제와 배송은 실제로 일어나지 않아요.
        </p>
        <ul className="flex flex-wrap gap-x-5 gap-y-2 text-caption text-fg2">
          <li>
            <Link to={ROUTES.terms.path} className={TEXT_LINK_CLASS}>
              이용약관
            </Link>
          </li>
          <li>
            <Link to={ROUTES.privacy.path} className={TEXT_LINK_CLASS}>
              개인정보 처리방침
            </Link>
          </li>
          <li>
            <Link to={CONSUMER_HOME_PATH} className={cx('rounded-xs hover:text-fg', FOCUS_RING)}>
              소비자 서비스
            </Link>
          </li>
          <li>운영 문의</li>
        </ul>
        <p className="text-caption text-cap">© 2026 내일의 장 · 가상 쇼핑 실험 서비스</p>
      </div>
    </footer>
  );
}
