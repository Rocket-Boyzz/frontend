import { type KeyboardEvent, type FocusEvent, useEffect, useId, useRef, useState } from 'react';
import { Link } from 'react-router';
import type { CategoryItem } from '../../pages/biz/productCreateTypes';
import type { CategoryLoadState } from '../shop/categoryLoadState';
import { CategoryLoadStatus } from '../shop/CategoryLoadStatus';
import { buildCategoryTree, openChildren, pickActiveMiddle } from '../shop/categoryTree';
import { shopCategoryPath } from '../shop/productPaths';
import { ExitPresence, Icon } from '../ui';
import { cx, FOCUS_RING } from '../ui/classNames';
import { STICKY_HEADER_ATTRIBUTE } from './consumerMenu';
import { withParticle } from '../../utils/koreanParticle';

export interface CategoryMenuProps {
  /** GET /categories 응답의 items(평평한 목록). */
  categories: readonly CategoryItem[];
  /** 분류 목록을 불러오는 중이거나 실패했을 때 중분류 칸에 그 상태를 보여 준다(ROC-36). */
  loadState?: CategoryLoadState;
  /**
   * 화면 상태 미리보기용. 있으면 메뉴를 열린 채로 시작하고, 값이 있으면 그 중분류의 소분류를 보여 준다.
   * 실제 화면에서는 쓰지 않는다(마우스를 올려야 열린다).
   */
  preview?: { activeCategoryId?: number };
}

/** 키보드로 누른 클릭은 detail이 0이다. 마우스 클릭은 1 이상이다. */
function isKeyboardClick(detail: number): boolean {
  return detail === 0;
}

/** 딤 요소를 다시 찾는 선택자. 스크롤로 고정 헤더의 위치가 바뀔 때 시작 위치를 다시 맞춘다. 딤 요소의 data-category-dim 속성과 같아야 한다. */
const DIM_SELECTOR = '[data-category-dim]';

/**
 * 딤을 헤더 바로 아래부터 화면 끝까지 깐다(Figma dim 187:2085는 헤더 아래 전체).
 * 문서 높이를 늘리지 않으려고 fixed로 두고, 시작 위치만 헤더 아래 끝에서 읽어 맞춘다.
 * 헤더 중 로고·검색·메뉴 줄만 스크롤에 고정되므로(ROC-336) 기준은 <header> 전체가 아니라 그 고정 줄이다.
 */
function placeBelowHeader(node: HTMLElement | null) {
  const stickyBar = node?.closest(`[${STICKY_HEADER_ATTRIBUTE}]`);
  if (node && stickyBar) node.style.top = `${stickyBar.getBoundingClientRect().bottom}px`;
}

const MIDDLE_ITEM_CLASS = cx(
  'flex items-center justify-between rounded-md px-3 py-2.25 text-body-sm text-fg2',
  FOCUS_RING,
);

/**
 * 데스크톱 헤더의 '카테고리' 버튼과 3단 펼침 메뉴(Category Mega Menu 185:107, 홈 187:1756·장보기 187:1965).
 * 버튼에 마우스를 올리면 펼쳐지고(버튼은 action/primary), 버튼·메뉴 밖으로 나가면 닫힌다. 아래 화면은 딤으로 살짝 어둡게 한다.
 * 마우스가 없는 사용자를 위해 키보드(Enter·Space·↓)와 터치로도 열고, Esc·바깥 누르기·포커스 이탈로 닫는다.
 * 키보드로는 중분류에서 →로 소분류, ←로 중분류에 돌아온다.
 * 분류는 모두 링크다(`/shop?categoryId=…`). 누르면 메뉴를 닫는다(헤더는 화면을 오가도 유지되므로).
 *
 * Figma의 '신상품 N개 · 보러 가기' 바로가기는 만들지 않았다. 테스트 상품을 기존 상품과 구분해 보여 주지 않는다는
 * 결정(FR-023·D21, 홈 상품 섹션 ADR)과 맞지 않고, 목록 API에도 신상품 수가 없다.
 */
export function CategoryMenu({ categories, loadState, preview }: CategoryMenuProps) {
  const [isOpen, setIsOpen] = useState(preview !== undefined);
  const [activeMiddleId, setActiveMiddleId] = useState(preview?.activeCategoryId);
  const rootRef = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const middleListRef = useRef<HTMLUListElement>(null);
  const subListRef = useRef<HTMLUListElement>(null);
  const panelId = useId();

  // 메뉴 밖을 누르면 닫는다(터치에는 마우스가 나가는 일이 없다). 열려 있는 동안만 문서에서 듣는다.
  useEffect(() => {
    if (!isOpen) return;
    function handlePointerDown(event: PointerEvent) {
      if (event.target instanceof Node && !rootRef.current?.contains(event.target)) {
        setIsOpen(false);
      }
    }
    // 열린 채로 스크롤하면 안내 띠가 올라가며 헤더 아래 끝이 위로 움직이므로 딤 시작 위치를 따라 맞춘다.
    function handleViewportChange() {
      placeBelowHeader(rootRef.current?.querySelector<HTMLElement>(DIM_SELECTOR) ?? null);
    }
    document.addEventListener('pointerdown', handlePointerDown);
    window.addEventListener('scroll', handleViewportChange, { passive: true });
    window.addEventListener('resize', handleViewportChange);
    return () => {
      document.removeEventListener('pointerdown', handlePointerDown);
      window.removeEventListener('scroll', handleViewportChange);
      window.removeEventListener('resize', handleViewportChange);
    };
  }, [isOpen]);

  // 대분류는 운영 여부와 관계없이 모두 그린다(준비 중 표시).
  const majors = buildCategoryTree(categories);
  // 지금은 식품 하나만 운영하므로 대분류 선택은 첫 운영 대분류로 정한다. 운영 대분류가 늘면 고르는 상태가 필요하다.
  const activeMajor = majors.find((major) => major.category.isOpen);
  const middles = activeMajor ? openChildren(activeMajor) : [];
  const activeMiddle = pickActiveMiddle(middles, activeMiddleId);
  const subs = activeMiddle ? openChildren(activeMiddle) : [];

  function open() {
    setIsOpen(true);
  }

  function close() {
    setIsOpen(false);
  }

  function handleKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    if (event.key === 'Escape' && isOpen) {
      close();
      buttonRef.current?.focus();
    } else if (event.key === 'ArrowDown' && event.target === buttonRef.current) {
      event.preventDefault();
      open();
    }
  }

  function handleBlur(event: FocusEvent<HTMLDivElement>) {
    // 눌러서 포커스가 빈 곳으로 옮겨 가는 경우(relatedTarget 없음)는 닫지 않는다. 다른 요소로 옮겨 갈 때만 닫는다.
    const next = event.relatedTarget;
    if (next instanceof Node && !rootRef.current?.contains(next)) close();
  }

  // Tab은 중분류를 모두 거쳐야 소분류에 닿으므로, 중분류에서 → 키로 그 소분류 첫 링크로 가고 ← 키로 돌아온다.
  function handleMiddleKeyDown(event: KeyboardEvent<HTMLAnchorElement>) {
    if (event.key !== 'ArrowRight') return;
    const firstSub = subListRef.current?.querySelector('a');
    if (!firstSub) return;
    event.preventDefault();
    firstSub.focus();
  }

  function handleSubKeyDown(event: KeyboardEvent<HTMLAnchorElement>) {
    if (event.key !== 'ArrowLeft') return;
    const middle = middleListRef.current?.querySelector<HTMLAnchorElement>('a[aria-current]');
    if (!middle) return;
    event.preventDefault();
    middle.focus();
  }

  function handleButtonClick(event: { detail: number }) {
    // 마우스는 올리는 순간 이미 열려 있으므로 누르면 열린 채로 둔다. 키보드만 열고 닫는 토글이다.
    setIsOpen((current) => (isKeyboardClick(event.detail) ? !current : true));
  }

  return (
    <div
      ref={rootRef}
      onMouseEnter={open}
      onMouseLeave={close}
      onKeyDown={handleKeyDown}
      onBlur={handleBlur}
      // 헤더 아래 테두리(1px) 틈을 이 요소의 일부로 이어, 마우스가 버튼에서 메뉴로 내려갈 때 닫히지 않게 한다.
      className="relative shrink-0 after:absolute after:inset-x-0 after:top-full after:h-px"
    >
      <button
        ref={buttonRef}
        type="button"
        aria-expanded={isOpen}
        aria-controls={isOpen ? panelId : undefined}
        onClick={handleButtonClick}
        // 열리면 action/primary(Figma 187:1965). 닫혀 있을 때는 색 바탕 조작 요소라 hover는 상태 레이어(규칙 3).
        className={cx(
          'flex items-center gap-2 px-5 py-3 text-nav text-on-ink',
          isOpen ? 'bg-primary' : 'bg-ink hover:state-dim',
          FOCUS_RING,
        )}
      >
        <Icon name="menu" />
        카테고리
      </button>
      {/* 닫을 때 퇴장 애니메이션(150ms)이 끝나기 전까지 딤과 메뉴를 그대로 그린다(ROC-277). 퇴장 중에는 눌리지 않는다. */}
      <ExitPresence show={isOpen}>
        {(isExiting) => (
          <>
            <div
              ref={placeBelowHeader}
              data-category-dim=""
              aria-hidden="true"
              className={cx(
                'pointer-events-none fixed inset-x-0 bottom-0 z-10 bg-menu-dim',
                'motion-safe:animate-dim-in motion-safe:data-closing:animate-dim-out',
              )}
              data-closing={isExiting ? '' : undefined}
            />
            <nav
              id={panelId}
              aria-label="전체 카테고리"
              // 메뉴 위 테두리는 헤더 아래 테두리(1px) 바로 아래에서 시작한다(Figma top 184).
              data-closing={isExiting ? '' : undefined}
              className={cx(
                'absolute top-[calc(100%+1px)] left-0 z-20 flex w-max overflow-hidden rounded-b-2xl border border-line3 bg-surface shadow-modal',
                'motion-safe:animate-pop-in motion-safe:data-closing:animate-pop-out',
                isExiting && 'pointer-events-none',
              )}
            >
              <div className="flex w-55 shrink-0 flex-col gap-1 self-stretch bg-sunk px-3 py-5">
                <div className="flex flex-col gap-0.5 px-2 pb-3">
                  <p className="text-body-strong text-fg">전체 카테고리</p>
                  {activeMajor && (
                    <p className="text-caption text-cap">
                      지금은 {withParticle(activeMajor.category.name, '을', '를')} 운영해요
                    </p>
                  )}
                </div>
                {majors.map(({ category }) =>
                  category.isOpen ? (
                    <button
                      key={category.id}
                      type="button"
                      aria-pressed={category.id === activeMajor?.category.id}
                      className={cx(
                        'flex items-center justify-between rounded-tile bg-surface p-3 text-body-strong shadow-menu-item',
                        FOCUS_RING,
                      )}
                    >
                      <span className="text-fg">{category.name}</span>
                      <Icon name="next" size={16} className="text-primary" />
                    </button>
                  ) : (
                    <div
                      key={category.id}
                      className="flex items-center justify-between rounded-tile p-3 text-cap"
                    >
                      <span className="text-body">{category.name}</span>
                      <span className="text-badge">준비 중</span>
                    </div>
                  ),
                )}
              </div>
              <div className="w-65 shrink-0 border-r border-line3 px-3 py-4">
                {middles.length === 0 ? (
                  loadState?.isLoading || loadState?.error ? (
                    <CategoryLoadStatus {...loadState} />
                  ) : (
                    <p className="px-3 py-2.25 text-body-sm text-cap">보여 줄 카테고리가 없어요</p>
                  )
                ) : (
                  <ul ref={middleListRef} aria-label="중분류" className="flex flex-col gap-0.5">
                    {middles.map(({ category }) => {
                      const isActive = category.id === activeMiddle?.category.id;
                      return (
                        <li key={category.id}>
                          <Link
                            to={shopCategoryPath(category.id)}
                            aria-current={isActive ? 'true' : undefined}
                            onMouseEnter={() => setActiveMiddleId(category.id)}
                            onFocus={() => setActiveMiddleId(category.id)}
                            onKeyDown={handleMiddleKeyDown}
                            onClick={close}
                            // 마우스를 올린 중분류는 연보라 바탕에 굵은 primary 글자(Figma 185:139).
                            className={cx(
                              MIDDLE_ITEM_CLASS,
                              isActive && 'bg-tint text-body-strong text-primary-ink',
                            )}
                          >
                            {category.name}
                            {isActive && <Icon name="next" size={16} />}
                          </Link>
                        </li>
                      );
                    })}
                  </ul>
                )}
              </div>
              {activeMiddle && (
                <div className="flex w-110 shrink-0 flex-col gap-4 px-6 py-5">
                  <div className="flex items-center justify-between">
                    <h2 className="text-h3 text-fg">{activeMiddle.category.name}</h2>
                    <Link
                      to={shopCategoryPath(activeMiddle.category.id)}
                      onClick={close}
                      className={cx(
                        'inline-flex items-center rounded-xs text-body-sm-strong text-primary hover:text-primary-d',
                        FOCUS_RING,
                      )}
                    >
                      전체보기
                      <Icon name="next" size={16} />
                    </Link>
                  </div>
                  {subs.length > 0 && (
                    <ul ref={subListRef} aria-label="소분류" className="flex flex-wrap gap-2">
                      {subs.map(({ category }) => (
                        <li key={category.id}>
                          <Link
                            to={shopCategoryPath(category.id)}
                            onClick={close}
                            onKeyDown={handleSubKeyDown}
                            // hover 규칙 2(흰 바탕 조작 요소 → bg/sunken). 칸 너비 186은 Figma(185:154) 값이다.
                            className={cx(
                              'block h-10 w-46.5 rounded-tile border border-line3 bg-surface px-3.5 py-2.5 text-body-sm text-fg hover:bg-sunk',
                              FOCUS_RING,
                            )}
                          >
                            {category.name}
                          </Link>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              )}
            </nav>
          </>
        )}
      </ExitPresence>
    </div>
  );
}
