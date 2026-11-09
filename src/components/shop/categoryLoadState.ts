import type { LoadError } from './LoadErrorNotice';

/**
 * 분류 목록(GET /categories) 조회 상태. 헤더 카테고리 메뉴·모바일 카테고리 화면·장보기 분류 칩이 같은 모양으로 받는다.
 * 분류를 불러오는 중이거나 실패해도 상품 목록 같은 화면의 나머지는 그대로 쓴다.
 */
export interface CategoryLoadState {
  /** 분류 목록을 처음 불러오는 중. */
  isLoading?: boolean;
  /** 조회 실패. 있으면 오류 상태다. 받은 목록이 있으면 넘기지 않는다. */
  error?: LoadError;
  /** 다시 불러오기. 없으면 버튼을 두지 않는다. */
  onRetry?: () => void;
}

/** 분류 조회 실패의 제목. 같은 화면의 상품 목록 오류와 구분한다. Figma에 없는 문구다. */
export const CATEGORY_LOAD_ERROR_TITLE = '카테고리를 불러오지 못했어요';

/** 오류에 분류 조회 실패 제목을 붙인다. 없으면 undefined. */
export function withCategoryErrorTitle(error: LoadError | undefined): LoadError | undefined {
  return error && { ...error, title: CATEGORY_LOAD_ERROR_TITLE };
}
