import { describe, expect, it } from 'vitest';
import { HOME_CODES, randomSequenceForOrder } from '../../test/homeSectionOrder';
import { HOME_BANNER_DEFINITIONS } from './homeBanners';
import {
  HOME_SECTION_COUNT,
  HOME_SECTION_DEFINITIONS,
  shuffleHomeSectionDefinitions,
} from './homeSections';

function sequenceRandom(values: readonly number[]) {
  let index = 0;
  return () => values[index++ % values.length];
}

function codesOf(definitions: readonly { naverCategoryCode: string }[]) {
  return definitions.map((definition) => definition.naverCategoryCode);
}

describe('홈 섹션 후보 (ROC-192)', () => {
  it('ROC-192: 후보는 홈 배너와 같은 중분류 5개이고, 섹션 수는 2다', () => {
    expect(codesOf(HOME_SECTION_DEFINITIONS)).toEqual(
      HOME_BANNER_DEFINITIONS.map((banner) => banner.naverCategoryCode),
    );
    expect(HOME_SECTION_COUNT).toBe(2);
    expect(HOME_SECTION_DEFINITIONS.every((definition) => definition.subtitle.length > 0)).toBe(
      true,
    );
  });

  it('ROC-192: 난수가 항상 1에 가까우면 후보 순서를 그대로 두고, 항상 0이면 매번 맨 앞과 자리를 바꾼 순서가 나온다', () => {
    expect(codesOf(shuffleHomeSectionDefinitions(() => 0.999))).toEqual(
      codesOf(HOME_SECTION_DEFINITIONS),
    );
    expect(codesOf(shuffleHomeSectionDefinitions(() => 0))).toEqual([
      HOME_CODES.snack,
      HOME_CODES.noodle,
      HOME_CODES.mealKit,
      HOME_CODES.iceCream,
      HOME_CODES.frozenMeal,
    ]);
  });

  it('ROC-192: 어떤 난수에도 후보를 겹치지 않고 모두 한 번씩만 담는다', () => {
    for (const seed of [0, 0.13, 0.5, 0.77, 0.999]) {
      const shuffled = shuffleHomeSectionDefinitions(sequenceRandom([seed, 1 - seed, 0.31]));

      expect(codesOf(shuffled).toSorted()).toEqual(codesOf(HOME_SECTION_DEFINITIONS).toSorted());
    }
  });

  it('ROC-192: 원본 후보 배열은 바꾸지 않는다', () => {
    const before = codesOf(HOME_SECTION_DEFINITIONS);

    shuffleHomeSectionDefinitions(() => 0);

    expect(codesOf(HOME_SECTION_DEFINITIONS)).toEqual(before);
  });

  it('ROC-192: 테스트용 난수열은 원하는 순서를 만든다', () => {
    const wanted = [
      HOME_CODES.iceCream,
      HOME_CODES.noodle,
      HOME_CODES.frozenMeal,
      HOME_CODES.mealKit,
      HOME_CODES.snack,
    ];

    const shuffled = shuffleHomeSectionDefinitions(sequenceRandom(randomSequenceForOrder(wanted)));

    expect(codesOf(shuffled)).toEqual(wanted);
  });
});
