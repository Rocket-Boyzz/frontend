import { CONSUMER_CONTAINER_CLASS } from '../../components/consumer/consumerMenu';
import { cx } from '../../components/ui/classNames';
import { ROUTES } from '../../routes/paths';
import type { WorldCupOrganizer } from '../../api/worldCups';

/** 화면 ID 속성 값. 화면 ID가 정해지지 않아 라우트 정의의 값을 그대로 쓴다. */
export const WORLD_CUP_SCREEN_ID = ROUTES.worldCup.screenId;

/**
 * 월드컵 화면 본문(main). Figma 상품 월드컵 프레임: 데스크톱은 좌우 144(내용 1152)·위 32·아래 72·블록 간격 24,
 * 모바일 390은 좌우 16·위 16·아래 24·블록 간격 14.
 */
export const WORLD_CUP_MAIN_CLASS = cx(
  CONSUMER_CONTAINER_CLASS,
  'flex flex-col gap-3.5 pt-4 pb-6 xl:gap-6 xl:pt-8 xl:pb-18',
);

/** 카드에 쓰는 월드컵을 연 쪽 이름. 기업 이름은 보이지 않는다(BR-003). */
export const ORGANIZER_LABEL: Record<WorldCupOrganizer, string> = {
  operator: '내일의 장 운영진',
  company: '기업 등록',
};

/** 목록·결과 화면 첫 제목의 이름. */
export const WORLD_CUP_TITLE = ROUTES.worldCup.screenName;
