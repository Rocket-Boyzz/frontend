/**
 * vite.config.ts의 define으로 주입한다. 개발 서버 + VITE_DEV_AUTH_MOCK=true일 때만 true이고,
 * 빌드에서는 항상 false다.
 */
declare const __DEV_AUTH_MOCK_ENABLED__: boolean;
