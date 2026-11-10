import type { Role } from '../auth/types';
import type { ScreenGroup } from '../routes/screenGroups';

export interface DeniedMessage {
  title: string;
  /** Figma에 본문이 있는 경우에만 둔다. */
  description?: string;
}

// ---- Figma 확정 문구(SCR-034). 바꾸지 않는다. ----
const FIGMA_NO_PERMISSION_TITLE = '권한이 없어요';

const FIGMA_BUSINESS_FOR_CONSUMER: DeniedMessage = {
  title: FIGMA_NO_PERMISSION_TITLE,
  description:
    '기업 관리자 페이지와 상품 생성 도우미는 기업 회원 전용이라 소비자 계정으로는 이용할 수 없어요.',
};

const FIGMA_SHOP_FOR_COMPANY: DeniedMessage = {
  title: FIGMA_NO_PERMISSION_TITLE,
  description:
    '장보기와 가상 구매는 소비자 회원 전용이라 기업 계정으로는 이용할 수 없어요. 우리 상품이 어떻게 보이는지는 최종 미리보기에서 확인할 수 있어요.',
};

const FIGMA_OPERATOR_ONLY: DeniedMessage = {
  title: '운영자 전용 화면이에요',
  description:
    '진열 요청 검토는 운영자 계정으로만 이용할 수 있어요. 운영자라면 로그아웃한 뒤 운영자 로그인으로 다시 들어와 주세요.',
};

// ---- Figma 변형 없음, 사용자 지정 문구. 제목 한 줄만 있고 본문은 두지 않는다. ----
const OPERATOR_NOT_ALLOWED: DeniedMessage = {
  title: '현재 운영자 계정으로 이용할 수 없는 화면입니다.',
};

const MY_PAGE_FOR_COMPANY: DeniedMessage = {
  title: '마이페이지는 소비자 계정에서 이용할 수 있습니다.',
};

const JOIN_FOR_COMPANY: DeniedMessage = {
  title: '이 화면은 소비자 계정에서만 이용할 수 있습니다.',
};

export const GENERIC_DENIED_MESSAGE: DeniedMessage = {
  title: '이 페이지에 접근할 권한이 없습니다.',
};

/** 요청한 화면 묶음과 보는 사람의 역할로 SCR-034 문구를 고른다. */
export function getDeniedMessage(group: ScreenGroup, viewerRole: Role): DeniedMessage {
  if (viewerRole === 'operator') {
    return group === 'operator' ? GENERIC_DENIED_MESSAGE : OPERATOR_NOT_ALLOWED;
  }

  switch (group) {
    case 'business':
      return viewerRole === 'consumer' ? FIGMA_BUSINESS_FOR_CONSUMER : GENERIC_DENIED_MESSAGE;
    case 'consumerShop':
      return viewerRole === 'company' ? FIGMA_SHOP_FOR_COMPANY : GENERIC_DENIED_MESSAGE;
    case 'consumerHome':
      // Figma 장보기 문구는 /shop/** 전용이라, 소비자 홈에는 공통 문구를 쓴다(사용자 지정).
      return GENERIC_DENIED_MESSAGE;
    case 'consumerWorldCup':
      // 월드컵은 소비자 전용이다. 안내 문구 변형이 Figma에 없어 공통 문구를 쓴다.
      return GENERIC_DENIED_MESSAGE;
    case 'consumerMyPage':
      return viewerRole === 'company' ? MY_PAGE_FOR_COMPANY : GENERIC_DENIED_MESSAGE;
    case 'consumerJoin':
      return viewerRole === 'company' ? JOIN_FOR_COMPANY : GENERIC_DENIED_MESSAGE;
    case 'operator':
      return FIGMA_OPERATOR_ONLY;
  }
}
