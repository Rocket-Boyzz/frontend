/**
 * Figma 글자 모션 프리셋(Text Animation In). 묶음 수가 n일 때 전체 길이는 totalMs로 같고,
 * 묶음 하나의 길이 = totalMs ÷ (1 + (n − 1) × staggerRatio), 묶음 사이 간격 = 묶음 길이 × staggerRatio다.
 * (Figma 값: 단어 900ms·0.5, 글자 600ms·0.4, 줄 900ms·0.6. 단어 5개면 길이 300·간격 150이다.)
 */
const SPLIT_PRESET = {
  word: { totalMs: 900, staggerRatio: 0.5 },
  char: { totalMs: 600, staggerRatio: 0.4 },
  line: { totalMs: 900, staggerRatio: 0.6 },
} as const;

export type SplitUnit = keyof typeof SPLIT_PRESET;

export interface SplitTiming {
  /** 묶음 하나가 움직이는 시간(ms). */
  groupMs: number;
  /** 다음 묶음이 시작하기까지의 간격(ms). */
  stepMs: number;
}

export function splitTiming(unit: SplitUnit, groupCount: number): SplitTiming {
  const { totalMs, staggerRatio } = SPLIT_PRESET[unit];
  const groupMs = totalMs / (1 + (Math.max(groupCount, 1) - 1) * staggerRatio);
  return { groupMs, stepMs: groupMs * staggerRatio };
}
