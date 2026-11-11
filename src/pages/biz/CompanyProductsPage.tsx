import { Fragment, type ReactNode, useEffect, useId, useRef, useState } from 'react';
import { Link } from 'react-router';
import { formatPrice } from '../../components/shop/formatPrice';
import { type LoadError, LoadErrorNotice } from '../../components/shop/LoadErrorNotice';
import {
  Button,
  buttonClassName,
  Modal,
  Notice,
  Skeleton,
  SkeletonGroup,
  Toast,
  MODAL_INITIAL_FOCUS_PROPS,
} from '../../components/ui';
import { cx } from '../../components/ui/classNames';
import { ROUTES } from '../../routes/paths';
import { formatReviewDateTime } from '../admin/reviewFormat';
import { bizAdminTabPath } from './bizAdminTabs';
import { bizProductEditPath } from './bizProductPaths';
import { type RowAction, rowActions, statusNoteOf } from './companyProductRows';
import type {
  CompanyProductCounts,
  CompanyProductRow,
  HideProductOutcome,
} from './companyProductTypes';
import { DisplayStatusBadge, RequestStatusBadge } from './ProductStatusBadge';

const LOAD_ERROR_MESSAGE = '상품 목록을 불러오지 못했어요. 잠시 후 다시 시도해 주세요.';
/** 목록을 다시 받지 못했을 때(Figma에 없음). 진열 중단은 이미 적용됐을 수 있어 지금 보이는 상태가 최신이 아닐 수 있다고 알린다. */
const REFRESH_FAILED_MESSAGE =
  '목록을 새로 불러오지 못했어요. 지금 보이는 내용이 최신이 아닐 수 있어요. 다시 시도해 주세요.';
const HIDE_FAILED_MESSAGE = '진열을 중단하지 못했어요. 잠시 후 다시 시도해 주세요.';
const NO_DATE = '—';
const DRAFT_DATE_NOTE = '임시 저장';
const SKELETON_ROW_COUNT = 5;

/** 상태별 건수 카드(Figma KPI Card 30:78). 보조 설명은 데스크톱에서만 보인다(모바일 53:1175에는 없다). */
const COUNT_CARDS: ReadonlyArray<{ key: keyof CompanyProductCounts; label: string; note: string }> =
  [
    // Figma는 "신규 1 · 진열 중 수정 1"이지만 진열 중 수정 요청은 MVP 제외(BR-018)라 신규만 남는다.
    { key: 'pending', label: '승인 대기', note: '운영자 검토 중' },
    { key: 'listed', label: '진열 중', note: '소비자 반응 수집 중' },
    { key: 'rejected', label: '반려', note: '사유 확인 후 수정·재요청' },
    { key: 'draft', label: '요청 전', note: '임시 저장' },
  ];

/*
 * 표 열 너비(Figma Product Row 48:149): 상품 · 판매 예정가 110 · 요청일 150 · 요청 상태 110 · 진열 상태 210 · 관리 152.
 * 상품 열은 남는 너비를 받는다(1440에서 380).
 */
const COLUMN_WIDTHS = ['', 'w-27.5', 'w-37.5', 'w-27.5', 'w-52.5', 'w-38'] as const;
const COLUMN_TITLES = ['상품', '판매 예정가', '요청일', '요청 상태', '진열 상태', '관리'] as const;
const CELL = 'px-2.5 py-3 text-left align-middle';

export interface CompanyProductsPageProps {
  /** 목록. 불러오는 중·오류면 비워 둔다. */
  rows?: readonly CompanyProductRow[];
  /** 상태별 건수. 없으면 카드 영역을 그리지 않는다(오류). */
  counts?: CompanyProductCounts;
  isLoading?: boolean;
  error?: LoadError;
  /** 받아 둔 목록이 있는 채로 다시 받기에 실패했다(진열 중단 뒤 등). 목록은 그대로 두고 작은 안내만 보인다. */
  refreshError?: LoadError;
  onRetry?: () => void;
  /**
   * 진열 중단 확인을 눌렀을 때. 내리기 API(PATCH /company/products/{productId}, api/companyProducts.ts hideCompanyProduct)를 부른다.
   * hidden이면 모달을 닫고 알림을 보이고, failed면 모달에 오류 안내를 보인다(서버 오류 문구는 productSubmitErrors.ts처럼 코드별로 나눠 넘긴다).
   * 이미 내린 상품도 서버는 200이라(멱등) 중복 클릭·재시도에 안전하다.
   */
  onHide: (productId: string) => Promise<HideProductOutcome>;
  /** 상태 미리보기용: 처음부터 이 등록 건의 진열 중단 확인 모달을 연다. */
  initialHideDraftId?: string;
  /** 상태 미리보기용: 처음부터 진열 중단 실패 안내를 모달에 보인다. */
  initialHideError?: LoadError;
}

function formatRequestedAt(row: CompanyProductRow): string {
  return row.requestedAt ? formatReviewDateTime(row.requestedAt) : NO_DATE;
}

function ActionLink({
  to,
  row,
  label,
  variant = 'default',
  className,
}: {
  to: string;
  row: CompanyProductRow;
  label: string;
  variant?: 'default' | 'point';
  className?: string;
}) {
  return (
    <Link
      to={to}
      aria-label={`${row.name} ${label}`}
      className={buttonClassName({ variant, size: 'sm', className })}
    >
      {label}
    </Link>
  );
}

/** 한 줄의 허용된 행동 버튼. 데스크톱은 세로로 쌓고 모바일은 가로로 나눈다(className으로 너비를 정한다). */
function RowActions({
  row,
  onHide,
  buttonClassName: widthClassName,
}: {
  row: CompanyProductRow;
  onHide: (row: CompanyProductRow) => void;
  buttonClassName: string;
}) {
  const buttons: Record<RowAction, ReactNode> = {
    continue: (
      <ActionLink
        to={ROUTES.bizCreate.path}
        row={row}
        label="이어서 작성"
        className={widthClassName}
      />
    ),
    resubmit: (
      <ActionLink
        to={bizProductEditPath(row.draftId)}
        row={row}
        label="사유 확인 · 수정"
        variant="point"
        className={widthClassName}
      />
    ),
    hide: (
      <Button
        size="sm"
        aria-label={`${row.name} 진열 중단`}
        className={widthClassName}
        onClick={() => onHide(row)}
      >
        진열 중단
      </Button>
    ),
    // 상품 선택은 대시보드 연동(ROC-54)에서 붙인다. 지금은 대시보드 탭으로만 간다.
    dashboard: (
      <ActionLink
        to={bizAdminTabPath('dashboard')}
        row={row}
        label="대시보드"
        className={widthClassName}
      />
    ),
  };
  return rowActions(row).map((action) => <Fragment key={action}>{buttons[action]}</Fragment>);
}

function StatusNote({ row }: { row: CompanyProductRow }) {
  const note = statusNoteOf(row);
  if (!note) return null;
  return (
    <p className={cx('text-caption', row.status === 'rejected' ? 'text-err' : 'text-cap')}>
      {note}
    </p>
  );
}

/** 데스크톱 표(Figma 49:970). 모바일에서는 숨기고 카드 목록을 보인다. */
function ProductTable({
  rows,
  onHide,
}: {
  rows: readonly CompanyProductRow[];
  onHide: (row: CompanyProductRow) => void;
}) {
  return (
    <div className="overflow-hidden rounded-sm border border-line max-xl:hidden">
      <table className="w-full table-fixed border-collapse" aria-label="우리 회사 상품 목록">
        <colgroup>
          {COLUMN_WIDTHS.map((width, index) => (
            <col key={COLUMN_TITLES[index]} className={width} />
          ))}
        </colgroup>
        <thead className="border-b border-line bg-sunk text-body-sm-strong text-sub">
          <tr>
            {COLUMN_TITLES.map((title) => (
              <th key={title} scope="col" className={CELL}>
                {title}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="text-body-sm text-fg">
          {rows.map((row) => (
            <tr key={row.draftId} className="border-b border-line bg-surface">
              <td className={CELL}>
                <p className="text-body-sm-strong text-fg">{row.name}</p>
                {row.categoryPath && (
                  <p className="mt-0.5 text-caption text-cap">{row.categoryPath}</p>
                )}
              </td>
              <td className={CELL}>{row.price === null ? NO_DATE : formatPrice(row.price)}</td>
              <td className={CELL}>
                {row.requestedAt ? (
                  <time dateTime={row.requestedAt}>{formatRequestedAt(row)}</time>
                ) : (
                  NO_DATE
                )}
              </td>
              <td className={CELL}>
                <RequestStatusBadge status={row.status} />
              </td>
              <td className={CELL}>
                <div className="flex flex-col gap-1">
                  <DisplayStatusBadge status={row.status} display={row.display} />
                  <StatusNote row={row} />
                </div>
              </td>
              <td className={CELL}>
                <div className="flex flex-col gap-1.5">
                  <RowActions row={row} onHide={onHide} buttonClassName="w-full" />
                </div>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/** 모바일 상품 카드(Figma Product Card/Mobile 48:252). 데스크톱에서는 숨긴다. */
function ProductCards({
  rows,
  onHide,
}: {
  rows: readonly CompanyProductRow[];
  onHide: (row: CompanyProductRow) => void;
}) {
  return (
    <ul aria-label="우리 회사 상품 카드 목록" className="flex flex-col gap-4 xl:hidden">
      {rows.map((row) => (
        <li
          key={row.draftId}
          className="flex flex-col gap-2 rounded-md border border-line bg-surface p-4"
        >
          <div className="flex items-start gap-2">
            <p className="min-w-0 flex-1 text-body-strong break-keep text-fg">{row.name}</p>
            <RequestStatusBadge status={row.status} />
          </div>
          {row.categoryPath && <p className="text-caption text-cap">{row.categoryPath}</p>}
          <p className="flex items-center gap-2">
            {row.price !== null && (
              <span className="text-body-sm-strong text-fg">{formatPrice(row.price)}</span>
            )}
            <span className="text-caption text-cap">
              {row.requestedAt ? (
                <>
                  요청 <time dateTime={row.requestedAt}>{formatRequestedAt(row)}</time>
                </>
              ) : (
                DRAFT_DATE_NOTE
              )}
            </span>
          </p>
          <div className="flex items-center gap-2">
            <DisplayStatusBadge status={row.status} display={row.display} />
            <div className="min-w-0 flex-1">
              <StatusNote row={row} />
            </div>
          </div>
          {rowActions(row).length > 0 && (
            <div className="flex gap-1.5 *:min-w-0 *:flex-1">
              <RowActions row={row} onHide={onHide} buttonClassName="w-full" />
            </div>
          )}
        </li>
      ))}
    </ul>
  );
}

function CountCards({ counts }: { counts: CompanyProductCounts }) {
  // 목록이 비어 있으면(모두 0) 보조 설명을 뺀다(Figma 49:1109).
  const isEmpty = Object.values(counts).every((count) => count === 0);
  return (
    <ul aria-label="상태별 건수" className="grid grid-cols-2 gap-2 xl:grid-cols-4 xl:gap-3">
      {COUNT_CARDS.map(({ key, label, note }) => (
        <li
          key={key}
          className="flex min-w-0 flex-col gap-0.5 rounded-md border border-line bg-surface p-4"
        >
          <span className="text-caption text-cap">{label}</span>
          <span className="text-kpi text-fg">{counts[key]}</span>
          {!isEmpty && <span className="text-caption text-cap max-xl:hidden">{note}</span>}
        </li>
      ))}
    </ul>
  );
}

/** 불러오는 중(Figma 200:3865). 건수 카드와 표(모바일은 카드) 자리표시. 제목·탭은 위 페이지 틀이 그대로 그린다. */
function LoadingSkeleton() {
  return (
    <SkeletonGroup label="상품 목록을 불러오는 중" className="flex flex-col gap-3.5 xl:gap-5">
      <ul className="grid grid-cols-2 gap-2 xl:grid-cols-4 xl:gap-3" aria-hidden="true">
        {COUNT_CARDS.map(({ key }) => (
          <li
            key={key}
            className="flex flex-col gap-0.5 rounded-md border border-line bg-surface p-4"
          >
            <Skeleton className="h-3 w-12" />
            <Skeleton className="h-4 w-6" />
            <Skeleton className="h-3 w-24 max-xl:hidden" />
          </li>
        ))}
      </ul>
      <div
        aria-hidden="true"
        className="flex flex-col gap-4 xl:gap-3 xl:rounded-md xl:border xl:border-line xl:bg-surface xl:p-5"
      >
        <Skeleton className="h-4 w-48" />
        <div className="overflow-hidden rounded-sm border border-line max-xl:hidden">
          <div className="flex items-center gap-4 border-b border-line bg-sunk px-2.5 py-3">
            <Skeleton className="h-3.5 w-full" />
          </div>
          {Array.from({ length: SKELETON_ROW_COUNT }, (_, index) => (
            <div key={index} className="flex items-center gap-4 border-b border-line px-2.5 py-3">
              <div className="flex w-95 flex-col gap-0.5">
                <Skeleton className="h-3.5 w-full" />
                <Skeleton className="h-3 w-full" />
              </div>
              <Skeleton className="h-3.5 w-22" />
              <Skeleton className="h-3.5 w-32" />
              <Skeleton className="h-2.5 w-11" />
              <Skeleton className="h-3 w-44" />
              <Skeleton className="ml-auto h-9 w-37" />
            </div>
          ))}
        </div>
        <div className="flex flex-col gap-4 xl:hidden">
          {Array.from({ length: 3 }, (_, index) => (
            <div
              key={index}
              className="flex flex-col gap-2 rounded-md border border-line bg-surface p-4"
            >
              <Skeleton className="h-4 w-40" />
              <Skeleton className="h-3 w-56" />
              <Skeleton className="h-3.5 w-36" />
              <Skeleton className="h-9 w-full" />
            </div>
          ))}
        </div>
      </div>
    </SkeletonGroup>
  );
}

/** 목록이 비었을 때(Figma 49:1263). 공통 EmptyState(SCR-006 모양)와 바탕·테두리가 달라 이 화면에서 따로 그린다. */
function EmptyList() {
  return (
    <div className="flex flex-col items-center gap-3 rounded-md bg-sunk px-4 py-12 text-center break-keep">
      <h3 className="text-h3 text-fg">아직 등록한 상품이 없어요</h3>
      <p className="text-body-sm text-sub">
        상단 메뉴의 ‘상품 생성 도우미’에서 아이디어 분석부터 시작하거나 상품 페이지를 바로 만들 수
        있어요.
      </p>
      <Link to={ROUTES.bizCreate.path} className={buttonClassName({ variant: 'point' })}>
        상품 생성 도우미로 시작
      </Link>
    </div>
  );
}

/** 진열 중단 확인 모달(Figma Modal/Confirm 49:1295). 처리하는 동안은 닫지 않는다. */
function HideConfirmModal({
  row,
  isHiding,
  error,
  onConfirm,
  onCancel,
}: {
  row: CompanyProductRow;
  isHiding: boolean;
  error?: LoadError;
  onConfirm: () => void;
  onCancel: () => void;
}) {
  return (
    <Modal
      open
      onClose={() => {
        if (!isHiding) onCancel();
      }}
      title={`‘${row.name}’ 진열을 중단할까요?`}
      description="장보기·검색·상품 상세에서 바로 빠지고, 이후 소비자 반응은 수집하지 않아요. 이미 모은 데이터는 대시보드에서 계속 볼 수 있어요. 운영자 승인 없이 바로 적용됩니다."
      actions={
        <>
          {/* 되돌리기 어려운 동작의 확인이라 첫 포커스는 닫기(X)가 아니라 취소 버튼이다. */}
          <Button onClick={onCancel} aria-disabled={isHiding} {...MODAL_INITIAL_FOCUS_PROPS}>
            취소
          </Button>
          <Button
            variant="point"
            onClick={onConfirm}
            aria-disabled={isHiding}
            aria-busy={isHiding || undefined}
          >
            {isHiding ? '중단하는 중…' : '진열 중단'}
          </Button>
        </>
      }
    >
      {error && (
        <Notice tone="error" requestId={error.requestId}>
          {error.message || HIDE_FAILED_MESSAGE}
        </Notice>
      )}
    </Modal>
  );
}

/**
 * SCR-016 기업 상품·진열 요청 관리(Figma 49:919 · 빈 상태 49:1100 · 진열 중단 확인 49:1268 · 불러오는 중 200:3865 · 모바일 53:1157).
 * 기업 관리자 페이지(BizAdminPage)의 상품·진열 요청 탭 안에 그린다. 제목·탭은 그 틀이 맡는다.
 * 요청 상태와 진열 상태를 나눠 보이고, 상태에서 허용된 행동만 버튼으로 둔다(rowActions). 진열 중 상품에는 수정 버튼이 없다(BR-018).
 * 진열 중 수정 요청·"수정 검수 중" 상태(Figma 48:149 등)는 BR-018로 MVP에서 제외해 그리지 않는다.
 */
export function CompanyProductsPage({
  rows,
  counts,
  isLoading = false,
  error,
  refreshError,
  onRetry,
  onHide,
  initialHideDraftId,
  initialHideError,
}: CompanyProductsPageProps) {
  const headingId = useId();
  const headingRef = useRef<HTMLHeadingElement>(null);
  const [hideDraftId, setHideDraftId] = useState<string | undefined>(initialHideDraftId);
  const [isHiding, setIsHiding] = useState(false);
  const [hideError, setHideError] = useState<LoadError | undefined>(initialHideError);
  const [toastMessage, setToastMessage] = useState<string>();
  // 진열 중단이 끝나면 누른 버튼이 사라진다(진열 중 → 진열 중단). 목록이 바뀐 뒤 포커스를 목록 제목으로 옮긴다.
  const shouldFocusHeadingRef = useRef(false);
  // 연속 클릭은 다음 렌더에야 isHiding으로 막히므로 ref로 먼저 막는다.
  const isHidingRef = useRef(false);

  useEffect(() => {
    if (!shouldFocusHeadingRef.current) return;
    shouldFocusHeadingRef.current = false;
    headingRef.current?.focus();
  }, [rows]);

  const hideTarget = rows?.find((row) => row.draftId === hideDraftId);

  function openHide(row: CompanyProductRow) {
    setHideError(undefined);
    setHideDraftId(row.draftId);
  }

  function closeHide() {
    setHideDraftId(undefined);
    setHideError(undefined);
  }

  async function confirmHide() {
    const target = hideTarget;
    if (!target?.productId || isHidingRef.current) return;
    isHidingRef.current = true;
    setIsHiding(true);
    setHideError(undefined);
    try {
      const outcome = await onHide(target.productId);
      if (outcome.status === 'failed') {
        setHideError(outcome.error);
        return;
      }
      shouldFocusHeadingRef.current = true;
      setHideDraftId(undefined);
      setToastMessage(`‘${target.name}’ 진열을 중단했어요 · 장보기에서 바로 빠졌어요`);
    } catch (caught) {
      console.warn('[company-products] 진열 중단 요청이 예기치 않게 실패했습니다.', caught);
      setHideError({});
    } finally {
      isHidingRef.current = false;
      setIsHiding(false);
    }
  }

  function renderList() {
    if (error) {
      return (
        <LoadErrorNotice
          error={{ ...error, message: error.message || LOAD_ERROR_MESSAGE }}
          onRetry={onRetry}
        />
      );
    }
    if (!rows || rows.length === 0) return <EmptyList />;
    return (
      <>
        <ProductTable rows={rows} onHide={openHide} />
        <ProductCards rows={rows} onHide={openHide} />
      </>
    );
  }

  if (isLoading) return <LoadingSkeleton />;

  return (
    <>
      {counts && !error && <CountCards counts={counts} />}
      <section
        aria-labelledby={headingId}
        className="flex flex-col gap-4 xl:gap-3 xl:rounded-md xl:border xl:border-line xl:bg-surface xl:p-5"
      >
        <div className="flex items-center gap-3">
          <h2
            id={headingId}
            ref={headingRef}
            tabIndex={-1}
            className="min-w-0 flex-1 text-panel text-fg outline-none"
          >
            우리 회사 상품 · 진열 요청 현황
          </h2>
          <p className="shrink-0 text-caption text-cap max-xl:hidden">
            요청 상태와 진열 상태를 나눠 표시합니다
          </p>
        </div>
        {rows && refreshError && (
          <Notice
            tone="warn"
            requestId={refreshError.requestId}
            actions={
              onRetry && (
                <Button size="sm" onClick={onRetry}>
                  다시 시도
                </Button>
              )
            }
          >
            {REFRESH_FAILED_MESSAGE}
          </Notice>
        )}
        {renderList()}
        {rows && rows.length > 0 && !error && (
          <Notice className="max-xl:hidden">
            진열 중인 상품은 내용을 고칠 수 없어요. 진열 중단은 운영자 승인 없이 바로 적용되고, 한
            번 내린 상품은 다시 진열할 수 없어요.
          </Notice>
        )}
      </section>

      {hideTarget && (
        <HideConfirmModal
          row={hideTarget}
          isHiding={isHiding}
          error={hideError}
          onConfirm={() => void confirmHide()}
          onCancel={closeHide}
        />
      )}
      <Toast
        key={toastMessage}
        open={Boolean(toastMessage)}
        message={toastMessage ?? ''}
        onClose={() => setToastMessage(undefined)}
      />
    </>
  );
}
