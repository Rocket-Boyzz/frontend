import { useId, useState } from 'react';
import { Link } from 'react-router';
import type { CategoryItem } from '../../pages/biz/productCreateTypes';
import type { CategoryLoadState } from '../shop/categoryLoadState';
import { CategoryLoadStatus } from '../shop/CategoryLoadStatus';
import { buildCategoryTree, openChildren, pickActiveMiddle } from '../shop/categoryTree';
import { shopCategoryPath } from '../shop/productPaths';
import { Icon, ModalFrame, TabChip } from '../ui';
import { cx, FOCUS_RING, ICON_BUTTON_CLASS } from '../ui/classNames';
import { useCloseAtDesktopWidth } from './useCloseAtDesktopWidth';

export interface CategorySheetProps {
  /** GET /categories 응답의 items(평평한 목록). */
  categories: readonly CategoryItem[];
  /** 분류 목록을 불러오는 중이거나 실패했을 때 오른쪽 칸에 그 상태를 보여 준다(ROC-36). */
  loadState?: CategoryLoadState;
  /** 닫기 요청: X 버튼, Esc, 분류 링크를 누를 때. 닫는 일(열림 상태 변경)은 부모가 한다. */
  onClose: () => void;
}

/**
 * 모바일 카테고리 전체 화면(Figma 카테고리 전체 · 모바일 390, 187:2159). 마우스 오버가 없어 데스크톱 펼침 메뉴 대신
 * 화면 전체로 열고 X로 닫는다(2026-10-29 확정). 여는 곳은 두 군데다: 모바일 공통 헤더의 카테고리 버튼(ROC-341)과
 * 장보기 분류 칩 줄 맨 앞 '카테고리' 칩.
 * 위에서부터 제목·X, 대분류 탭, 왼쪽 중분류 목록과 오른쪽 소분류 목록이다. 중분류는 눌러서 고르고, 소분류·'전체'는 링크다.
 * 대화상자 동작(포커스 가두기·Esc·배경 스크롤 막기)은 ModalFrame이 맡는다.
 */
export function CategorySheet({ categories, loadState, onClose }: CategorySheetProps) {
  useCloseAtDesktopWidth(onClose);
  const [activeMiddleId, setActiveMiddleId] = useState<number>();
  const titleId = useId();

  const majors = buildCategoryTree(categories);
  // 지금은 식품 하나만 운영하므로 첫 운영 대분류를 보여 준다(데스크톱 메뉴와 같다).
  const activeMajor = majors.find((major) => major.category.isOpen);
  const middles = activeMajor ? openChildren(activeMajor) : [];
  const activeMiddle = pickActiveMiddle(middles, activeMiddleId);
  const subs = activeMiddle ? openChildren(activeMiddle) : [];

  return (
    <ModalFrame onClose={onClose} labelledBy={titleId} paddingClassName="p-0">
      <div className="flex h-full w-full flex-col bg-surface">
        <div className="flex items-center justify-between border-b border-line3 px-4 py-3.5">
          <h2 id={titleId} className="text-h3 text-fg">
            카테고리
          </h2>
          <button
            type="button"
            aria-label="닫기"
            onClick={onClose}
            className={cx(ICON_BUTTON_CLASS, 'text-fg')}
          >
            <Icon name="close" />
          </button>
        </div>
        <div role="group" aria-label="대분류" className="flex gap-2 overflow-x-auto px-4 py-3">
          {majors.map(({ category }) =>
            category.isOpen ? (
              <TabChip key={category.id} selected={category.id === activeMajor?.category.id}>
                {category.name}
              </TabChip>
            ) : (
              <TabChip key={category.id} disabled>
                {category.name} · 준비 중
              </TabChip>
            ),
          )}
        </div>
        <div className="flex min-h-0 flex-1">
          <div className="w-33 shrink-0 overflow-y-auto overscroll-contain bg-sunk">
            {middles.length > 0 && (
              <ul aria-label="중분류">
                {middles.map(({ category }) => {
                  const isActive = category.id === activeMiddle?.category.id;
                  return (
                    <li key={category.id}>
                      <button
                        type="button"
                        aria-pressed={isActive}
                        onClick={() => setActiveMiddleId(category.id)}
                        // 고른 중분류는 흰 바탕에 왼쪽 3px primary 선(Figma 187:2187).
                        className={cx(
                          'w-full px-3 py-3.25 text-left text-body-sm text-fg2',
                          isActive &&
                            'border-l-3 border-primary bg-surface text-body-sm-strong text-primary',
                          FOCUS_RING,
                        )}
                      >
                        {category.name}
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
          <div className="min-w-0 flex-1 overflow-y-auto overscroll-contain p-4">
            {activeMiddle ? (
              <>
                <div className="flex items-center justify-between pb-2">
                  <h3 className="text-body-strong text-fg">{activeMiddle.category.name}</h3>
                  <Link
                    to={shopCategoryPath(activeMiddle.category.id)}
                    onClick={onClose}
                    className={cx(
                      'inline-flex items-center rounded-xs text-body-sm-strong text-primary',
                      FOCUS_RING,
                    )}
                  >
                    전체
                    <Icon name="next" size={16} />
                  </Link>
                </div>
                {subs.length > 0 && (
                  <ul aria-label="소분류">
                    {subs.map(({ category }) => (
                      <li key={category.id}>
                        <Link
                          to={shopCategoryPath(category.id)}
                          onClick={onClose}
                          className={cx(
                            'flex items-start justify-between border-b border-line3 px-1 py-3 text-body-sm text-fg',
                            FOCUS_RING,
                          )}
                        >
                          {category.name}
                          <Icon name="next" size={16} className="text-cap" />
                        </Link>
                      </li>
                    ))}
                  </ul>
                )}
              </>
            ) : loadState?.isLoading || loadState?.error ? (
              <CategoryLoadStatus {...loadState} />
            ) : (
              <p className="text-body-sm text-cap">보여 줄 카테고리가 없어요</p>
            )}
          </div>
        </div>
      </div>
    </ModalFrame>
  );
}
