import { Link } from 'react-router';
import { useAuth } from '../auth/useAuth';
import { ROUTES } from '../routes/paths';
import { ROLE_HOME_PATH } from '../routes/rolePaths';

export function NotFoundPage() {
  const auth = useAuth();
  const homePath =
    auth.status === 'authenticated' ? ROLE_HOME_PATH[auth.role] : ROUTES.landing.path;

  return (
    <main className="mx-auto max-w-3xl px-6 py-10">
      <h1 className="text-2xl font-bold">페이지를 찾을 수 없어요</h1>
      <p className="mt-3 text-stone-600">주소가 바뀌었거나 없는 페이지예요.</p>
      <Link className="mt-6 inline-block text-emerald-700 underline" to={homePath}>
        처음 화면으로 돌아가기
      </Link>
    </main>
  );
}
