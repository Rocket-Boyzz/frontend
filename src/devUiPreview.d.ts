/**
 * vite.config.ts의 define으로 주입한다. 개발 서버(npm run dev)에서만 true이고,
 * 빌드에서는 항상 false라서 컴포넌트·화면 상태 미리보기가 운영 번들에 들어가지 않는다.
 */
declare const __DEV_UI_PREVIEW_ENABLED__: boolean;
