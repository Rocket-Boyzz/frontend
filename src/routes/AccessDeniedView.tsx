import type { AuthenticatedState } from '../auth/types';
import { ErrorLayout } from '../layouts/ErrorLayout';
import { RoleLayout } from '../layouts/RoleLayout';
import { AccessDeniedPage } from '../pages/AccessDeniedPage';
import { ROUTES } from './paths';
import { ROLE_HOME_LINK_LABEL, ROLE_HOME_PATH } from './rolePaths';
import type { ScreenGroup } from './screenGroups';

// Figma 변형 없음, 사용자 승인 문구.
const JOIN_RETURN_LABEL = '추가 정보 입력으로 돌아가기';

interface AccessDeniedViewProps {
  group: ScreenGroup;
  auth: AuthenticatedState;
}

/**
 * 허용되지 않은 역할에게 SCR-034를 보는 사람 기준 레이아웃 안에 그린다.
 * 프로필 미완성 소비자는 아직 소비자 화면을 쓸 수 없으므로 메뉴 없는 레이아웃에 그리고 /join으로 돌려보낸다.
 */
export function AccessDeniedView({ group, auth }: AccessDeniedViewProps) {
  if (auth.role === 'consumer' && !auth.profileComplete) {
    return (
      <ErrorLayout homePath={ROUTES.join.path}>
        <AccessDeniedPage
          group={group}
          viewerRole={auth.role}
          returnPath={ROUTES.join.path}
          returnLabel={JOIN_RETURN_LABEL}
        />
      </ErrorLayout>
    );
  }

  return (
    <RoleLayout role={auth.role}>
      <AccessDeniedPage
        group={group}
        viewerRole={auth.role}
        returnPath={ROLE_HOME_PATH[auth.role]}
        returnLabel={ROLE_HOME_LINK_LABEL[auth.role]}
      />
    </RoleLayout>
  );
}
