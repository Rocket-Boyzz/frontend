import { type ReactNode, useId } from 'react';

interface EmptyStateProps {
  title: string;
  description?: string;
  /** 설명 아래 바로가기·버튼. */
  children?: ReactNode;
}

/**
 * 목록이 비었을 때의 안내 상자. Figma SCR-006 검색 결과 없음(97:251)의 empty(97:307) 모양을 따른다:
 * 흰 바탕, border/subtle 테두리, radius/md, 안쪽 24·56, 간격 12, 제목 Heading/H3, 설명 Body/Default(text/sub).
 * 모바일 프레임이 없어 좁은 화면에서도 같은 값을 쓰고 글은 줄바꿈한다.
 */
export function EmptyState({ title, description, children }: EmptyStateProps) {
  const titleId = useId();
  return (
    <section
      aria-labelledby={titleId}
      className="flex flex-col items-center gap-3 rounded-md border border-line3 bg-surface px-6 py-14 text-center break-keep"
    >
      <h2 id={titleId} className="text-h3 text-fg">
        {title}
      </h2>
      {description && <p className="text-body text-sub">{description}</p>}
      {children}
    </section>
  );
}
