import {
  type FocusEvent,
  type KeyboardEvent as ReactKeyboardEvent,
  type MouseEvent,
  type PointerEvent,
  useEffect,
  useId,
  useRef,
  useState,
} from 'react';
import { Link } from 'react-router';
import { CategorySheet } from '../../components/consumer/CategorySheet';
import { CONSUMER_CONTAINER_CLASS } from '../../components/consumer/consumerMenu';
import {
  type CategoryLoadState,
  withCategoryErrorTitle,
} from '../../components/shop/categoryLoadState';
import { EmptyState } from '../../components/shop/EmptyState';
import { type LoadError, LoadErrorNotice } from '../../components/shop/LoadErrorNotice';
import {
  PRODUCT_GRID_CLASS,
  ProductCard,
  ProductCardSkeleton,
} from '../../components/shop/ProductCard';
import { shopCategoryPath } from '../../components/shop/productPaths';
import type { ProductCategory, ProductSummary } from '../../components/shop/productTypes';
import { SubcategoryPanel } from '../../components/shop/SubcategoryPanel';
import {
  Button,
  buttonClassName,
  ExitPresence,
  Icon,
  SkeletonGroup,
  TabChip,
  tabChipClassName,
} from '../../components/ui';
import { cx } from '../../components/ui/classNames';
import { ROUTES } from '../../routes/paths';
import { useDocumentTitle } from '../../routes/useDocumentTitle';
import { useLoadMoreMessage } from './useLoadMoreMessage';
import type { CategoryItem } from '../biz/productCreateTypes';

const SCREEN_ID = 'SCR-006';

/** 첫 화면 자리표시 카드 수(데스크톱 2줄). 모바일은 앞의 4개(2줄)만 보인다. */
const LOADING_CARD_COUNT = 8;
const MOBILE_LOADING_CARD_COUNT = 4;
/** 다음 페이지를 불러오는 동안 목록 끝에 붙이는 자리표시 카드 수(데스크톱 1줄). 모바일은 2개. */
const LOADING_MORE_CARD_COUNT = 4;
const MOBILE_LOADING_MORE_CARD_COUNT = 2;

export interface ShopPageProps {
  /** 분류 칩(네이버 중분류, D3). '전체' 칩은 화면이 맨 앞에 둔다. 분류 목록은 GET /categories. */
  categories?: readonly ProductCategory[];
  /** 고른 분류 id. null이면 '전체'. */
  selectedCategoryId?: number | null;
  /** 분류 칩 선택. null은 '전체'. */
  onSelectCategory?: (categoryId: number | null) => void;
  /**
   * 고른 중분류(selectedCategoryId)의 소분류(운영 중인 것만, ROC-232). 있으면 선택한 중분류 칩 글자 끝에 ▾를 두고,
   * 그 칩을 누르거나 마우스를 올리면 소분류 패널이 열린다(Figma 545:3364). 비어 있으면(소분류 없음·모두 준비 중·
   * 중분류를 고르지 않음) 화살표도 패널도 없다. 분류를 불러오는 중이거나 실패했을 때도 없다.
   */
  subcategories?: readonly ProductCategory[];
  /**
   * 고른 소분류 id. subcategories에 있으면 선택한 중분류 칩에 "중분류 › 소분류"로 함께 쓰고, 패널에서 중분류 칩 다음 맨 앞에서 선택 표시한다.
   * null이거나 목록에 없는 id(준비 중 소분류)면 선택된 소분류가 없는 것이라 칩에는 중분류 이름만 쓰고 패널의 중분류 칩이 선택 상태다.
   */
  selectedSubcategoryId?: number | null;
  /** 패널에서 소분류 칩 선택. 패널은 닫힌다. 패널 첫 칩(중분류 전체)은 onSelectCategory(중분류 id)로 알린다. */
  onSelectSubcategory?: (subcategoryId: number) => void;
  /** 패널을 처음부터 열어 그린다. 열림 상태 미리보기(Figma 545:3295)용이고 기본은 닫힘이다. */
  isSubcategoryPanelDefaultOpen?: boolean;
  /** 지금 검색 중인 검색어(앞뒤 공백 없음). 있으면 제목이 “검색어” 검색 결과로 바뀐다(Figma 97:251). */
  keyword?: string;
  /** 모바일 '카테고리' 칩을 눌렀을 때. 열림 상태는 부모가 정한다(isCategoryMenuOpen). */
  onOpenCategoryMenu?: () => void;
  /** 모바일 카테고리 전체 화면(Figma 187:2159)에 보여 줄 분류 전체(GET /categories의 items). */
  categoryItems?: readonly CategoryItem[];
  /**
   * 분류 목록(GET /categories) 조회 상태. 불러오는 중이면 분류 칩 자리에 자리표시를, 실패하면 칩 줄 아래에 오류 안내를 보인다.
   * 분류가 없어도 '전체'와 상품 목록은 그대로 쓴다. Figma에 이 상태의 프레임이 없어 기존 로딩·오류 모양으로 만들었다.
   */
  categoryLoad?: CategoryLoadState;
  /** 카테고리 전체 화면이 열려 있으면 true. */
  isCategoryMenuOpen?: boolean;
  /** 카테고리 전체 화면 닫기(X·Esc·분류 링크). */
  onCloseCategoryMenu?: () => void;
  products?: readonly ProductSummary[];
  /** 전체 상품 수. 있으면 "상품 N개"로 보여 준다. 목록 API 응답에는 없다. 검색 결과 없음이면 0으로 안다. */
  totalCount?: number;
  /** 첫 페이지 불러오는 중. */
  isLoading?: boolean;
  /** 조회 실패. 있으면 오류 상태다(message가 없으면 기본 문구). 서버 오류의 message·requestId를 넘긴다. */
  error?: LoadError;
  onRetry?: () => void;
  /** 다음 페이지가 있으면 true. 목록 끝에 '상품 더 보기' 버튼을 둔다. */
  hasMore?: boolean;
  /** 다음 페이지 불러오는 중. 버튼 대신 자리표시 카드를 붙인다. */
  isLoadingMore?: boolean;
  /** 다음 페이지 불러오기(cursor 페이지네이션). */
  onLoadMore?: () => void;
}

interface CategoryChipsProps {
  categories: readonly ProductCategory[];
  selectedCategoryId: number | null;
  onSelectCategory?: (categoryId: number | null) => void;
  onOpenCategoryMenu?: () => void;
  /** 분류를 불러오는 중이면 칩 자리표시를 그린다. */
  isCategoriesLoading?: boolean;
  /** 고른 중분류의 소분류. 비어 있으면 선택한 칩에 화살표와 패널이 없다. */
  subcategories: readonly ProductCategory[];
  selectedSubcategoryId: number | null;
  onSelectSubcategory?: (subcategoryId: number) => void;
  isPanelDefaultOpen?: boolean;
}

/** 마우스가 선택한 칩에서 패널로 옮겨 가는 동안(또는 잠깐 벗어났다 돌아오는 동안) 패널이 닫히지 않게 두는 지연(ms). */
const PANEL_CLOSE_DELAY_MS = 150;
/** 선택한 칩을 스크롤해 보일 때 줄 가장자리와 두는 여유(px). 모바일 화면 가장자리 여백(16)과 같다. */
const SCROLL_MARGIN_PX = 16;

/** 분류 칩 자리표시 너비(Tab Chip 높이 36·pill). 이름 길이가 제각각인 칩처럼 보이게 다르게 둔다. */
const CHIP_SKELETON_WIDTH_CLASSES = ['w-24', 'w-20', 'w-28', 'w-20'];

/**
 * 분류 칩 줄(97:160, 모바일 102:1075). 모바일은 가로 스크롤이고 맨 앞에 '카테고리' 칩과 구분선을 둔다.
 * 모바일 줄은 화면 오른쪽 끝까지 이어 스크롤되게 오른쪽 여백(16px)만큼 넓힌다.
 * 스크롤바는 Figma에 없어 숨긴다(scrollbar-none). 키보드로 칩을 옮겨 다니면 브라우저가 포커스된 칩을 보이게 스크롤한다.
 * 스크롤 줄은 위아래·왼쪽도 잘라내므로, 포커스 외곽선(2px + 간격 2px)이 보이게 4px 안쪽 여백을 두고
 * 같은 크기의 바깥 음수 여백으로 배치를 그대로 둔다.
 * 고른 중분류 칩이 오른쪽 끝에서 잘려 있으면(소분류로 들어오거나 새로 열었을 때) 보이게 스크롤한다(ROC-232).
 * 이미 보이면 움직이지 않고, 가장자리와 16px 여유를 둔다. 페이지가 세로로 움직이지 않게 줄의 scrollLeft만 바꾼다.
 *
 * 소분류가 있는 선택한 중분류 칩(ROC-232): 글자가 "중분류 › 소분류 ▾"이고 패널을 여닫는 버튼이다(aria-expanded·aria-controls).
 * 마우스를 올리면 열리고(칩·패널 밖으로 나가면 닫힘), 누르면(Enter·Space 포함) 열고 다시 누르면 닫는다.
 * hover로 열린 칩을 처음 클릭하면 닫지 않고 열린 채로 고정한다. 고정되면 마우스가 나가도 닫히지 않고,
 * 칩을 다시 누르거나 바깥 누름·Esc·포커스 이탈로 닫는다.
 * 바깥을 누르거나 Esc로도 닫고, 포커스가 칩·패널 밖으로 나가도 닫는다(Esc는 포커스를 칩으로 돌린다).
 * 키보드로 열면 패널의 첫 칩(중분류 칩)으로 포커스를 옮긴다. 패널은 DOM에서 칩 줄 뒤에 있어, 패널 첫 칩의 Shift+Tab은
 * 선택한 칩으로, 마지막 칩의 Tab은 선택한 칩 다음 칩으로 보낸다(칩 줄 끝으로 건너뛰지 않게).
 * 선택하지 않은 다른 중분류 칩은 누르면 바로 그 중분류로 이동하고 패널은 없다. 패널 위치는 이 줄을 감싼 relative 칸 기준이다.
 */
function CategoryChips({
  categories,
  selectedCategoryId,
  onSelectCategory,
  onOpenCategoryMenu,
  isCategoriesLoading = false,
  subcategories,
  selectedSubcategoryId,
  onSelectSubcategory,
  isPanelDefaultOpen = false,
}: CategoryChipsProps) {
  const panelId = useId();
  const rowRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const closeTimerRef = useRef<number | undefined>(undefined);
  const isFocusPanelOnOpenRef = useRef(false);
  // 고정(pin): 클릭·탭·키보드로 열었거나, hover로 열린 칩을 클릭하면 true. 고정된 패널은 마우스가 나가도 닫히지 않는다.
  const isPinnedRef = useRef(false);
  // 패널이 열려 있는 중분류 id.
  const [openCategoryId, setOpenCategoryId] = useState<number | null>(
    isPanelDefaultOpen ? selectedCategoryId : null,
  );
  // 선택한 중분류가 바뀌면 열림 상태를 비운다(다른 중분류로 갔다 돌아왔을 때 저절로 열려 있지 않게).
  const [previousSelectedCategoryId, setPreviousSelectedCategoryId] = useState(selectedCategoryId);
  if (previousSelectedCategoryId !== selectedCategoryId) {
    setPreviousSelectedCategoryId(selectedCategoryId);
    setOpenCategoryId(null);
  }

  const selectedMiddle = categories.find((category) => category.id === selectedCategoryId);
  // 분류 칩이 있고 열린 소분류가 있어야 화살표와 패널이 있다.
  const hasPanel = selectedMiddle !== undefined && subcategories.length > 0;
  const isOpen = hasPanel && openCategoryId === selectedCategoryId;
  const selectedSubcategory = subcategories.find(
    (subcategory) => subcategory.id === selectedSubcategoryId,
  );
  // 분류가 늦게 도착해 고른 칩이 나중에 생겨도 그때 스크롤하도록, 칩이 있는지도 의존성에 둔다.
  const hasSelectedChip = selectedMiddle !== undefined;

  useEffect(() => {
    if (!hasSelectedChip) return;
    const row = rowRef.current;
    const chip = row?.querySelector('[aria-pressed="true"]');
    if (!row || !chip || row.scrollWidth <= row.clientWidth) return;
    const rowRect = row.getBoundingClientRect();
    const chipRect = chip.getBoundingClientRect();
    const hiddenRight = chipRect.right - (rowRect.right - SCROLL_MARGIN_PX);
    const hiddenLeft = rowRect.left + SCROLL_MARGIN_PX - chipRect.left;
    if (hiddenRight > 0) row.scrollTo?.({ left: row.scrollLeft + hiddenRight });
    else if (hiddenLeft > 0) row.scrollTo?.({ left: Math.max(0, row.scrollLeft - hiddenLeft) });
    // 소분류를 고르면 칩 글자가 길어지므로 소분류가 바뀔 때도 다시 보이게 한다.
  }, [selectedCategoryId, hasSelectedChip, selectedSubcategory?.id, selectedSubcategory?.name]);

  // 패널이 열려 있는 동안 바깥 누름·Esc로 닫는다. 키보드로 열었으면 패널의 첫 칩으로 포커스를 옮긴다.
  useEffect(() => {
    if (!isOpen) return;
    if (isFocusPanelOnOpenRef.current) {
      isFocusPanelOnOpenRef.current = false;
      panelRef.current?.querySelector('button')?.focus();
    }
    function handlePointerDown(event: globalThis.PointerEvent) {
      const target = event.target as Node;
      if (triggerRef.current?.contains(target) || panelRef.current?.contains(target)) return;
      setOpenCategoryId(null);
    }
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key !== 'Escape') return;
      setOpenCategoryId(null);
      triggerRef.current?.focus();
    }
    document.addEventListener('pointerdown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('pointerdown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen]);

  useEffect(() => () => window.clearTimeout(closeTimerRef.current), []);

  function cancelScheduledClose() {
    window.clearTimeout(closeTimerRef.current);
  }

  // 마우스만 hover로 열고 닫는다. 터치는 누름(click)으로만 연다(모바일 390은 탭으로만).
  function handlePointerEnter(event: PointerEvent) {
    if (event.pointerType === 'touch' || event.pointerType === 'pen') return;
    cancelScheduledClose();
    if (isOpen) return;
    isPinnedRef.current = false;
    setOpenCategoryId(selectedCategoryId);
  }

  function handlePointerLeave(event: PointerEvent) {
    if (event.pointerType === 'touch' || event.pointerType === 'pen') return;
    cancelScheduledClose();
    if (isPinnedRef.current) return;
    closeTimerRef.current = window.setTimeout(() => setOpenCategoryId(null), PANEL_CLOSE_DELAY_MS);
  }

  function handleSelectedChipClick(event: MouseEvent) {
    cancelScheduledClose();
    if (isOpen) {
      // hover로 열린 상태의 첫 클릭은 닫지 않고 열린 채로 고정한다. 고정된(클릭·탭·키보드로 연) 패널은 다시 누르면 닫는다.
      if (!isPinnedRef.current) {
        isPinnedRef.current = true;
        return;
      }
      setOpenCategoryId(null);
      return;
    }
    isPinnedRef.current = true;
    // detail 0은 Enter·Space 같은 키보드 누름이다. 이때만 패널 안으로 포커스를 보낸다.
    isFocusPanelOnOpenRef.current = event.detail === 0;
    setOpenCategoryId(selectedCategoryId);
  }

  // 포커스가 칩·패널 밖으로 나가면(relatedTarget이 있고 둘 다 아닐 때) 닫는다. 빈 곳을 누른 경우(relatedTarget 없음)는 바깥 누름이 처리한다.
  function handleFocusOut(event: FocusEvent) {
    const next = event.relatedTarget as Node | null;
    if (!next) return;
    if (triggerRef.current?.contains(next) || panelRef.current?.contains(next)) return;
    cancelScheduledClose();
    setOpenCategoryId(null);
  }

  function handlePanelKeyDown(event: ReactKeyboardEvent) {
    if (event.key !== 'Tab') return;
    const buttons = Array.from(panelRef.current?.querySelectorAll('button') ?? []);
    const active = document.activeElement;
    if (event.shiftKey && active === buttons[0]) {
      event.preventDefault();
      triggerRef.current?.focus();
      return;
    }
    const nextChip = triggerRef.current?.nextElementSibling;
    if (!event.shiftKey && active === buttons.at(-1) && nextChip instanceof HTMLElement) {
      event.preventDefault();
      setOpenCategoryId(null);
      nextChip.focus();
    }
  }

  // 패널 첫 칩(중분류 전체). 소분류를 고른 상태에서 중분류 단계로 돌아가는 방법이다.
  function handleSelectMiddle() {
    cancelScheduledClose();
    setOpenCategoryId(null);
    triggerRef.current?.focus();
    if (selectedCategoryId !== null) onSelectCategory?.(selectedCategoryId);
  }

  function handleSelectSubcategory(subcategoryId: number) {
    cancelScheduledClose();
    setOpenCategoryId(null);
    triggerRef.current?.focus();
    onSelectSubcategory?.(subcategoryId);
  }

  return (
    // 데스크톱은 static이라 패널이 분류 칩 줄·상품 수를 감싼 칸(콘텐츠 폭) 기준이고, 모바일은 이 칸(= 콘텐츠 폭) 기준이다.
    <div className="relative xl:static xl:min-w-0">
      <div
        ref={rowRef}
        className="scrollbar-none -my-1 -mr-4 -ml-1 flex items-center gap-2 overflow-x-auto py-1 pr-4 pl-1 xl:m-0 xl:flex-wrap xl:overflow-visible xl:p-0"
      >
        <TabChip onClick={onOpenCategoryMenu} className="xl:hidden">
          <Icon name="menu" size={16} className="text-fg2" />
          카테고리
        </TabChip>
        <div aria-hidden="true" className="h-5 w-px shrink-0 bg-line xl:hidden" />
        <div role="group" aria-label="분류" className="contents">
          <TabChip selected={selectedCategoryId === null} onClick={() => onSelectCategory?.(null)}>
            전체
          </TabChip>
          {categories.map((category) =>
            hasPanel && category.id === selectedCategoryId ? (
              <TabChip
                key={category.id}
                ref={triggerRef}
                selected
                aria-expanded={isOpen}
                aria-controls={isOpen ? panelId : undefined}
                onClick={handleSelectedChipClick}
                onPointerEnter={handlePointerEnter}
                onPointerLeave={handlePointerLeave}
                onBlur={handleFocusOut}
              >
                {/* "스낵/과자 › 쿠키/비스킷 ▴" 모양. ›와 화살표는 Icon(장식)이라 스크린리더에서 빠지고, 이름은 보이는 글자 "스낵/과자 쿠키/비스킷"이 된다. 글자 사이 공백은 실제 공백 글자라 이름에서도 띄어 읽힌다. */}
                <span>
                  {category.name}
                  {selectedSubcategory && (
                    <>
                      {' '}
                      <Icon name="next" size={16} className="align-middle" />{' '}
                      {selectedSubcategory.name}
                    </>
                  )}{' '}
                  <Icon
                    name="chevDown"
                    size={16}
                    className={cx('align-middle', isOpen && 'rotate-180')}
                  />
                </span>
              </TabChip>
            ) : (
              <TabChip
                key={category.id}
                selected={selectedCategoryId === category.id}
                onClick={() => onSelectCategory?.(category.id)}
              >
                {category.name}
              </TabChip>
            ),
          )}
        </div>
        {isCategoriesLoading && (
          <SkeletonGroup label="분류를 불러오는 중" className="contents">
            {CHIP_SKELETON_WIDTH_CLASSES.map((widthClass, index) => (
              <div
                key={index}
                aria-hidden="true"
                className={cx('h-9 shrink-0 rounded-pill bg-sunk2', widthClass)}
              />
            ))}
          </SkeletonGroup>
        )}
      </div>
      {/* 닫힐 때 퇴장 애니메이션이 끝나기 전까지 패널을 그대로 그린다(ROC-277). */}
      <ExitPresence show={isOpen && selectedMiddle !== undefined}>
        {isOpen && selectedMiddle && (
          <SubcategoryPanel
            ref={panelRef}
            id={panelId}
            middle={selectedMiddle}
            subcategories={subcategories}
            selectedSubcategoryId={selectedSubcategory?.id ?? null}
            onSelectSubcategory={handleSelectSubcategory}
            onSelectMiddle={handleSelectMiddle}
            onPointerEnter={handlePointerEnter}
            onPointerLeave={handlePointerLeave}
            onBlur={handleFocusOut}
            onKeyDown={handlePanelKeyDown}
          />
        )}
      </ExitPresence>
    </div>
  );
}

function SkeletonCards({ count, mobileCount }: { count: number; mobileCount: number }) {
  return Array.from({ length: count }, (_, index) => (
    <li key={index} className={cx(index >= mobileCount && 'max-xl:hidden')}>
      <ProductCardSkeleton />
    </li>
  ));
}

/**
 * SCR-006 장보기(Figma 97:116 데스크톱, 102:1054 모바일 390). 출시 예정·기존 상품을 한 목록에 섞어 보여 준다(FR-023).
 * 검색어가 있으면 검색 결과 화면(97:251)이다: 제목이 “검색어” 검색 결과로 바뀌고 상품 수는 제목 아래에 둔다.
 * 조건(검색어·분류)에 맞는 상품이 없으면 "조건에 맞는 상품이 없습니다."와 분류 바로가기를 보여 준다.
 * 검색·분류 조건은 주소 쿼리에서 읽어 props로 넘긴다(ShopContainer). 목록 조회 연동은 ROC-32·35.
 * Figma의 정렬 선택(97:175 '신상 먼저')은 정렬 UI를 두지 않기로 한 결정에 따라 만들지 않았다.
 */
export function ShopPage({
  categories = [],
  selectedCategoryId = null,
  onSelectCategory,
  subcategories = [],
  selectedSubcategoryId = null,
  onSelectSubcategory,
  isSubcategoryPanelDefaultOpen = false,
  keyword = '',
  onOpenCategoryMenu,
  categoryItems,
  categoryLoad,
  isCategoryMenuOpen = false,
  onCloseCategoryMenu,
  products = [],
  totalCount,
  isLoading = false,
  error,
  onRetry,
  hasMore = false,
  isLoadingMore = false,
  onLoadMore,
}: ShopPageProps) {
  const isSearching = keyword !== '';
  // 화면 제목(h1)과 같은 이름. 검색어마다 탭 제목이 달라진다.
  useDocumentTitle(isSearching ? `“${keyword}” 검색 결과` : '장보기');
  const hasCondition = isSearching || selectedCategoryId !== null;

  // "상품 더 보기": 결과를 알림 영역으로 알리고, 마지막 쪽이라 버튼이 사라지면 포커스를 새로 붙은 첫 상품으로 옮긴다.
  const loadMoreMessage = useLoadMoreMessage(isLoadingMore, products.length);
  const listRef = useRef<HTMLUListElement>(null);
  const countBeforeLoadMoreRef = useRef<number | null>(null);
  function handleLoadMoreClick() {
    countBeforeLoadMoreRef.current = products.length;
    onLoadMore?.();
  }
  useEffect(() => {
    const countBefore = countBeforeLoadMoreRef.current;
    if (isLoadingMore || countBefore === null) return;
    countBeforeLoadMoreRef.current = null;
    if (hasMore) return;
    // 버튼이 사라지면서 포커스가 body로 빠졌을 때만 옮긴다. 사용자가 다른 곳으로 옮겼으면 그대로 둔다.
    const focused = document.activeElement;
    if (focused && focused !== document.body) return;
    listRef.current?.querySelectorAll<HTMLElement>('li a')[countBefore]?.focus();
  }, [hasMore, isLoadingMore]);
  // 분류를 불러오는 중이거나 실패했으면 소분류 화살표와 패널을 두지 않는다(분류 칩도 자리표시·오류 안내다).
  const panelSubcategories = categoryLoad?.isLoading || categoryLoad?.error ? [] : subcategories;

  function renderList() {
    if (isLoading) {
      return (
        <SkeletonGroup label="상품 목록을 불러오는 중">
          <ul className={PRODUCT_GRID_CLASS}>
            <SkeletonCards count={LOADING_CARD_COUNT} mobileCount={MOBILE_LOADING_CARD_COUNT} />
          </ul>
        </SkeletonGroup>
      );
    }
    if (error) {
      return <LoadErrorNotice error={error} onRetry={onRetry} />;
    }
    if (products.length === 0 && hasCondition) {
      // Figma 97:307 empty. 분류 바로가기는 검색어 없이 그 분류를 둘러본다. 분류만 고른 경우의 안내 문구는 Figma에 없어 만들었다.
      return (
        <EmptyState
          title="조건에 맞는 상품이 없습니다."
          description={
            isSearching
              ? '검색어를 바꾸거나 아래 분류에서 둘러보세요.'
              : '다른 분류에서 둘러보세요.'
          }
        >
          {categories.length > 0 && (
            <ul className="flex flex-wrap justify-center gap-2">
              {categories.map((category) => (
                <li key={category.id}>
                  <Link to={shopCategoryPath(category.id)} className={tabChipClassName()}>
                    {category.name}
                  </Link>
                </li>
              ))}
            </ul>
          )}
          <Link to={ROUTES.shop.path} className={buttonClassName()}>
            전체 상품 보기
          </Link>
        </EmptyState>
      );
    }
    if (products.length === 0) {
      // Figma에 없는 상태(조건 없이 전체 목록이 빈 경우). 검색 결과 없음 상자 모양으로 만들었다.
      return (
        <EmptyState
          title="아직 진열된 상품이 없어요"
          description="새 상품이 진열되면 여기에서 보여 드릴게요."
        />
      );
    }
    return (
      <div className="flex flex-col gap-6 xl:gap-8">
        <ul ref={listRef} className={PRODUCT_GRID_CLASS} aria-busy={isLoadingMore || undefined}>
          {products.map((product) => (
            <li key={product.id}>
              <ProductCard product={product} />
            </li>
          ))}
          {isLoadingMore && (
            <SkeletonCards
              count={LOADING_MORE_CARD_COUNT}
              mobileCount={MOBILE_LOADING_MORE_CARD_COUNT}
            />
          )}
        </ul>
        {/* 알림 영역은 늘 그려 두고 문구만 바꾼다(처음부터 있어야 새 문구가 읽힌다, WCAG 4.1.3). */}
        <p role="status" className="sr-only">
          {loadMoreMessage}
        </p>
        {hasMore && (
          // Figma에 없는 요소. 다음 페이지 방식이 정해지지 않아 키보드로도 쓸 수 있는 버튼으로 둔다.
          // 불러오는 동안에도 버튼을 지우지 않고 aria-disabled로 막아, 키보드 포커스가 body로 빠지지 않게 한다(WCAG 2.4.3).
          <Button
            className="self-center"
            aria-disabled={isLoadingMore}
            aria-busy={isLoadingMore || undefined}
            onClick={handleLoadMoreClick}
          >
            상품 더 보기
          </Button>
        )}
      </div>
    );
  }

  const isSettled = !isLoading && !error;
  // 검색 결과 없음이면 상품 수는 0으로 안다. 그 밖에는 응답에 전체 수가 없어 넘겨받은 값만 보여 준다.
  const resultCount = totalCount ?? (products.length === 0 ? 0 : undefined);
  const showCount = totalCount !== undefined && isSettled;

  return (
    <main
      data-screen-id={SCREEN_ID}
      className={cx(
        CONSUMER_CONTAINER_CLASS,
        'flex flex-col gap-5 pt-4 pb-6 xl:gap-6 xl:pt-8 xl:pb-16',
      )}
    >
      <div className="flex flex-col gap-0.5 xl:gap-1">
        <h1 className="text-h2 break-words text-fg xl:text-h1">
          {isSearching ? `“${keyword}” 검색 결과` : '장보기'}
        </h1>
        {isSearching ? (
          // 검색 결과에서는 상품 수가 제목 아래에 있다(Figma 97:293). 불러오는 중·오류에는 수를 모르므로 숨긴다.
          isSettled &&
          resultCount !== undefined && (
            <p className="text-caption text-sub xl:text-body">상품 {resultCount}개</p>
          )
        ) : (
          <p className="text-caption text-sub xl:text-body">
            분류별로 상품을 둘러보고 비교해 보세요.
          </p>
        )}
      </div>
      {/*
        분류 칩 줄 칸. relative라 소분류 패널(absolute)이 칩 줄 아래 8 간격, 이 칸의 폭(= 콘텐츠 폭)으로 상품 목록 위에 겹쳐 뜬다.
      */}
      <div className="relative flex flex-col gap-5 xl:flex-row xl:items-center xl:justify-between xl:gap-4">
        <CategoryChips
          categories={categories}
          selectedCategoryId={selectedCategoryId}
          onSelectCategory={onSelectCategory}
          onOpenCategoryMenu={onOpenCategoryMenu}
          isCategoriesLoading={categoryLoad?.isLoading}
          subcategories={panelSubcategories}
          selectedSubcategoryId={selectedSubcategoryId}
          onSelectSubcategory={onSelectSubcategory}
          isPanelDefaultOpen={isSubcategoryPanelDefaultOpen}
        />
        {showCount && !isSearching && (
          <p className="shrink-0 text-caption text-sub xl:text-body-sm">상품 {totalCount}개</p>
        )}
      </div>
      {categoryLoad?.error && (
        <LoadErrorNotice
          error={withCategoryErrorTitle(categoryLoad.error) ?? categoryLoad.error}
          onRetry={categoryLoad.onRetry}
        />
      )}
      {renderList()}
      {/* 닫힐 때 퇴장 애니메이션이 끝나기 전까지 시트를 그대로 그린다(ROC-277). */}
      <ExitPresence show={isCategoryMenuOpen && Boolean(categoryItems)}>
        {isCategoryMenuOpen && categoryItems && (
          <CategorySheet
            categories={categoryItems}
            loadState={categoryLoad}
            onClose={() => onCloseCategoryMenu?.()}
          />
        )}
      </ExitPresence>
    </main>
  );
}
