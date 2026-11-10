import path from 'node:path';
import { fileURLToPath } from 'node:url';

const PROJECT_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SRC_DIR = path.join(PROJECT_ROOT, 'src');

/**
 * 개발 서버에서만 쓰는 폴더. main.tsx의 조건부 동적 import로만 불러와야 운영 번들에서 빠진다.
 * - src/auth/dev: 개발용 인증 Mock
 * - src/components/ui/dev: 공통 UI 컴포넌트 미리보기
 * - src/pages/dev: 화면 상태 미리보기
 */
const DEV_ONLY_DIRS = [
  path.join(SRC_DIR, 'auth', 'dev'),
  path.join(SRC_DIR, 'components', 'ui', 'dev'),
  path.join(SRC_DIR, 'pages', 'dev'),
];

function isInsideDir(dir, targetPath) {
  const relativePath = path.relative(dir, targetPath);
  return relativePath === '' || (!relativePath.startsWith('..') && !path.isAbsolute(relativePath));
}

function findDevOnlyDir(targetPath) {
  return DEV_ONLY_DIRS.find((dir) => isInsideDir(dir, targetPath)) ?? null;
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
 * 개발 전용 폴더(DEV_ONLY_DIRS)의 정적 import·export-from·import type을 막는다.
 * 경로 문자열이 아니라 해석된 위치로 판단하므로 './dev', '../auth/dev' 등 상대 경로도 모두 잡는다.
 * 동적 import()는 검사하지 않는다(main.tsx의 조건부 동적 import만 허용하기 위해).
 */
export const noStaticDevOnlyImport = {
  meta: {
    type: 'problem',
    docs: {
      description:
        '개발 전용 폴더(src/auth/dev, src/components/ui/dev, src/pages/dev) 정적 import 금지',
    },
    schema: [],
    messages: {
      forbidden:
        '개발 전용 모듈({{dir}})은 정적으로 import할 수 없습니다. main.tsx의 동적 import만 허용합니다.',
    },
  },
  create(context) {
    const importerPath = context.filename;
    const importerDevDir = findDevOnlyDir(importerPath);

    function checkSource(node) {
      const specifier = node.source?.value;
      if (typeof specifier !== 'string') return;
      const resolvedPath = resolveSpecifier(specifier, importerPath);
      if (!resolvedPath) return;
      const targetDevDir = findDevOnlyDir(resolvedPath);
      // 같은 개발 전용 폴더 안의 파일끼리는 허용한다.
      if (!targetDevDir || targetDevDir === importerDevDir) return;
      context.report({
        node: node.source,
        messageId: 'forbidden',
        data: { dir: path.relative(PROJECT_ROOT, targetDevDir).split(path.sep).join('/') },
      });
    }

    return {
      ImportDeclaration: checkSource,
      ExportNamedDeclaration: checkSource,
      ExportAllDeclaration: checkSource,
    };
  },
};
