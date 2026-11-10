import { Fragment } from 'react';
import { parseEmphasis } from './insightEmphasis';

/** 항목을 읽을 수 없을 때의 대체 문구(ROC-219). Figma에 이 상태가 없어 본문 글자 크기에 보조 글자색(text-sub)을 쓴다. */
export const ITEM_FALLBACK_MESSAGE = '이 항목을 불러오지 못했어요.';

/**
 * 인사이트 문장을 그린다. `**…**`는 별표를 지우고 굵게 보인다(Figma 508:4664: Body/Strong 굵기 + text-fg).
 * 문자열을 HTML로 넣지 않고 React 노드로 바꾼다.
 */
export function EmphasizedText({ text }: { text: string }) {
  return parseEmphasis(text).map((segment, index) =>
    segment.strong ? (
      <strong key={index} className="font-bold text-fg">
        {segment.text}
      </strong>
    ) : (
      <Fragment key={index}>{segment.text}</Fragment>
    ),
  );
}
