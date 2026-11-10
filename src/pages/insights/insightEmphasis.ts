/*
 * 인사이트 문장의 강조 표기(공통 ADR-061, ROC-219): `**…**`는 별표를 지우고 굵게 보인다.
 * HTML로 바꾸지 않고 문장 조각 목록으로 돌려줘 React 노드로 그리게 한다(dangerouslySetInnerHTML 금지).
 * - 짝이 맞지 않는 별표, 별표 하나(*), 빈 강조(`****`), 공백뿐인 강조는 지우지 않고 글자 그대로 둔다.
 * - 강조는 줄 경계를 넘지 않는다. 줄바꿈은 그대로 두고 줄마다 따로 짝을 맞춘다.
 * - 항목당 강조 개수·겹침은 서버가 지킨다(항목당 2곳 이하, 겹치지 않음). 화면은 개수를 제한하지 않는다.
 */

export interface EmphasisSegment {
  text: string;
  strong: boolean;
}

const MARK = '**';

/** 한 줄 안의 `**…**`를 조각으로 나눈다. */
function parseLine(line: string): EmphasisSegment[] {
  const segments: EmphasisSegment[] = [];
  let plainStart = 0;
  let position = 0;
  while (position < line.length) {
    const open = line.indexOf(MARK, position);
    if (open === -1) break;
    const close = line.indexOf(MARK, open + MARK.length);
    if (close === -1) break;
    const content = line.slice(open + MARK.length, close);
    if (content.trim() === '') {
      // 빈 강조는 앞쪽 별표를 글자로 두고, 뒤쪽 별표를 새 시작으로 본다.
      position = close;
      continue;
    }
    if (open > plainStart) segments.push({ text: line.slice(plainStart, open), strong: false });
    segments.push({ text: content, strong: true });
    position = close + MARK.length;
    plainStart = position;
  }
  if (plainStart < line.length) segments.push({ text: line.slice(plainStart), strong: false });
  return segments;
}

/** 문장을 굵게 보일 조각과 그대로 보일 조각으로 나눈다. 이어지는 일반 조각은 합친다. */
export function parseEmphasis(text: string): EmphasisSegment[] {
  const merged: EmphasisSegment[] = [];
  const append = (segment: EmphasisSegment) => {
    const last = merged.at(-1);
    if (last && !last.strong && !segment.strong) last.text += segment.text;
    else merged.push({ ...segment });
  };
  text.split('\n').forEach((line, index) => {
    if (index > 0) append({ text: '\n', strong: false });
    parseLine(line).forEach(append);
  });
  return merged;
}
