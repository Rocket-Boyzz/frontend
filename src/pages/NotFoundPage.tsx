import { Link } from 'react-router';
import { useAuth } from '../auth/useAuth';
import { ErrorLayout } from '../layouts/ErrorLayout';
import { ROUTES } from '../routes/paths';
import { ROLE_HOME_LINK_LABEL, ROLE_HOME_PATH } from '../routes/rolePaths';

// Figma 변형 없음, 사용자 승인 문구. 비회원이 랜딩으로 돌아가는 링크.
const LANDING_LINK_LABEL = '처음 화면으로 돌아가기';

/** 없는 주소. 로그인한 사용자는 역할 기본 화면으로, 그 밖에는 랜딩으로 돌아가는 링크를 둔다. */
export function NotFoundPage() {
  const auth = useAuth();
  const isAuthenticated = auth.status === 'authenticated';
  const homePath = isAuthenticated ? ROLE_HOME_PATH[auth.role] : ROUTES.landing.path;
  const homeLabel = isAuthenticated ? ROLE_HOME_LINK_LABEL[auth.role] : LANDING_LINK_LABEL;

  return (
    <ErrorLayout homePath={homePath}>
      <main className="mx-auto max-w-3xl px-6 py-10">
        {/* 사용자 지정 문구 */}
        <h1 className="text-2xl font-bold">페이지를 찾을 수 없습니다.</h1>
        <Link className="mt-6 inline-block text-emerald-700 underline" to={homePath}>
          {homeLabel}
        </Link>
      </main>
    </ErrorLayout>
  );
}
