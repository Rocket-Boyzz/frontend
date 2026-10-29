// 개발 서버 전용. main.tsx의 조건부 동적 import로만 불러온다(정적 import는 ESLint가 막는다).
export { UiPreviewPage } from './UiPreviewPage';

/** 미리보기 주소. 이 문자열도 운영 번들에 들어가지 않도록 이 폴더 안에만 둔다. */
export const UI_PREVIEW_PATH = '/__dev/ui';
