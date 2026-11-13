import { splitPendingText } from './splitPendingText';

/**
 * 문서 문구를 그리되 "[확인 필요…]"는 Figma처럼 주의 색(warn-ink) 굵은 글씨로 강조한다.
 * 문구가 길어도 글자 모양만 다르고 한 문단으로 이어진다.
 */
export function PendingText({ text }: { text: string }) {
  return (
    <>
      {splitPendingText(text).map((part, index) =>
        part.isPending ? (
          // 같은 문구가 한 문단에 두 번 올 수 있어 순서를 key로 쓴다(문구는 정적 데이터라 순서가 바뀌지 않는다).
          <span key={index} className="font-bold text-warn-ink">
            {part.text}
          </span>
        ) : (
          <span key={index}>{part.text}</span>
        ),
      )}
    </>
  );
}
