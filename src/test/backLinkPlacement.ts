import { expect } from 'vitest';

/** 자기 자신이나 조상 중에 클래스를 가진 요소가 있는지(CSS 선택자의 이스케이프를 피해 classList로 본다). */
function hasClassInTree(element: HTMLElement, className: string): boolean {
  for (let node: HTMLElement | null = element; node; node = node.parentElement) {
    if (node.classList.contains(className)) return true;
  }
  return false;
}

/**
 * 같은 이름이 된 데스크톱·모바일 뒤로 링크(버튼)가 각각 한 곳씩 있는지 확인한다.
 * - 데스크톱: AuthShell 오른쪽 위 TopLink(`hidden … lg:inline-flex`, 1024px 이상에서만 보임)
 * - 모바일: 1024px 미만에서만 보이는 영역(`lg:hidden`) 안의 AuthBackControl
 */
export function expectOneDesktopOneMobileBack(elements: HTMLElement[]) {
  const desktop = elements.filter(
    (element) =>
      element.classList.contains('hidden') &&
      element.classList.contains('lg:inline-flex') &&
      !hasClassInTree(element, 'lg:hidden'),
  );
  const mobile = elements.filter((element) => hasClassInTree(element, 'lg:hidden'));

  expect(elements).toHaveLength(2);
  expect(desktop).toHaveLength(1);
  expect(mobile).toHaveLength(1);
  expect(desktop[0]).not.toBe(mobile[0]);
}
