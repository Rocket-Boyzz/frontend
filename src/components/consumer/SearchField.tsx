import { type FormEvent, type Ref } from 'react';
import { MAX_KEYWORD_LENGTH } from '../shop/productPaths';
import { Icon } from '../ui';
import { cx, FOCUS_RING, PRESS_CLASS } from '../ui/classNames';

/** 검색창 안내 문구(Header/Consumer 93:65). */
export const CONSUMER_SEARCH_PLACEHOLDER = '어떤 상품을 찾고 계신가요?';

export interface SearchFieldProps {
  /** 지금 검색어. 입력칸에 처음 채워 보여 준다. 바뀌면 새로 채우려면 부모가 key를 바꾼다. */
  keyword?: string;
  /** 제출. 앞뒤 공백을 지운 검색어만 넘긴다. 빈 검색어는 넘기지 않는다. */
  onSubmit?: (keyword: string) => void;
  /** 입력칸 접근(포커스 이동용). */
  inputRef?: Ref<HTMLInputElement>;
  /** 너비를 정하는 클래스. 모바일 검색 전체 화면은 남는 너비를 채우고(flex-1), 데스크톱 헤더는 고정 너비를 준다. */
  className?: string;
}

/**
 * 소비자 검색 입력(Header/Consumer search 93:64): 높이 48, 안쪽 위치 20·8, action/point 2px 테두리의 알약 모양,
 * 오른쪽에 action/primary 36px 검색 버튼. 데스크톱 헤더와 모바일 검색 전체 화면이 같이 쓴다.
 * 빈 검색어(공백 포함)는 제출하지 않는다. 공백뿐이던 칸은 비우고 다시 입력하게 포커스를 둔다.
 */
export function SearchField({ keyword, onSubmit, inputRef, className }: SearchFieldProps) {
  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const input = event.currentTarget.elements.namedItem('keyword');
    if (!(input instanceof HTMLInputElement)) return;
    const trimmed = input.value.trim();
    if (!trimmed) {
      input.value = '';
      input.focus();
      return;
    }
    onSubmit?.(trimmed);
  }

  return (
    <form
      role="search"
      onSubmit={handleSubmit}
      className={cx(
        'flex h-12 min-w-0 items-center gap-2 rounded-full border-2 border-point bg-surface pr-2 pl-5 focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-primary',
        className,
      )}
    >
      <input
        ref={inputRef}
        type="text"
        enterKeyHint="search"
        name="keyword"
        // 서버가 50자를 넘는 검색어를 400으로 거절한다. 입력칸 단위(UTF-16)라 이모지는 더 일찍 막히지만 서버 한도를 넘지는 않는다.
        maxLength={MAX_KEYWORD_LENGTH}
        defaultValue={keyword}
        aria-label="상품 검색"
        placeholder={CONSUMER_SEARCH_PLACEHOLDER}
        className="min-w-0 flex-1 bg-transparent text-body-lg text-fg outline-none placeholder:text-cap"
      />
      <button
        type="submit"
        aria-label="검색"
        // hover 규칙 1(action/primary-hover).
        // 검색 실행은 이 화면의 주요 행동이라 누름 효과를 준다(ROC-277).
        className={cx(
          'flex size-9 shrink-0 items-center justify-center rounded-full bg-primary text-on-primary hover:bg-primary-d',
          PRESS_CLASS,
          FOCUS_RING,
        )}
      >
        <Icon name="search" />
      </button>
    </form>
  );
}
