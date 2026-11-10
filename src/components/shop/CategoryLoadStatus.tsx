import { type CategoryLoadState, withCategoryErrorTitle } from './categoryLoadState';
import { LoadErrorNotice } from './LoadErrorNotice';

/**
 * 카테고리 메뉴·모바일 카테고리 화면 안에서 분류 목록이 없을 때 보이는 상태(불러오는 중·오류). 둘 다 아니면 아무것도 그리지 않는다.
 * Figma에 분류 목록의 로딩·오류 프레임이 없어 메뉴의 빈 문구 모양(text-body-sm text-cap)과 공통 LoadErrorNotice로 만들었다.
 */
export function CategoryLoadStatus({ isLoading, error, onRetry }: CategoryLoadState) {
  if (error) {
    return <LoadErrorNotice error={withCategoryErrorTitle(error) ?? error} onRetry={onRetry} />;
  }
  if (isLoading) {
    return (
      <p role="status" className="px-3 py-2.25 text-body-sm text-cap">
        카테고리를 불러오는 중이에요
      </p>
    );
  }
  return null;
}
