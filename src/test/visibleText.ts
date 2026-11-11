/**
 * 아이콘(Icon)을 글자 기호로 바꿔 읽는 테스트용 도구. ✓ › ← ▾ 글자 기호를 Icon으로 바꾼 뒤에도
 * "중분류 › 소분류 ▾"처럼 보이는 모양을 그대로 비교하려고 쓴다. 접근성 이름에는 영향이 없다(Icon은 장식이라 이름에 들어가지 않는다).
 */
const ICON_GLYPH: Record<string, string> = {
  next: ' › ',
  back: '← ',
  check: '✓',
};

export function visibleText(element: Element): string {
  const clone = element.cloneNode(true) as Element;
  for (const icon of Array.from(clone.querySelectorAll('[data-icon]'))) {
    const name = icon.getAttribute('data-icon') ?? '';
    const glyph =
      name === 'chevDown'
        ? icon.classList.contains('rotate-180')
          ? ' ▴'
          : ' ▾'
        : ICON_GLYPH[name];
    icon.replaceWith(document.createTextNode(glyph ?? ''));
  }
  return (clone.textContent ?? '').replace(/\s+/g, ' ').trim();
}
