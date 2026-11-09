import { useEffect, useRef } from 'react';
import { Link } from 'react-router';
import menuIcon16 from '../../assets/shop/icon-menu-16.svg';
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
import { SubcategoryChips } from '../../components/shop/SubcategoryChips';
import {
  Button,
  buttonClassName,
  SkeletonGroup,
  TabChip,
  tabChipClassName,
} from '../../components/ui';
import { cx } from '../../components/ui/classNames';
import { ROUTES } from '../../routes/paths';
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
   * 고른 중분류(selectedCategoryId)의 소분류 칩(운영 중인 것만, ROC-232). 있으면 분류 칩 줄 아래에 소분류 칩 줄을 보인다.
   * 비어 있으면(소분류 없음·모두 준비 중·중분류를 고르지 않음) 줄을 그리지 않는다. 시안(Figma 544:3191)에 없는 경우다.
   */
  subcategories?: readonly ProductCategory[];
  /** 고른 소분류 id. null이면 소분류 줄의 '전체'(중분류 전체)가 선택 상태다. */
  selectedSubcategoryId?: number | null;
  /** 소분류 칩 선택. null은 '전체'(중분류 전체로 돌아가기). */
  onSelectSubcategory?: (subcategoryId: number | null) => void;
  /** 소분류 줄을 처음부터 펼쳐 그린다. 펼침 상태 미리보기(Figma 545:3295)용이고 기본은 접힘이다. */
  isSubcategoriesDefaultExpanded?: boolean;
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
  /** 바깥 배치용 클래스. */
  className?: string;
}

/** 분류 칩 자리표시 너비(Tab Chip 높이 36·pill). 이름 길이가 제각각인 칩처럼 보이게 다르게 둔다. */
const CHIP_SKELETON_WIDTH_CLASSES = ['w-24', 'w-20', 'w-28', 'w-20'];

/**
 * 분류 칩 줄(97:160, 모바일 102:1075). 모바일은 가로 스크롤이고 맨 앞에 '카테고리' 칩과 구분선을 둔다.
 * 모바일 줄은 화면 오른쪽 끝까지 이어 스크롤되게 오른쪽 여백(16px)만큼 넓힌다.
 * 스크롤바는 Figma에 없어 숨긴다(scrollbar-none). 키보드로 칩을 옮겨 다니면 브라우저가 포커스된 칩을 보이게 스크롤한다.
 * 스크롤 줄은 위아래·왼쪽도 잘라내므로, 포커스 외곽선(2px + 간격 2px)이 보이게 4px 안쪽 여백을 두고
 * 같은 크기의 바깥 음수 여백으로 배치를 그대로 둔다.
 * 고른 중분류 칩이 오른쪽 끝에서 잘려 있으면(소분류로 들어오거나 새로 열었을 때) 보이게 스크롤한다(ROC-232).
 * 이미 보이면 움직이지 않고, 가장자리로 붙지 않게 scroll-px-4(16px)를 둔다.
 */
function CategoryChips({
  categories,
  selectedCategoryId,
  onSelectCategory,
  onOpenCategoryMenu,
  isCategoriesLoading = false,
  className,
}: CategoryChipsProps) {
  const rowRef = useRef<HTMLDivElement>(null);
  // 분류가 늦게 도착해 고른 칩이 나중에 생겨도 그때 스크롤하도록, 칩이 있는지도 의존성에 둔다.
  const hasSelectedChip =
    selectedCategoryId !== null &&
    categories.some((category) => category.id === selectedCategoryId);

  useEffect(() => {
    if (!hasSelectedChip) return;
    rowRef.current
      ?.querySelector('[aria-pressed="true"]')
      ?.scrollIntoView?.({ inline: 'nearest', block: 'nearest' });
  }, [selectedCategoryId, hasSelectedChip]);

  return (
    <div
      ref={rowRef}
      className={cx(
        'scrollbar-none -my-1 -mr-4 -ml-1 flex scroll-px-4 items-center gap-2 overflow-x-auto py-1 pr-4 pl-1 xl:m-0 xl:flex-wrap xl:overflow-visible xl:p-0',
        className,
      )}
    >
      <TabChip onClick={onOpenCategoryMenu} className="xl:hidden">
        <img src={menuIcon16} alt="" width={16} height={16} />
        카테고리
      </TabChip>
      <div aria-hidden="true" className="h-5 w-px shrink-0 bg-line xl:hidden" />
      <div role="group" aria-label="분류" className="contents">
        <TabChip selected={selectedCategoryId === null} onClick={() => onSelectCategory?.(null)}>
          전체
        </TabChip>
        {categories.map((category) => (
          <TabChip
            key={category.id}
            selected={selectedCategoryId === category.id}
            onClick={() => onSelectCategory?.(category.id)}
          >
            {category.name}
          </TabChip>
        ))}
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
  isSubcategoriesDefaultExpanded = false,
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
  const hasCondition = isSearching || selectedCategoryId !== null;
  // 분류를 불러오는 중이거나 실패했으면 소분류 줄을 그리지 않는다(분류 칩도 자리표시·오류 안내다).
  const selectedMiddle = categories.find((category) => category.id === selectedCategoryId);
  const showSubcategories =
    selectedMiddle !== undefined &&
    subcategories.length > 0 &&
    !categoryLoad?.isLoading &&
    !categoryLoad?.error;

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
        <ul className={PRODUCT_GRID_CLASS} aria-busy={isLoadingMore || undefined}>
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
        {isLoadingMore && (
          <p role="status" className="sr-only">
            상품을 더 불러오는 중
          </p>
        )}
        {hasMore && !isLoadingMore && (
          // Figma에 없는 요소. 다음 페이지 방식이 정해지지 않아 키보드로도 쓸 수 있는 버튼으로 둔다.
          <Button className="self-center" onClick={onLoadMore}>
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
        분류 칩 줄(Figma category-filter 544:3259). 데스크톱: 1행에 중분류 칩(왼쪽)과 상품 수(오른쪽), 2행에 소분류 줄을 전체 너비로 12 간격 아래에 둔다.
        모바일: 칩 줄 → 소분류 줄(12 간격) → 상품 수(20 간격, 545:3535) 순서다. 소분류 줄이 없을 때 칩 줄과 상품 수 간격은 기존 20 그대로다.
      */}
      <div className="grid grid-cols-1 gap-y-3 xl:grid-cols-[minmax(0,1fr)_auto] xl:items-center xl:gap-x-4">
        <CategoryChips
          categories={categories}
          selectedCategoryId={selectedCategoryId}
          onSelectCategory={onSelectCategory}
          onOpenCategoryMenu={onOpenCategoryMenu}
          isCategoriesLoading={categoryLoad?.isLoading}
          className="xl:col-start-1 xl:row-start-1"
        />
        {showSubcategories && (
          <SubcategoryChips
            // 중분류가 바뀌면 접힌 채로 새로 시작한다.
            key={selectedCategoryId}
            middleName={selectedMiddle.name}
            subcategories={subcategories}
            selectedSubcategoryId={selectedSubcategoryId}
            onSelectSubcategory={onSelectSubcategory}
            defaultExpanded={isSubcategoriesDefaultExpanded}
            className="xl:col-span-2 xl:row-start-2"
          />
        )}
        {showCount && !isSearching && (
          <p className="shrink-0 text-caption text-sub max-xl:mt-2 xl:col-start-2 xl:row-start-1 xl:text-body-sm">
            상품 {totalCount}개
          </p>
        )}
      </div>
      {categoryLoad?.error && (
        <LoadErrorNotice
          error={withCategoryErrorTitle(categoryLoad.error) ?? categoryLoad.error}
          onRetry={categoryLoad.onRetry}
        />
      )}
      {renderList()}
      {isCategoryMenuOpen && categoryItems && (
        <CategorySheet
          categories={categoryItems}
          loadState={categoryLoad}
          onClose={() => onCloseCategoryMenu?.()}
        />
      )}
    </main>
  );
}
