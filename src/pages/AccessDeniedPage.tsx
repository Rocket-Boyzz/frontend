import { Link, useLocation } from 'react-router';
import type { Role } from '../auth/types';
import { ACCESS_DENIED_SCREEN_ID } from '../routes/paths';
import { ROLE_HOME_PATH } from '../routes/rolePaths';

interface DeniedMessage {
  title: string;
  description: string;
}

const NO_PERMISSION_TITLE = '권한이 없어요';

const COMPANY_AREA_FOR_CONSUMER: DeniedMessage = {
  title: NO_PERMISSION_TITLE,
  description:
    '기업 관리자 페이지와 상품 생성 도우미는 기업 회원 전용이라 소비자 계정으로는 이용할 수 없어요.',
};

const CONSUMER_AREA_FOR_COMPANY: DeniedMessage = {
  title: NO_PERMISSION_TITLE,
  description:
    '장보기와 가상 구매는 소비자 회원 전용이라 기업 계정으로는 이용할 수 없어요. 우리 상품이 어떻게 보이는지는 최종 미리보기에서 확인할 수 있어요.',
};

const OPERATOR_AREA: DeniedMessage = {
  title: '운영자 전용 화면이에요',
  description:
    '진열 요청 검토는 운영자 계정으로만 이용할 수 있어요. 운영자라면 로그아웃한 뒤 운영자 로그인으로 다시 들어와 주세요.',
};

// Figma 변형 없음, 제안 문구. 운영자는 장보기(/shop)는 볼 수 있으므로 홈·마이페이지·가입 화면만 해당한다.
const CONSUMER_AREA_FOR_OPERATOR: DeniedMessage = {
  title: NO_PERMISSION_TITLE,
  description:
    '홈과 마이페이지는 소비자 회원 전용이라 운영자 계정으로는 이용할 수 없어요. 장보기 상품은 상단의 장보기 메뉴에서 볼 수 있어요.',
};

// Figma 변형 없음, 제안 문구.
const COMPANY_AREA_FOR_OPERATOR: DeniedMessage = {
  title: NO_PERMISSION_TITLE,
  description:
    '기업 관리자 페이지와 상품 생성 도우미는 기업 회원 전용이라 운영자 계정으로는 이용할 수 없어요.',
};

const RETURN_LINK_LABEL: Record<Role, string> = {
  consumer: '홈으로 돌아가기',
  company: '기업 관리자 페이지로',
  operator: '운영자 페이지로',
};

/** 가드는 허용되지 않은 역할에만 이 화면을 보여 주므로 area와 viewerRole이 같은 경우는 없다. */
function getDeniedMessage(area: Role, viewerRole: Role): DeniedMessage {
  switch (area) {
    case 'company':
      return viewerRole === 'operator' ? COMPANY_AREA_FOR_OPERATOR : COMPANY_AREA_FOR_CONSUMER;
    case 'consumer':
      return viewerRole === 'operator' ? CONSUMER_AREA_FOR_OPERATOR : CONSUMER_AREA_FOR_COMPANY;
    case 'operator':
      return OPERATOR_AREA;
  }
}

interface AccessDeniedPageProps {
  /** 요청한 화면이 어느 역할 전용인지. */
  area: Role;
  /** 지금 로그인한 사람의 역할. 복귀 링크와 문구를 고른다. */
  viewerRole: Role;
}

/** SCR-034. 주소는 그대로 두고, 보는 사람 자신의 레이아웃 안에서 접근 불가 사유를 보여 준다. */
export function AccessDeniedPage({ area, viewerRole }: AccessDeniedPageProps) {
  const { pathname } = useLocation();
  const message = getDeniedMessage(area, viewerRole);

  return (
    <main
      className="mx-auto max-w-xl px-6 py-16 text-center"
      data-screen-id={ACCESS_DENIED_SCREEN_ID}
    >
      <h1 className="text-2xl font-bold">{message.title}</h1>
      <p className="mt-4 leading-7 text-stone-600">{message.description}</p>
      <p className="mt-4 text-sm text-stone-500">주소: {pathname}</p>
      <Link
        to={ROLE_HOME_PATH[viewerRole]}
        className="mt-8 inline-block rounded-lg bg-emerald-700 px-5 py-2.5 font-semibold text-white hover:bg-emerald-800"
      >
        {RETURN_LINK_LABEL[viewerRole]}
      </Link>
    </main>
  );
}
