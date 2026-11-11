import { Link } from 'react-router';
import { ReviewStatusBadge } from '../../components/admin/ReviewStatusBadge';
import { type LoadError, LoadErrorNotice } from '../../components/shop/LoadErrorNotice';
import {
  Button,
  buttonClassName,
  SelectField,
  Skeleton,
  SkeletonGroup,
  Toast,
} from '../../components/ui';
import { adminRequestPath } from './reviewPaths';
import { formatReviewDate, REVIEW_FILTER_LABEL } from './reviewFormat';
import type { ReviewCounts, ReviewListItem, ReviewStatus } from './reviewTypes';

const SCREEN_ID = 'SCR-025';

export type ReviewStatusFilter = ReviewStatus | 'all';

const FILTER_OPTIONS: readonly ReviewStatus[] = ['pending', 'approved', 'rejected'];
const LOAD_ERROR_MESSAGE = '진열 요청을 불러오지 못했어요. 잠시 후 다시 시도해 주세요.';
const SKELETON_ROW_COUNT = 4;

/** 상태별 건수 카드(Figma KPI Card 30:78). 수정 요청(BR-018)·오늘 처리 구분은 API가 없어 빼고 상태별 3장만 둔다. */
const COUNT_CARDS: ReadonlyArray<{ key: keyof ReviewCounts; label: string }> = [
  { key: 'pending', label: '승인 대기' },
  { key: 'approved', label: '승인' },
  { key: 'rejected', label: '반려' },
];

/*
 * 표 열 너비(Figma 142:146): 요청 기업 150 · 요청일 150 · 상태 150 · 동작 100.
 * 분류·요청 구분 열은 목록 API에 값이 없어 뺐고, 그 너비는 상품명 열이 받는다.
 */
const CELL = 'px-3 py-2.5 text-left align-middle';

export interface ReviewListPageProps {
  /** 상태별 건수(BE ROC-176). 없으면 카드 영역을 그리지 않는다. */
  counts?: ReviewCounts;
  items?: readonly ReviewListItem[];
  statusFilter: ReviewStatusFilter;
  onStatusFilterChange: (filter: ReviewStatusFilter) => void;
  isLoading?: boolean;
  error?: LoadError;
  onRetry?: () => void;
  hasMore?: boolean;
  isLoadingMore?: boolean;
  onLoadMore?: () => void;
  /** 승인·반려 뒤 돌아왔을 때 알림(Figma 201:807)이나 더 보기 실패 안내. */
  toastMessage?: string;
  /** 알림이 바뀔 때(다른 알림·같은 알림 다시) 값을 바꿔 닫는 시간을 처음부터 다시 센다. */
  toastKey?: string;
  /** 성공 알림의 ✓ 표시. 실패 안내는 false로 넘겨 숨긴다. */
  toastShowIcon?: boolean;
  onToastClose?: () => void;
}

function CountCards({ counts }: { counts: ReviewCounts }) {
  return (
    <ul aria-label="상태별 건수" className="grid grid-cols-3 gap-3">
      {COUNT_CARDS.map(({ key, label }) => (
        <li
          key={key}
          className="flex flex-col gap-0.5 rounded-md border border-line bg-surface p-4"
        >
          <span className="text-caption text-cap">{label}</span>
          <span className="text-kpi text-fg">{counts[key]}</span>
        </li>
      ))}
    </ul>
  );
}

/** 불러오는 중(Figma 201:973). 건수 카드와 표 줄 자리표시. */
function ListSkeleton() {
  return (
    <SkeletonGroup label="진열 요청을 불러오는 중" className="flex flex-col gap-3">
      {Array.from({ length: SKELETON_ROW_COUNT }, (_, index) => (
        <div key={index} className="flex items-center gap-6 border-t border-line3 px-3 py-4">
          <Skeleton className="h-3 w-20" />
          <Skeleton className="h-3 w-40" />
          <Skeleton className="h-3 w-24" />
          <Skeleton className="h-3 w-16" />
          <Skeleton className="ml-auto h-9 w-14" />
        </div>
      ))}
    </SkeletonGroup>
  );
}

function EmptyState({
  statusFilter,
  onReset,
}: {
  statusFilter: ReviewStatusFilter;
  onReset: () => void;
}) {
  const isFiltered = statusFilter !== 'all';
  return (
    <div className="flex flex-col items-center gap-2.5 py-12 text-center">
      <p className="text-h3 text-fg">
        {isFiltered ? '조건에 맞는 요청이 없어요.' : '검토할 진열 요청이 없어요.'}
      </p>
      <p className="text-body text-sub">
        {isFiltered
          ? `${REVIEW_FILTER_LABEL[statusFilter]} 요청이 없어요. 필터를 바꾸거나 초기화해 보세요.`
          : '새 요청이 들어오면 여기에 바로 표시돼요.'}
      </p>
      {isFiltered && (
        <Button size="sm" onClick={onReset}>
          필터 초기화
        </Button>
      )}
    </div>
  );
}

function ReviewTable({ items }: { items: readonly ReviewListItem[] }) {
  return (
    <div className="overflow-hidden border border-line">
      <table className="w-full table-fixed border-collapse">
        <colgroup>
          <col className="w-37.5" />
          <col />
          <col className="w-37.5" />
          <col className="w-37.5" />
          <col className="w-25" />
        </colgroup>
        <thead className="bg-sunk text-body-sm-strong text-fg2">
          <tr>
            <th scope="col" className={CELL}>
              요청 기업
            </th>
            <th scope="col" className={CELL}>
              상품명
            </th>
            <th scope="col" className={CELL}>
              요청일
            </th>
            <th scope="col" className={CELL}>
              상태
            </th>
            <th scope="col" className={CELL}>
              <span className="sr-only">검토</span>
            </th>
          </tr>
        </thead>
        <tbody className="text-body-sm text-fg">
          {items.map((item) => {
            const isPending = item.status === 'pending';
            const actionLabel = isPending ? '검토' : '보기';
            return (
              <tr key={item.id} className="border-t border-line3">
                <td className={`${CELL} truncate`}>{item.company.name}</td>
                <td className={`${CELL} truncate`}>{item.productName}</td>
                <td className={CELL}>
                  <time dateTime={item.submittedAt}>{formatReviewDate(item.submittedAt)}</time>
                </td>
                <td className={CELL}>
                  <ReviewStatusBadge status={item.status} />
                </td>
                <td className={CELL}>
                  <Link
                    to={adminRequestPath(item.id)}
                    aria-label={`${item.productName} ${actionLabel}`}
                    className={buttonClassName({
                      variant: isPending ? 'point' : 'default',
                      size: 'sm',
                    })}
                  >
                    {actionLabel}
                  </Link>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

/**
 * SCR-025 진열 요청 목록(Figma 142:65·142:232·201:722·201:807·201:973). 운영자 데스크톱 전용(Guide D26).
 * 기업 필터·요청 구분 필터, 진열 요청 관리/상품 월드컵 탭은 이번 범위에서 뺐다(ROC-50 결정).
 */
export function ReviewListPage({
  counts,
  items,
  statusFilter,
  onStatusFilterChange,
  isLoading = false,
  error,
  onRetry,
  hasMore = false,
  isLoadingMore = false,
  onLoadMore,
  toastMessage,
  toastKey,
  toastShowIcon = true,
  onToastClose,
}: ReviewListPageProps) {
  function renderList() {
    if (isLoading) return <ListSkeleton />;
    if (error) {
      return (
        <LoadErrorNotice
          error={{ ...error, message: error.message || LOAD_ERROR_MESSAGE }}
          onRetry={onRetry}
        />
      );
    }
    if (!items || items.length === 0) {
      return <EmptyState statusFilter={statusFilter} onReset={() => onStatusFilterChange('all')} />;
    }
    return (
      <>
        <ReviewTable items={items} />
        {hasMore && (
          <Button
            size="sm"
            className="self-center"
            onClick={onLoadMore}
            aria-disabled={isLoadingMore}
            aria-busy={isLoadingMore || undefined}
          >
            요청 더 보기
          </Button>
        )}
        <p className="text-caption text-cap">
          정렬: 최근에 요청한 순서예요. 기업 정보는 회사명만 보여요.
        </p>
      </>
    );
  }

  return (
    <main
      data-screen-id={SCREEN_ID}
      className="mx-auto flex w-full max-w-360 flex-col gap-5 px-6 pt-8 pb-16 xl:px-36"
    >
      <div className="flex flex-col gap-1">
        <h1 className="text-h1 text-fg">서비스 운영자 페이지</h1>
        <p className="text-body-sm text-sub">
          기업이 최종 확인하고 보낸 진열 요청을 검토해 승인·반려합니다. 승인한 상품만 장보기에
          진열돼요.
        </p>
      </div>

      {counts && <CountCards counts={counts} />}

      <section
        aria-label="진열 요청 목록"
        className="flex flex-col gap-3.5 rounded-md border border-line3 bg-surface p-5"
      >
        <div className="flex items-end gap-3">
          {/*
            필터 칸 폭 200(Figma 142:114). 공통 Field 바깥 틀이 w-full이라 className으로는 덮이지 않아
            감싸는 칸이 폭을 정한다.
          */}
          <div data-filter="status" className="w-50 shrink-0">
            <SelectField
              label="상태"
              value={statusFilter}
              onChange={(event) => onStatusFilterChange(event.target.value as ReviewStatusFilter)}
            >
              <option value="all">전체 상태</option>
              {FILTER_OPTIONS.map((status) => (
                <option key={status} value={status}>
                  {REVIEW_FILTER_LABEL[status]}
                </option>
              ))}
            </SelectField>
          </div>
        </div>
        {renderList()}
      </section>

      <Toast
        key={toastKey}
        open={Boolean(toastMessage)}
        showIcon={toastShowIcon}
        message={toastMessage ?? ''}
        onClose={onToastClose ?? (() => {})}
      />
    </main>
  );
}
