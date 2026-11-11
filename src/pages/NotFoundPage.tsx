import { Link } from 'react-router';
import { useAuth } from '../auth/useAuth';
import { PageMessage } from '../components/PageMessage';
import { buttonClassName } from '../components/ui';
import { ErrorLayout } from '../layouts/ErrorLayout';
import { ROUTES } from '../routes/paths';
import { useDocumentTitle } from '../routes/useDocumentTitle';
import { ROLE_HOME_LINK_LABEL, ROLE_HOME_PATH } from '../routes/rolePaths';

// Figma 변형 없음, 사용자 승인 문구. 비회원이 랜딩으로 돌아가는 링크.
const LANDING_LINK_LABEL = '처음 화면으로 돌아가기';
const NOT_FOUND_TITLE = '페이지를 찾을 수 없습니다.';

/**
 * 없는 주소. 로그인한 사용자는 역할 기본 화면으로, 그 밖에는 랜딩으로 돌아가는 링크를 둔다.
 * Figma 프레임이 없어 SCR-034 접근 권한 없음과 같은 본문 모양(PageMessage)으로 만든다.
 */
export function NotFoundPage() {
  const auth = useAuth();
  useDocumentTitle(NOT_FOUND_TITLE);
  const isAuthenticated = auth.status === 'authenticated';
  const homePath = isAuthenticated ? ROLE_HOME_PATH[auth.role] : ROUTES.landing.path;
  const homeLabel = isAuthenticated ? ROLE_HOME_LINK_LABEL[auth.role] : LANDING_LINK_LABEL;

  return (
    <ErrorLayout homePath={homePath}>
      <PageMessage
        // 사용자 지정 문구
        title={NOT_FOUND_TITLE}
        action={
          <Link to={homePath} className={buttonClassName({ variant: 'point' })}>
            {homeLabel}
          </Link>
        }
      />
    </ErrorLayout>
  );
}
