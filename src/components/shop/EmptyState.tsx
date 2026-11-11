import { type ReactNode, useId } from 'react';
import { cx } from '../ui/classNames';

/**
 * 안쪽 여백·간격 변형. default는 검색 결과 없음(97:307), compact는 마이페이지 주문 없음(108:1340),
 * snug는 상품 월드컵 참여할 월드컵 없음(173:1722).
 */
type EmptyStateSpacing = 'default' | 'compact' | 'snug';

const SPACING_CLASS: Record<EmptyStateSpacing, string> = {
  default: 'gap-3 px-6 py-14',
  compact: 'gap-2.5 px-6 py-12',
  snug: 'gap-2.5 px-6 py-14',
};

/**
 * 테두리 토큰. subtle(border/subtle, line3)은 Consumer 빈 상태 프레임(97:307 등)의 값이고,
 * default(border/default, line)는 Business 대시보드 빈 상태(122:2427·399:4081)의 값이다. 공통 컴포넌트와 화면 프레임 값이 다르면 화면 프레임을 따른다.
 */
type EmptyStateBorderTone = 'subtle' | 'default';

const BORDER_CLASS: Record<EmptyStateBorderTone, string> = {
  subtle: 'border-line3',
  default: 'border-line',
};

interface EmptyStateProps {
  title: string;
  description?: string;
  /** 제목 수준. 기본 2. 화면 제목(h1) 아래 구역 제목(h2) 밑에 놓일 때는 3을 넘긴다. */
  headingLevel?: 2 | 3;
  /** 안쪽 여백·간격. 기본은 Figma 97:307 값(안쪽 24·56, 간격 12), compact는 안쪽 24·48, 간격 10(Figma 108:1340), snug는 안쪽 24·56, 간격 10(Figma 173:1722). */
  spacing?: EmptyStateSpacing;
  /** 테두리 색. 기본 subtle(line3, Consumer 프레임). 대시보드(Business)에서 쓸 때만 default(line)를 넘긴다. */
  borderTone?: EmptyStateBorderTone;
  /** 설명 아래 바로가기·버튼. */
  children?: ReactNode;
}

/**
 * 목록이 비었을 때의 안내 상자. Figma SCR-006 검색 결과 없음(97:251)의 empty(97:307) 모양을 따른다:
 * 흰 바탕, border/subtle 테두리, radius/md, 안쪽 24·56, 간격 12, 제목 Heading/H3, 설명 Body/Default(text/sub).
 * 모바일 프레임이 없어 좁은 화면에서도 같은 값을 쓰고 글은 줄바꿈한다.
 * 마이페이지 주문 없음(108:1340)처럼 여백이 다른 화면은 spacing으로, 제목 수준이 다른 자리는 headingLevel로 맞춘다.
 */
export function EmptyState({
  title,
  description,
  headingLevel = 2,
  spacing = 'default',
  borderTone = 'subtle',
  children,
}: EmptyStateProps) {
  const titleId = useId();
  const Heading = headingLevel === 3 ? 'h3' : 'h2';
  return (
    <section
      aria-labelledby={titleId}
      className={cx(
        'flex flex-col items-center rounded-md border bg-surface text-center break-keep',
        BORDER_CLASS[borderTone],
        SPACING_CLASS[spacing],
      )}
    >
      <Heading id={titleId} className="text-h3 text-fg">
        {title}
      </Heading>
      {description && <p className="text-body text-sub">{description}</p>}
      {children}
    </section>
  );
}
