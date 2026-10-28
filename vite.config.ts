import { loadEnv } from 'vite';
import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

const DEV_AUTH_MOCK_ENV_KEY = 'VITE_DEV_AUTH_MOCK';

export default defineConfig(({ command, mode }) => {
  // loadEnv는 .env 파일과 이미 설정된 process.env 값을 함께 읽는다(process.env가 우선).
  const env = loadEnv(mode, process.cwd(), 'VITE_');
  const isDevAuthMockRequested = env[DEV_AUTH_MOCK_ENV_KEY] === 'true';

  if (command === 'build' && isDevAuthMockRequested) {
    throw new Error(
      `[dev auth] ${DEV_AUTH_MOCK_ENV_KEY}=true 상태로는 빌드할 수 없습니다. ` +
        '개발용 인증 Mock이 배포 번들에 들어가지 않도록 .env 파일과 환경변수에서 이 값을 비운 뒤 다시 빌드하세요.',
    );
  }

  return {
    plugins: [react(), tailwindcss()],
    define: {
      // 개발 서버(serve)일 때만 true가 될 수 있다. 빌드에서는 모드·NODE_ENV와 관계없이 항상 false라서
      // main.tsx의 Mock 동적 import가 번들에서 빠진다.
      __DEV_AUTH_MOCK_ENABLED__: JSON.stringify(command === 'serve' && isDevAuthMockRequested),
    },
    test: {
      environment: 'jsdom',
      setupFiles: ['./src/test/setup.ts'],
    },
  };
});
