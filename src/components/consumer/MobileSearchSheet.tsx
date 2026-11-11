import { useEffect, useId, useRef } from 'react';
import { Icon, ModalFrame } from '../ui';
import { cx, FOCUS_RING } from '../ui/classNames';
import { useCloseAtDesktopWidth } from './useCloseAtDesktopWidth';
import { SearchField } from './SearchField';

export interface MobileSearchSheetProps {
  /** 지금 검색어. 있으면 입력칸에 채워 연다. */
  keyword?: string;
  /** 검색어 제출(앞뒤 공백을 지운 빈 값이 아닌 검색어). 닫는 일은 부모가 한다. */
  onSubmit: (keyword: string) => void;
  /** 닫기 요청: 뒤로 버튼, Esc. */
  onClose: () => void;
}

/**
 * 모바일 검색 전체 화면(Figma 장보기 · 모바일 검색 · 390). 모바일 헤더의 검색 아이콘을 누르면 화면 전체로 열린다.
 * 카테고리 전체 화면(CategorySheet, 187:2159)과 같은 틀이다: 위에 54 안팎의 바(아래 테두리 border/subtle),
 * 그 아래 본문. 바는 왼쪽 뒤로(Icon/Back 24) + 검색 입력(데스크톱 헤더와 같은 SearchField).
 * 열리면 입력칸에 포커스가 간다. 닫히면 ModalFrame이 연 요소(검색 아이콘)로 포커스를 돌려준다.
 * 최근 검색어·추천은 근거가 없어 두지 않는다.
 */
export function MobileSearchSheet({ keyword, onSubmit, onClose }: MobileSearchSheetProps) {
  useCloseAtDesktopWidth(onClose);
  const titleId = useId();
  const inputRef = useRef<HTMLInputElement>(null);

  // 대화상자가 열린 뒤(ModalFrame 효과 다음)에 입력칸으로 포커스를 옮긴다. 대화상자는 첫 포커스 가능 요소(뒤로 버튼)에 먼저 준다.
  useEffect(() => {
    inputRef.current?.focus();
  }, []);

  return (
    <ModalFrame onClose={onClose} labelledBy={titleId} paddingClassName="p-0">
      <div className="flex h-full w-full flex-col bg-surface">
        <h2 id={titleId} className="sr-only">
          상품 검색
        </h2>
        <div className="flex items-center gap-3 border-b border-line3 px-4 py-2">
          <button
            type="button"
            aria-label="닫기"
            onClick={onClose}
            // hover 규칙 2(흰 바탕 조작 요소 → bg/sunken)
            className={cx('flex shrink-0 rounded-xs hover:bg-sunk', FOCUS_RING)}
          >
            <Icon name="back" className="text-fg" />
          </button>
          <SearchField
            keyword={keyword}
            onSubmit={onSubmit}
            inputRef={inputRef}
            className="flex-1"
          />
        </div>
        <p className="p-4 text-body-sm text-cap">상품 이름이나 키워드로 찾아 보세요.</p>
      </div>
    </ModalFrame>
  );
}
