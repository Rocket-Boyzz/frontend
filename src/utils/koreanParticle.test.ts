import { describe, expect, it } from 'vitest';
import { hasFinalConsonant, withParticle } from './koreanParticle';

describe('한국어 조사 고르기', () => {
  it.each([
    ['상품명', true],
    ['소분류', false],
    ['컵밥', true],
    ['테스트 가격', true],
    ['ABC', false],
    ['', false],
  ])('%s 의 마지막 글자 받침 여부는 %s', (word, expected) => {
    expect(hasFinalConsonant(word)).toBe(expected);
  });

  it('받침에 맞는 조사를 붙인다', () => {
    expect(withParticle('상품명', '이', '가')).toBe('상품명이');
    expect(withParticle('소분류', '이', '가')).toBe('소분류가');
    expect(withParticle('테스트 가격', '을', '를')).toBe('테스트 가격을');
  });
});
