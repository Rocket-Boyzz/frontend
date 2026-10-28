import js from '@eslint/js';
import globals from 'globals';
import reactHooks from 'eslint-plugin-react-hooks';
import reactRefresh from 'eslint-plugin-react-refresh';
import tseslint from 'typescript-eslint';
import prettier from 'eslint-config-prettier';

export default tseslint.config(
  { ignores: ['dist', 'node_modules'] },
  {
    files: ['**/*.{ts,tsx}'],
    extends: [js.configs.recommended, ...tseslint.configs.recommended],
    languageOptions: { ecmaVersion: 2022, globals: globals.browser },
    plugins: { 'react-hooks': reactHooks, 'react-refresh': reactRefresh },
    rules: {
      ...reactHooks.configs.recommended.rules,
      'react-refresh/only-export-components': ['warn', { allowConstantExport: true }],
      // 개발용 인증 Mock은 main.tsx의 동적 import로만 불러온다. 정적 import는 배포 번들에 Mock을 넣으므로 막는다.
      // (이 규칙은 정적 import·export만 검사하고 동적 import()는 검사하지 않는다.)
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            {
              regex: '(^|/)auth/dev(/|$)',
              message:
                '개발용 인증 Mock(src/auth/dev)은 정적으로 import할 수 없습니다. main.tsx의 동적 import만 허용합니다.',
            },
          ],
        },
      ],
    },
  },
  {
    // 테스트 코드는 Fast Refresh 대상이 아니라서 헬퍼 함수·상수를 컴포넌트와 함께 export해도 된다.
    files: ['src/test/**/*.{ts,tsx}', '**/*.test.{ts,tsx}'],
    rules: { 'react-refresh/only-export-components': 'off' },
  },
  prettier,
);
