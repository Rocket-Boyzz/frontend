/*
 * 한국어 조사 고르기. 상품 정보 입력 오류 요약(SCR-019)과 운영자 승인 확인 문구(SCR-026)가 함께 쓴다.
 */
const HANGUL_START = 0xac00;
const HANGUL_END = 0xd7a3;
const JONGSEONG_COUNT = 28;

/** 마지막 글자에 받침이 있는지. 한글이 아니거나 빈 문자열이면 받침 없음으로 본다. */
export function hasFinalConsonant(word: string): boolean {
  const code = word.charCodeAt(word.length - 1);
  if (Number.isNaN(code) || code < HANGUL_START || code > HANGUL_END) return false;
  return (code - HANGUL_START) % JONGSEONG_COUNT !== 0;
}

/** 받침이 있으면 withFinal, 없으면 withoutFinal을 붙인다. 예: withParticle('상품명', '이', '가') → '상품명이' */
export function withParticle(word: string, withFinal: string, withoutFinal: string): string {
  return `${word}${hasFinalConsonant(word) ? withFinal : withoutFinal}`;
}
