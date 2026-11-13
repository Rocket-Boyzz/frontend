import { useState } from 'react';

/** 다음 쪽을 불러오는 동안 알림 영역에 두는 문구. */
export const LOADING_MORE_MESSAGE = '상품을 더 불러오는 중';

/** 다음 쪽을 불러온 뒤 알림 영역에 두는 문구. */
export function loadedMoreMessage(addedCount: number): string {
  return `${addedCount}개 더 불러왔어요`;
}

interface LoadMoreState {
  wasLoading: boolean;
  /** 불러오기를 시작할 때의 목록 길이. */
  startCount: number;
  message: string;
  /** 불러오기를 마친 때의 목록 길이. 그 뒤 목록이 바뀌면(분류·검색 변경) 문구를 거둔다. */
  settledCount: number | null;
}

/**
 * "더 보기"의 결과를 화면 읽기 프로그램에 알릴 문구(WCAG 4.1.3).
 * 불러오는 중이면 진행 문구, 끝나면 "N개 더 불러왔어요", 그 밖에는 빈 문구다.
 * 알림 영역(role="status")은 늘 그려 두고 이 문구만 바꿔 넣어야 새 문구가 읽힌다.
 * 렌더 중 상태 보정(React 문서의 "props 변화에 따라 상태 조정")이라 효과를 쓰지 않는다.
 */
export function useLoadMoreMessage(isLoadingMore: boolean, count: number): string {
  const [state, setState] = useState<LoadMoreState>({
    wasLoading: false,
    startCount: count,
    message: '',
    settledCount: null,
  });

  if (isLoadingMore && !state.wasLoading) {
    setState({
      wasLoading: true,
      startCount: count,
      message: LOADING_MORE_MESSAGE,
      settledCount: null,
    });
  } else if (!isLoadingMore && state.wasLoading) {
    const added = count - state.startCount;
    setState({
      wasLoading: false,
      startCount: count,
      message: added > 0 ? loadedMoreMessage(added) : '',
      settledCount: count,
    });
  }

  if (!isLoadingMore && state.settledCount !== null && state.settledCount !== count) return '';
  return state.message;
}
