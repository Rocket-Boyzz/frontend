import { vi } from 'vitest';
import { HOME_SECTION_DEFINITIONS } from '../pages/shop/homeSections';

/**
 * 홈 섹션 후보를 섞는 난수(shuffleHomeSectionDefinitions의 Fisher-Yates)가 원하는 순서를 만들도록, 그 순서에 맞는 난수열을 돌려준다.
 * 위에서부터 i = n-1 → 1에 대해 자리 i에 와야 할 후보가 있는 자리 j를 찾아 (j + 0.5) / (i + 1)을 낸다.
 */
export function randomSequenceForOrder(codes: readonly string[]): number[] {
  const working = HOME_SECTION_DEFINITIONS.map((definition) => definition.naverCategoryCode);
  const sequence: number[] = [];
  for (let i = working.length - 1; i > 0; i -= 1) {
    const j = working.indexOf(codes[i]);
    sequence.push((j + 0.5) / (i + 1));
    [working[i], working[j]] = [working[j], working[i]];
  }
  return sequence;
}

/**
 * Math.random을 고정해 홈 섹션 후보가 codes 순서로 섞이게 한다. 앞의 두 개가 섹션이 되고 나머지는 대체 후보다.
 * StrictMode처럼 초기화가 두 번 불려도 같은 순서가 나오도록 난수열을 되풀이한다. 테스트가 끝나면 vi.restoreAllMocks로 되돌린다.
 */
export function mockHomeSectionOrder(codes: readonly string[]) {
  const sequence = randomSequenceForOrder(codes);
  let calls = 0;
  return vi.spyOn(Math, 'random').mockImplementation(() => {
    const value = sequence[calls % sequence.length];
    calls += 1;
    return value;
  });
}

/** 홈 섹션 후보의 네이버 분류 코드(HOME_SECTION_DEFINITIONS 순서: 냉동/간편조리식품, 스낵/과자, 라면/면류, 밀키트, 아이스크림/빙수). */
export const HOME_CODES = {
  frozenMeal: '50000026',
  snack: '50022619',
  noodle: '50013960',
  mealKit: '50014240',
  iceCream: '50023159',
} as const;
