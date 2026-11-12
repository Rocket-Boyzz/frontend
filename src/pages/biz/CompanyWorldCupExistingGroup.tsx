import { useEffect, useRef } from 'react';
import type { CompanyWorldCupCandidate } from '../../api/companyWorldCups';
import { LoadErrorNotice } from '../../components/shop/LoadErrorNotice';
import { MAX_KEYWORD_LENGTH } from '../../components/shop/productPaths';
import { Button, Skeleton, SkeletonGroup, TabChip, TextField } from '../../components/ui';
import { useLoadMoreMessage } from '../shop/useLoadMoreMessage';
import { CompanyWorldCupCandidateChip } from './CompanyWorldCupCandidateChip';
import type { ExistingCandidatesView } from './companyWorldCupTypes';

const LOAD_ERROR_TITLE = '기존 상품을 불러오지 못했어요';
const NO_MATCH_MESSAGE = '조건에 맞는 다른 상품이 없어요.';
const KEYWORD_PLACEHOLDER = '상품명으로 찾기';

/** 불러오는 중 자리표시 칩의 너비 클래스. Figma 기존 상품 불러오는 중(757:12716)의 칩 8개(96·120·108·132·100·116·104·124px). */
const SKELETON_CHIP_WIDTH_CLASSES = [
  'w-24',
  'w-30',
  'w-27',
  'w-33',
  'w-25',
  'w-29',
  'w-26',
  'w-31',
];

export interface CompanyWorldCupExistingGroupProps {
  view: ExistingCandidatesView;
  /** 이미 고른 기존 상품(고른 순서). 검색·분류를 바꿔도 그대로 보이고 눌러서 뺄 수 있다. */
  selected: readonly CompanyWorldCupCandidate[];
  /** 8개를 다 골랐으면 고르지 않은 칩은 누를 수 없다. */
  isFull: boolean;
  onToggle: (candidate: CompanyWorldCupCandidate) => void;
}

/** 검색어나 분류를 골라 둔 상태인지. */
function hasCondition({ keyword, categoryId }: ExistingCandidatesView): boolean {
  return keyword.trim() !== '' || categoryId !== null;
}

/**
 * 조건에 맞는 결과를 화면 읽기 프로그램에 알릴 문구(WCAG 4.1.3). 검색어·분류를 골랐을 때만 "검색 결과 N개"를 알리고,
 * 다음 쪽이 남았으면 "이상"을 붙인다(받은 쪽까지만 센다). 결과가 없으면 화면의 안내와 같은 문구다. 처음 목록은 알리지 않는다.
 * 불러오는 중이거나 오류면 비운다(오류는 role="alert"가 알린다).
 */
function describeResults(view: ExistingCandidatesView, isFiltered: boolean): string {
  if (view.isLoading || view.error) return '';
  if (view.candidates.length === 0 && !view.hasMore) return NO_MATCH_MESSAGE;
  if (!isFiltered) return '';
  return `검색 결과 ${view.candidates.length}개${view.hasMore ? ' 이상' : ''}`;
}

function ResultsSkeleton() {
  return (
    <SkeletonGroup label="기존 상품을 불러오는 중" className="flex flex-wrap gap-2">
      {SKELETON_CHIP_WIDTH_CLASSES.map((widthClass) => (
        <Skeleton key={widthClass} className={`h-9 ${widthClass}`} />
      ))}
    </SkeletonGroup>
  );
}

/**
 * 월드컵 만들기의 "기존 상품" 후보 영역(Figma 상품 월드컵 만들기 (기업) · 기본 174:4933의 group · 기존 상품).
 * 위에서부터 고른 기존 상품 칩 → 검색창 → 분류 칩(전체 + 장보기와 같은 중분류) → 구분선 → 검색 결과 칩 → 더 보기다.
 * 고른 상품은 결과에서 빼고 맨 위 줄에 모아 검색·분류가 바뀌어도 사라지지 않는다. 결과 자리는 불러오는 중·없음·오류가 따로 있다
 * (Figma 757:12595·757:12716·757:12853). 다음 쪽을 못 받았을 때의 오류는 Figma에 없어 같은 오류 안내를 더 보기 위에 둔다.
 */
export function CompanyWorldCupExistingGroup({
  view,
  selected,
  isFull,
  onToggle,
}: CompanyWorldCupExistingGroupProps) {
  const selectedIds = new Set(selected.map(({ id }) => id));
  const results = view.candidates.filter(({ id }) => !selectedIds.has(id));

  // "더 보기": 결과를 알림 영역으로 알리고, 마지막 쪽이라 버튼이 사라지면 포커스를 새로 붙은 첫 칩으로 옮긴다(장보기 ShopPage와 같은 방식).
  const loadMoreMessage = useLoadMoreMessage(view.isLoadingMore, view.candidates.length);
  const resultsRef = useRef<HTMLDivElement>(null);
  const countBeforeLoadMoreRef = useRef<number | null>(null);
  function handleLoadMoreClick() {
    countBeforeLoadMoreRef.current = results.length;
    view.onLoadMore();
  }
  const { hasMore, isLoadingMore } = view;
  useEffect(() => {
    const countBefore = countBeforeLoadMoreRef.current;
    if (isLoadingMore || countBefore === null) return;
    countBeforeLoadMoreRef.current = null;
    if (hasMore) return;
    // 버튼이 사라지면서 포커스가 body로 빠졌을 때만 옮긴다(WCAG 2.4.3). 사용자가 다른 곳으로 옮겼으면 그대로 둔다.
    const focused = document.activeElement;
    if (focused && focused !== document.body) return;
    resultsRef.current?.querySelectorAll<HTMLElement>('button')[countBefore]?.focus();
  }, [hasMore, isLoadingMore]);

  const resultMessage = describeResults(view, hasCondition(view));

  function renderResults() {
    if (view.error) {
      return (
        <LoadErrorNotice
          error={{ title: LOAD_ERROR_TITLE, ...view.error }}
          onRetry={view.onRetry}
        />
      );
    }
    if (view.isLoading) return <ResultsSkeleton />;
    if (results.length === 0 && !view.hasMore) {
      return <p className="text-body-sm text-sub">{NO_MATCH_MESSAGE}</p>;
    }
    return (
      <>
        {results.length > 0 && (
          <div ref={resultsRef} className="flex flex-wrap gap-2">
            {results.map((candidate) => (
              <CompanyWorldCupCandidateChip
                key={candidate.id}
                candidate={candidate}
                isSelected={false}
                isDisabled={isFull}
                onToggle={onToggle}
              />
            ))}
          </div>
        )}
        {view.loadMoreError && (
          <LoadErrorNotice error={{ title: LOAD_ERROR_TITLE, ...view.loadMoreError }} />
        )}
        {view.hasMore && (
          // 불러오는 동안에도 버튼을 지우지 않고 aria-disabled로 막아, 키보드 포커스가 body로 빠지지 않게 한다(WCAG 2.4.3).
          // 다음 쪽을 못 받았을 때는 이 버튼이 다시 시도다.
          <Button
            size="sm"
            className="self-center"
            aria-disabled={view.isLoadingMore || undefined}
            aria-busy={view.isLoadingMore || undefined}
            onClick={handleLoadMoreClick}
          >
            더 보기
          </Button>
        )}
      </>
    );
  }

  return (
    <div data-candidate-group="existing" className="flex flex-col gap-2">
      <div className="flex items-start justify-between">
        <p className="text-body-sm-strong text-fg">기존 상품</p>
        <p className="text-caption text-sub">{selected.length}개 선택</p>
      </div>
      {selected.length > 0 && (
        <div className="flex flex-wrap gap-2">
          {selected.map((candidate) => (
            <CompanyWorldCupCandidateChip
              key={candidate.id}
              candidate={candidate}
              isSelected
              isDisabled={false}
              onToggle={onToggle}
            />
          ))}
        </div>
      )}
      {/* 서버가 50자를 넘는 검색어를 400으로 거절해 입력칸에서 막는다. 레이블은 화면에서 숨기고 읽기 프로그램에만 남긴다. */}
      <TextField
        label="기존 상품 검색"
        isLabelHidden
        placeholder={KEYWORD_PLACEHOLDER}
        maxLength={MAX_KEYWORD_LENGTH}
        enterKeyHint="search"
        value={view.keyword}
        onChange={(event) => view.onKeywordChange(event.target.value)}
      />
      {view.categories.length > 0 && (
        <div role="group" aria-label="분류" className="flex flex-wrap gap-2">
          <TabChip
            selected={view.categoryId === null}
            tone="tint"
            onClick={() => view.onCategoryChange(null)}
          >
            전체
          </TabChip>
          {view.categories.map(({ id, name }) => (
            <TabChip
              key={id}
              selected={view.categoryId === id}
              tone="tint"
              onClick={() => view.onCategoryChange(id)}
            >
              {name}
            </TabChip>
          ))}
        </div>
      )}
      <div aria-hidden="true" className="h-px bg-line3" />
      <div aria-busy={view.isLoading || undefined} className="flex flex-col gap-2">
        {renderResults()}
        {/* 알림 영역은 늘 그려 두고 문구만 바꾼다(처음부터 있어야 새 문구가 읽힌다, WCAG 4.1.3). */}
        <p role="status" className="sr-only">
          {loadMoreMessage || resultMessage}
        </p>
      </div>
    </div>
  );
}
