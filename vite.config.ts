import { fileURLToPath } from 'node:url';
import { loadEnv } from 'vite';
import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

const DEV_AUTH_MOCK_ENV_KEY = 'VITE_DEV_AUTH_MOCK';
const DEV_API_PROXY_TARGET_ENV_KEY = 'VITE_DEV_API_PROXY_TARGET';
const DEFAULT_DEV_API_PROXY_TARGET = 'http://localhost:8080';
// .env 파일은 실행 위치(cwd)와 관계없이 이 설정 파일이 있는 저장소 루트에서 읽는다.
// Vite의 envDir도 같은 곳으로 맞춰 Mock 플래그 확인과 Vite가 읽는 값이 어긋나지 않게 한다.
const ENV_DIR = fileURLToPath(new URL('.', import.meta.url));

export default defineConfig(({ command, mode }) => {
  // loadEnv는 .env 파일과 이미 설정된 process.env 값을 함께 읽는다(process.env가 우선).
  const env = loadEnv(mode, ENV_DIR, 'VITE_');
  const isDevAuthMockRequested = env[DEV_AUTH_MOCK_ENV_KEY] === 'true';

  if (command === 'build' && isDevAuthMockRequested) {
    throw new Error(
      `[dev auth] ${DEV_AUTH_MOCK_ENV_KEY}=true 상태로는 빌드할 수 없습니다. ` +
        '개발용 인증 Mock이 배포 번들에 들어가지 않도록 .env 파일과 환경변수에서 이 값을 비운 뒤 다시 빌드하세요.',
    );
  }

  const devApiProxyTarget =
    env[DEV_API_PROXY_TARGET_ENV_KEY]?.trim() || DEFAULT_DEV_API_PROXY_TARGET;

  return {
    envDir: ENV_DIR,
    plugins: [react(), tailwindcss()],
    server: {
      // 개발 서버에서 /api 요청을 백엔드로 넘겨 브라우저 입장에서는 같은 출처가 되게 한다(VITE_API_BASE_URL을 비워 둘 때).
      // 백엔드에 CORS 설정이 없어도 동작하고, refreshToken 쿠키(Path=/api/v1/auth)도 경로가 바뀌지 않아 그대로 오간다.
      // Host 헤더를 바꿀 필요가 없어 changeOrigin은 켜지 않는다.
      proxy: {
        '/api': { target: devApiProxyTarget },
      },
    },
    define: {
      // 개발 서버(serve)일 때만 true가 될 수 있다. 빌드에서는 모드·NODE_ENV와 관계없이 항상 false라서
      // main.tsx의 Mock 동적 import가 번들에서 빠진다.
      __DEV_AUTH_MOCK_ENABLED__: JSON.stringify(command === 'serve' && isDevAuthMockRequested),
      // 공통 UI 컴포넌트 미리보기(src/components/ui/dev)와 화면 상태 미리보기(src/pages/dev)도 같은 방식으로 개발 서버에서만 켠다.
      // 화면 동작을 바꾸지 않는 개발 도구라 별도 환경변수 없이 개발 서버면 항상 켠다.
      __DEV_UI_PREVIEW_ENABLED__: JSON.stringify(command === 'serve'),
    },
    test: {
      environment: 'jsdom',
      setupFiles: ['./src/test/setup.ts'],
      // 절대 주소로 baseURL이 만들어지는지 확인하려고 고정 주소를 쓴다. 테스트는 실제 서버를 부르지 않는다(src/test/mockApi.ts).
      env: { VITE_API_BASE_URL: 'http://api.test' },
    },
  };
});
