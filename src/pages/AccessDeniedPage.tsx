import { Link, useLocation } from 'react-router';
import type { Role } from '../auth/types';
import { PageMessage } from '../components/PageMessage';
import { buttonClassName } from '../components/ui';
import { ACCESS_DENIED_SCREEN_ID } from '../routes/paths';
import { useDocumentTitle } from '../routes/useDocumentTitle';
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

/**
 * SCR-034. 주소는 그대로 두고 접근 불가 사유와 돌아갈 링크를 보여 준다.
 * Figma 본문: 108:1461(소비자 → 기업 화면), 193:6014(기업 → 소비자 화면), 193:6079(→ 운영자 화면).
 */
export function AccessDeniedPage({
  group,
  viewerRole,
  returnPath,
  returnLabel,
}: AccessDeniedPageProps) {
  const { pathname } = useLocation();
  const message = getDeniedMessage(group, viewerRole);
  // 주소는 요청한 화면 그대로라 라우트 기본 제목이 아니라 안내 제목을 탭 제목으로 쓴다.
  useDocumentTitle(message.title);

  return (
    <PageMessage
      screenId={ACCESS_DENIED_SCREEN_ID}
      title={message.title}
      description={message.description}
      detail={`주소: ${pathname}`}
      action={
        <Link to={returnPath} className={buttonClassName({ variant: 'point' })}>
          {returnLabel}
        </Link>
      }
    />
  );
}
