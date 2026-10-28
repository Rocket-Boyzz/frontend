import { Link, useLocation } from 'react-router';
import type { Role } from '../auth/types';
import { ACCESS_DENIED_SCREEN_ID } from '../routes/paths';
import type { ScreenGroup } from '../routes/screenGroups';
import { getDeniedMessage } from './accessDeniedMessages';

interface AccessDeniedPageProps {
  /** 요청한 화면 묶음. */
  group: ScreenGroup;
  /** 지금 로그인한 사람의 역할. 문구를 고른다. */
  viewerRole: Role;
  returnPath: string;
  returnLabel: string;
}

/** SCR-034. 주소는 그대로 두고 접근 불가 사유와 돌아갈 링크를 보여 준다. */
export function AccessDeniedPage({
  group,
  viewerRole,
  returnPath,
  returnLabel,
}: AccessDeniedPageProps) {
  const { pathname } = useLocation();
  const message = getDeniedMessage(group, viewerRole);

  return (
    <main
      className="mx-auto max-w-xl px-6 py-16 text-center"
      data-screen-id={ACCESS_DENIED_SCREEN_ID}
    >
      <h1 className="text-2xl font-bold">{message.title}</h1>
      {message.description && (
        <p className="mt-4 leading-7 text-stone-600">{message.description}</p>
      )}
      <p className="mt-4 text-sm text-stone-500">주소: {pathname}</p>
      <Link
        to={returnPath}
        className="mt-8 inline-block rounded-lg bg-emerald-700 px-5 py-2.5 font-semibold text-white hover:bg-emerald-800"
      >
        {returnLabel}
      </Link>
    </main>
  );
}
