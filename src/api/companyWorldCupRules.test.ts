import { describe, expect, it } from 'vitest';
import { countCodePoints } from './companyWorldCupRules';

/*
 * TC 시나리오 없음: ROC-297 — 월드컵 제목은 30자, 소개는 40자까지다(카드에 2줄까지 보이는 길이). 앞뒤 공백을 빼고 공백을 포함해
 * 유니코드 코드 포인트 단위로 센다(공통 ADR-070 결정 11).
 */

describe('countCodePoints', () => {
  it('ROC-297: 앞뒤 공백은 세지 않고 가운데 공백은 센다', () => {
    expect(countCodePoints('  가온 식품  ')).toBe(5);
    expect(countCodePoints('   ')).toBe(0);
  });

  it('ROC-297: 이모지·합자 같은 UTF-16 두 칸 글자도 한 글자로 센다', () => {
    expect('🍜'.length).toBe(2);
    expect(countCodePoints('🍜🍜라면')).toBe(4);
  });
});
