/*
 * 랜딩 v4(SCR-001, ROC-332) 공통 배치.
 * 1280px 이상은 데스크톱 배치(1440 프레임의 내용 너비 1152, 좌우 144), 그보다 좁으면 모바일 390 배치(좌우 20)다. PublicHeader와 같은 기준이다.
 * 가로 여백은 box-content라서 1440에서 (1440 - 1184) / 2 + 16 = 144가 된다.
 */
export const LANDING_CONTAINER = 'mx-auto box-content max-w-288 px-5 xl:px-4';

/** 어두운 바탕(검정 띠·메가 푸터) 위 키보드 포커스 표시. 기본 FOCUS_RING(action/primary)보다 흰색이 대비가 높다. */
export const FOCUS_RING_ON_INK =
  'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-on-ink';
