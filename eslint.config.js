import js from '@eslint/js';
import globals from 'globals';
import reactHooks from 'eslint-plugin-react-hooks';
import reactRefresh from 'eslint-plugin-react-refresh';
import tseslint from 'typescript-eslint';
import prettier from 'eslint-config-prettier';
import { noStaticDevOnlyImport } from './eslint-rules/no-static-dev-only-import.js';

// 저장소 전용 규칙. 새 플러그인을 추가하지 않으려고 로컬 규칙으로 둔다.
const localPlugin = { rules: { 'no-static-dev-only-import': noStaticDevOnlyImport } };

export default tseslint.config(
  { ignores: ['dist', 'node_modules'] },
  {
    files: ['**/*.{ts,tsx}'],
    extends: [js.configs.recommended, ...tseslint.configs.recommended],
    languageOptions: { ecmaVersion: 2022, globals: globals.browser },
    plugins: { 'react-hooks': reactHooks, 'react-refresh': reactRefresh, local: localPlugin },
    rules: {
      ...reactHooks.configs.recommended.rules,
      'react-refresh/only-export-components': ['warn', { allowConstantExport: true }],
      // 개발 전용 폴더(인증 Mock, 컴포넌트 미리보기)는 main.tsx의 동적 import로만 불러온다.
      // 정적 import는 배포 번들에 개발 도구를 넣으므로 막는다.
      'local/no-static-dev-only-import': 'error',
    },
  },
  {
    // 테스트 코드는 Fast Refresh 대상이 아니라서 헬퍼 함수·상수를 컴포넌트와 함께 export해도 된다.
    files: ['src/test/**/*.{ts,tsx}', '**/*.test.{ts,tsx}'],
    rules: { 'react-refresh/only-export-components': 'off' },
  },
  prettier,
);
