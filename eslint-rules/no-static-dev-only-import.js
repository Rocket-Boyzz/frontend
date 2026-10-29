import path from 'node:path';
import { fileURLToPath } from 'node:url';

const PROJECT_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SRC_DIR = path.join(PROJECT_ROOT, 'src');
const DEV_AUTH_DIR = path.join(SRC_DIR, 'auth', 'dev');

function isInsideDevAuthDir(targetPath) {
  const relativePath = path.relative(DEV_AUTH_DIR, targetPath);
  return relativePath === '' || (!relativePath.startsWith('..') && !path.isAbsolute(relativePath));
}

/** import 경로를 파일 시스템 경로로 바꾼다. 패키지 이름처럼 해석할 수 없으면 null. */
function resolveSpecifier(specifier, importerPath) {
  if (specifier.startsWith('.')) return path.resolve(path.dirname(importerPath), specifier);
  // Vite 루트 기준 절대 경로(/src/...), 별칭(@/...), 저장소 기준 경로(src/...)
  if (specifier.startsWith('/')) return path.join(PROJECT_ROOT, specifier);
  if (specifier.startsWith('@/')) return path.join(SRC_DIR, specifier.slice(2));
  if (specifier.startsWith('src/')) return path.join(PROJECT_ROOT, specifier);
  return null;
}

/**
 * 개발용 인증 Mock(src/auth/dev)의 정적 import·export-from·import type을 막는다.
 * 경로 문자열이 아니라 해석된 위치로 판단하므로 './dev', '../auth/dev' 등 상대 경로도 모두 잡는다.
 * 동적 import()는 검사하지 않는다(main.tsx의 조건부 동적 import만 허용하기 위해).
 */
export const noStaticDevAuthImport = {
  meta: {
    type: 'problem',
    docs: { description: 'src/auth/dev 정적 import 금지' },
    schema: [],
    messages: {
      forbidden:
        '개발용 인증 Mock(src/auth/dev)은 정적으로 import할 수 없습니다. main.tsx의 동적 import만 허용합니다.',
    },
  },
  create(context) {
    const importerPath = context.filename;
    // Mock 내부 파일끼리의 import는 허용한다.
    if (isInsideDevAuthDir(importerPath)) return {};

    function checkSource(node) {
      const specifier = node.source?.value;
      if (typeof specifier !== 'string') return;
      const resolvedPath = resolveSpecifier(specifier, importerPath);
      if (resolvedPath && isInsideDevAuthDir(resolvedPath)) {
        context.report({ node: node.source, messageId: 'forbidden' });
      }
    }

    return {
      ImportDeclaration: checkSource,
      ExportNamedDeclaration: checkSource,
      ExportAllDeclaration: checkSource,
    };
  },
};
