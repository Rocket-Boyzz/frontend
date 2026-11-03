import { type ReactNode, useId, useState } from 'react';
import { Link } from 'react-router';
import iconDash from '../../assets/admin/icon-dash-16.svg';
import { ReviewStatusBadge } from '../../components/admin/ReviewStatusBadge';
import { PageMessage } from '../../components/PageMessage';
import { formatPrice } from '../../components/shop/formatPrice';
import { type LoadError, LoadErrorNotice } from '../../components/shop/LoadErrorNotice';
import { ProductPagePreview } from '../../components/shop/ProductPagePreview';
import {
  Button,
  buttonClassName,
  ConfirmModal,
  Notice,
  Skeleton,
  SkeletonGroup,
  TextareaField,
} from '../../components/ui';
import { cx, FOCUS_RING } from '../../components/ui/classNames';
import iconCheck from '../../components/ui/icons/notice-check.svg';
import iconX from '../../components/ui/icons/notice-x.svg';
import { ROUTES } from '../../routes/paths';
import { PRICE_MIN } from '../biz/productCreateForm';
import {
  PRICE_REFERENCE_ERROR_TEXT,
  PRICE_REFERENCE_LOADING_LABEL,
} from '../biz/priceReferenceText';
import type { PriceReferenceState } from '../biz/productCreateTypes';
import {
  formatImageInfo,
  formatReviewDateTime,
  hitFieldLabel,
  priceReferenceSummary,
  REVIEW_PRICE_NOT_FOUND_TEXT,
  reviewPriceInsufficientText,
  reasonLength,
  REJECT_REASON_MAX_LENGTH,
  REJECT_REASON_MESSAGES,
  requestKindLabel,
  subjectParticle,
  validateRejectReason,
} from './reviewFormat';
import type { ProductCheck } from '../../api/productCheck';
import type { ReviewDetail } from './reviewTypes';

const SCREEN_ID = 'SCR-026';
const LOAD_ERROR_MESSAGE = '진열 요청을 불러오지 못했어요. 잠시 후 다시 시도해 주세요.';
/** 반려 사유 도움말(Figma 143:257). 글자 수 제한(백엔드 500자)을 함께 보인다. */
const REASON_HELP = '기업 관리자 페이지에 그대로 보여요. 고칠 부분을 구체적으로 적어 주세요.';
const REASON_PLACEHOLDER =
  '예) 상품 소개에 확인되지 않은 효능 표현이 있습니다. 해당 문장을 빼고 다시 요청해 주세요.';
const APPROVE_NOTE =
  '승인하면 바로 장보기에 진열되고 반응 수집이 시작돼요. 기업 화면의 상태도 바로 바뀌어요.';

export interface ReviewDetailPageProps {
  detail?: ReviewDetail;
  /** "가공식품 > 중분류 > 소분류". 응답에 분류 이름이 없어 화면 밖(GET /categories 목록)에서 만들어 넘긴다. */
  categoryPath?: string;
  isLoading?: boolean;
  /** 404 NOT_FOUND */
  isNotFound?: boolean;
  error?: LoadError;
  onRetry?: () => void;
  /** 확인 모달에서 승인을 누르면 부른다. */
  onApprove: () => void;
  /** 앞뒤 공백을 지운 반려 사유. 비었거나 500자를 넘으면 부르지 않는다. */
  onReject: (reason: string) => void;
  /** 승인·반려 요청 중 */
  isSubmitting?: boolean;
  /**
   * 승인·반려 실패. 대기 중이면 검토 결정 패널에, 이미 처리된 요청을 다시 불러왔으면(409 REVIEW_ALREADY_DECIDED)
   * 검토 결과 패널에 보인다.
   */
  decisionError?: LoadError;
  /** 반려 사유를 서버가 거절한 문구(400 REASON_REQUIRED·INVALID_INPUT reason). 사유 입력칸에 보이고, 사유를 고치면 지운다. */
  reasonServerError?: LoadError;
  /** 상태 미리보기용 처음 값. */
  initialReason?: string;
  initialShowRequiredError?: boolean;
  initialIsConfirmOpen?: boolean;
  /**
   * 테스트 가격의 가격 참고(같은 소분류 중앙값·25~75% 구간, ROC-183). 없으면 테스트 가격만 보인다.
   * 값은 수정본 소분류의 price-stats 조회 결과다. 운영자는 price-stats를 부를 수 없어(403) 실제 화면은 아직 넘기지 않는다(ROC-51 보류).
   */
  priceReference?: PriceReferenceState;
  onRetryPriceReference?: () => void;
}

/** 검토 항목 한 줄(Figma 143:213). */
function ReviewRow({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex gap-4 border-t border-line3 py-2.5 text-body-sm">
      <dt className="w-24 shrink-0 text-body-sm-strong text-fg2">{label}</dt>
      <dd className="min-w-0 flex-1 break-words whitespace-pre-line text-fg">{children}</dd>
    </div>
  );
}

type CheckResult = 'pass' | 'fail' | 'pending';

const CHECK_ICON: Record<CheckResult, string> = {
  pass: iconCheck,
  fail: iconX,
  pending: iconDash,
};
const CHECK_RESULT_LABEL: Record<CheckResult, string> = {
  pass: '통과',
  fail: '확인 필요',
  pending: '검사 없음',
};

/** 검사 결과 한 줄(Figma Check Item 29:110 Pass·Fail·Pending). */
function CheckItem({
  label,
  result,
  detail,
}: {
  label: string;
  result: CheckResult;
  detail?: string;
}) {
  return (
    <li className="flex flex-col gap-0.5">
      <div className="flex items-center gap-2">
        <img src={CHECK_ICON[result]} alt={CHECK_RESULT_LABEL[result]} width={16} height={16} />
        <span className="text-body-sm text-fg">{label}</span>
      </div>
      {detail && (
        <p className={cx('text-caption', result === 'fail' ? 'text-err' : 'text-cap')}>{detail}</p>
      )}
    </li>
  );
}

function missingFields(detail: ReviewDetail): string[] {
  const { revision } = detail;
  const fields: Array<[string, boolean]> = [
    ['상품명', Boolean(revision.name.trim())],
    // 상품 정보 입력(SCR-019)과 같은 규칙: 원 단위 정수, 100원 이상.
    ['테스트 가격', Number.isSafeInteger(revision.price) && revision.price >= PRICE_MIN],
    ['용량·구성', Boolean(revision.unitLabel.trim())],
    ['핵심 특징', Boolean(revision.keyFeatures.trim())],
    ['상품 상세 설명', Boolean(revision.description.trim())],
  ];
  return fields.filter(([, isFilled]) => !isFilled).map(([label]) => label);
}

function bannedWordCheck(check: ProductCheck | null): { result: CheckResult; detail?: string } {
  if (!check)
    return { result: 'pending', detail: '검사 기록이 없어요. 내용을 직접 확인해 주세요.' };
  if (check.result === 'pass') return { result: 'pass' };
  const detail = check.hits.map((hit) => `‘${hit.text}’(${hitFieldLabel(hit.field)})`).join(', ');
  return { result: 'fail', detail };
}

/**
 * 자동 검사 결과(Figma 143:231). 필수 정보·대표 이미지·금지어를 보인다.
 * Figma의 '브랜드명 미노출'은 따로 검사하는 값이 없고 금지어(실제 상표명) 검사에 포함돼 뺐다.
 */
function CheckPanel({ detail }: { detail: ReviewDetail }) {
  const headingId = useId();
  const missing = missingFields(detail);
  const banned = bannedWordCheck(detail.latestProductCheck);
  return (
    <section
      aria-labelledby={headingId}
      className="flex flex-col gap-2 rounded-md border border-line3 bg-surface p-5"
    >
      <h2 id={headingId} className="text-panel text-fg">
        자동 검사 결과 (최신본 기준)
      </h2>
      <ul className="flex flex-col gap-2">
        <CheckItem
          label="필수 정보"
          result={missing.length === 0 ? 'pass' : 'fail'}
          detail={missing.length > 0 ? `비어 있는 항목: ${missing.join(', ')}` : undefined}
        />
        <CheckItem label="대표 이미지" result={detail.mainProductImage ? 'pass' : 'fail'} />
        <CheckItem label="금지어 · 실제 상표명" result={banned.result} detail={banned.detail} />
      </ul>
    </section>
  );
}

function ResultPanel({
  detail,
  decisionError,
}: {
  detail: ReviewDetail;
  decisionError?: LoadError;
}) {
  const headingId = useId();
  return (
    <section
      aria-labelledby={headingId}
      className="flex flex-col gap-3 rounded-md border border-line3 bg-surface p-5"
    >
      <h2 id={headingId} className="text-panel text-fg">
        검토 결과
      </h2>
      {/* 승인·반려가 실패하고 다시 불러오니 이미 처리돼 있던 경우(Figma에 없음, 검토 결정 패널의 오류와 같은 Notice). */}
      {decisionError && (
        <Notice tone="error" requestId={decisionError.requestId}>
          {decisionError.message}
        </Notice>
      )}
      <div className="flex items-center gap-2">
        <ReviewStatusBadge status={detail.status} />
        {detail.reviewedAt && (
          <span className="text-body-sm text-sub">
            {formatReviewDateTime(detail.reviewedAt)} 처리
          </span>
        )}
      </div>
      {detail.status === 'rejected' && detail.reason && (
        <dl className="flex flex-col gap-1">
          <dt className="text-body-sm-strong text-fg2">반려 사유</dt>
          <dd className="text-body-sm break-words whitespace-pre-line text-fg">{detail.reason}</dd>
        </dl>
      )}
    </section>
  );
}

interface DecisionPanelProps {
  productName: string;
  onApprove: () => void;
  onReject: (reason: string) => void;
  isSubmitting: boolean;
  decisionError?: LoadError;
  reasonServerError?: LoadError;
  initialReason: string;
  initialShowRequiredError: boolean;
  initialIsConfirmOpen: boolean;
}

/** 검토 결정(Figma 143:257·143:364 반려 사유 미입력·143:380 승인 확인). */
function DecisionPanel({
  productName,
  onApprove,
  onReject,
  isSubmitting,
  decisionError,
  reasonServerError,
  initialReason,
  initialShowRequiredError,
  initialIsConfirmOpen,
}: DecisionPanelProps) {
  const headingId = useId();
  const [reason, setReason] = useState(initialReason);
  // 빈 사유 오류(Figma 143:273)를 보일지. 빈 사유로 반려를 눌렀거나, 썼다가 모두 지웠을 때 켠다.
  const [shouldShowRequired, setShouldShowRequired] = useState(initialShowRequiredError);
  const [isConfirmOpen, setIsConfirmOpen] = useState(initialIsConfirmOpen);
  // 사유를 고친 뒤에는 그 서버 오류를 지운다. 같은 실패 객체인 동안만 지운 상태로 본다(다시 실패하면 새 객체).
  const [dismissedServerError, setDismissedServerError] = useState<LoadError>();
  const reasonError = validateRejectReason(reason);
  const serverReasonMessage =
    reasonServerError && reasonServerError !== dismissedServerError
      ? reasonServerError.message
      : undefined;
  const visibleError =
    reasonError === 'tooLong' || (reasonError === 'required' && shouldShowRequired)
      ? REJECT_REASON_MESSAGES[reasonError]
      : serverReasonMessage;
  const isRejectBlocked = reasonError !== null || isSubmitting;

  function handleReasonChange(next: string) {
    if (reasonLength(reason) > 0 && reasonLength(next) === 0) setShouldShowRequired(true);
    if (reasonServerError) setDismissedServerError(reasonServerError);
    setReason(next);
  }

  function handleReject() {
    if (isRejectBlocked) return;
    onReject(reason.trim());
  }

  /*
   * 공통 Button은 aria-disabled면 onClick을 부르지 않는다. 막힌 반려 버튼을 눌러도(마우스·Enter·Space 모두 click)
   * 오류 표시는 켜야 해서 캡처 단계에서 받는다. 서버 호출(onReject)은 하지 않는다.
   */
  function handleRejectClickCapture() {
    if (reasonError === 'required') setShouldShowRequired(true);
  }

  function handleConfirmApprove() {
    setIsConfirmOpen(false);
    onApprove();
  }

  return (
    <section
      aria-labelledby={headingId}
      className="flex flex-col gap-3 rounded-md border border-line3 bg-surface p-5"
    >
      <h2 id={headingId} className="text-panel text-fg">
        검토 결정
      </h2>
      {decisionError && (
        <Notice tone="error" requestId={decisionError.requestId}>
          {decisionError.message || '처리하지 못했어요. 잠시 후 다시 시도해 주세요.'}
        </Notice>
      )}
      <TextareaField
        label="반려 사유 (반려할 때 필수)"
        placeholder={REASON_PLACEHOLDER}
        value={reason}
        onChange={(event) => handleReasonChange(event.target.value)}
        errorMessage={visibleError}
        // 글자 수 제한(백엔드 500자, 코드 포인트)은 Figma에 없어 레이블 옆 보조 설명으로 보인다.
        hint={`${reasonLength(reason)}/${REJECT_REASON_MAX_LENGTH}자`}
        helperText={REASON_HELP}
        disabled={isSubmitting}
      />
      <div className="flex gap-2">
        {/* 빈 사유·500자 초과면 반려할 수 없다(backend ADR 권장). aria-disabled라 포커스는 남는다. */}
        <Button
          className="min-w-0 flex-1"
          aria-disabled={isRejectBlocked}
          onClickCapture={handleRejectClickCapture}
          onClick={handleReject}
        >
          반려
        </Button>
        <Button
          variant="point"
          className="min-w-0 flex-1"
          disabled={isSubmitting}
          aria-busy={isSubmitting || undefined}
          onClick={() => setIsConfirmOpen(true)}
        >
          진열 승인
        </Button>
      </div>
      <p className="text-caption text-cap">{APPROVE_NOTE}</p>
      <ConfirmModal
        open={isConfirmOpen}
        title="진열을 승인할까요?"
        description={`‘${productName}’${subjectParticle(productName)} 바로 장보기에 진열되고 반응 수집이 시작돼요. 기업 화면 상태도 ‘진열 중’으로 바뀌어요.`}
        confirmLabel="진열 승인"
        onConfirm={handleConfirmApprove}
        onCancel={() => setIsConfirmOpen(false)}
      />
    </section>
  );
}

/**
 * 검토 항목 테스트 가격 값(ROC-183). 정상이면 Figma 143:221처럼 한 줄
 * "3,900원 · 같은 소분류 중앙값 4,200원 (−7.1%, 25~75% 2,500~6,900원)".
 * 표본 부족·통계 없음·불러오는 중·조회 오류는 Figma에 없어 같은 줄 모양과 공통 Skeleton·Button으로 만들었다.
 * 가격 참고 상태가 없으면 테스트 가격만 보인다.
 */
function TestPriceValue({
  price,
  reference,
  onRetry,
}: {
  price: number;
  reference?: PriceReferenceState;
  onRetry?: () => void;
}) {
  const errorId = useId();
  const priceText = formatPrice(price);
  // 가격 참고 상태가 없거나 아직 조회하지 않았으면(idle) 테스트 가격만 보인다.
  if (!reference || reference.status === 'idle') return <>{priceText}</>;

  switch (reference.status) {
    case 'ok':
      return (
        <>
          <span>{priceText}</span>
          <span> · {priceReferenceSummary(price, reference.stats)}</span>
        </>
      );
    case 'insufficient':
      return (
        <>
          <span>{priceText}</span>
          <span> · {reviewPriceInsufficientText(reference.sampleCount)}</span>
        </>
      );
    case 'not-found':
      return (
        <>
          <span>{priceText}</span>
          <span> · {REVIEW_PRICE_NOT_FOUND_TEXT}</span>
        </>
      );
    case 'loading':
      return (
        <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
          <span>{priceText}</span>
          {/* 값 한 줄(Body/Small, 줄 높이 19.5px)에 맞춘 자리표시 */}
          <SkeletonGroup label={PRICE_REFERENCE_LOADING_LABEL} className="w-64 py-1">
            <Skeleton className="h-3 w-full" />
          </SkeletonGroup>
        </span>
      );
    case 'error':
      return (
        <span className="flex flex-col items-start gap-1">
          <span>{priceText}</span>
          <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
            {/* 요청 ID는 SCR-019 가격 참고 오류(PriceReference)와 같은 구조로 보인다. */}
            <div id={errorId} role="alert" className="text-caption text-cap">
              <p>{reference.error.message || PRICE_REFERENCE_ERROR_TEXT}</p>
              {reference.error.requestId && (
                <dl className="flex flex-wrap gap-1">
                  <dt>요청 ID</dt>
                  <dd className="break-all">{reference.error.requestId}</dd>
                </dl>
              )}
            </div>
            {onRetry && (
              <Button size="sm" onClick={onRetry} aria-describedby={errorId}>
                다시 시도
              </Button>
            )}
          </span>
        </span>
      );
  }
}

function DetailBody({
  detail,
  categoryPath,
  decision,
  priceReference,
  onRetryPriceReference,
}: {
  detail: ReviewDetail;
  categoryPath: string;
  decision: ReactNode;
  priceReference?: PriceReferenceState;
  onRetryPriceReference?: () => void;
}) {
  const reviewHeadingId = useId();
  const previewHeadingId = useId();
  const { revision } = detail;
  return (
    <div className="flex items-start gap-6">
      <section aria-labelledby={previewHeadingId} className="flex w-100 shrink-0 flex-col gap-2">
        <h2 id={previewHeadingId} className="text-body-sm-strong text-fg2">
          장보기에 보일 모습
        </h2>
        <ProductPagePreview
          imageUrl={detail.mainProductImage.url}
          categoryPath={categoryPath}
          name={revision.name}
          priceText={formatPrice(revision.price)}
          unitLabel={revision.unitLabel}
          description={revision.description}
          keywords={revision.keywords}
        />
      </section>
      <div className="flex min-w-0 flex-1 flex-col gap-4">
        <section
          aria-labelledby={reviewHeadingId}
          className="flex flex-col rounded-md border border-line3 bg-surface p-5"
        >
          <h2 id={reviewHeadingId} className="text-panel text-fg">
            검토 항목
          </h2>
          <dl>
            <ReviewRow label="상품명">{revision.name}</ReviewRow>
            <ReviewRow label="분류">{categoryPath}</ReviewRow>
            <ReviewRow label="테스트 가격">
              <TestPriceValue
                price={revision.price}
                reference={priceReference}
                onRetry={onRetryPriceReference}
              />
            </ReviewRow>
            <ReviewRow label="용량·구성">{revision.unitLabel} (낱개 상품)</ReviewRow>
            <ReviewRow label="핵심 특징">{revision.keyFeatures}</ReviewRow>
            <ReviewRow label="상품 상세 설명">{revision.description}</ReviewRow>
            <ReviewRow label="대표 이미지">{formatImageInfo(detail.mainProductImage)}</ReviewRow>
          </dl>
        </section>
        <CheckPanel detail={detail} />
        {decision}
      </div>
    </div>
  );
}

function DetailSkeleton() {
  return (
    <SkeletonGroup label="진열 요청을 불러오는 중" className="flex items-start gap-6">
      <div className="flex w-100 shrink-0 flex-col gap-2">
        <Skeleton className="aspect-square w-full rounded-md" />
        <Skeleton className="h-4 w-48" />
        <Skeleton className="h-6 w-32" />
      </div>
      <div className="flex min-w-0 flex-1 flex-col gap-4">
        <Skeleton className="h-72 w-full rounded-md" />
        <Skeleton className="h-40 w-full rounded-md" />
      </div>
    </SkeletonGroup>
  );
}

/**
 * SCR-026 진열 요청 상세 검토(Figma 143:166 신규 요청·143:273 반려 사유 미입력·143:380 승인 확인). 운영자 데스크톱 전용.
 * 143:501 진열 중 상품 수정 요청은 BR-018(진열 중 수정·재심사 MVP 제외)과 충돌해 구현하지 않았다.
 */
export function ReviewDetailPage({
  detail,
  categoryPath = '',
  isLoading = false,
  isNotFound = false,
  error,
  onRetry,
  onApprove,
  onReject,
  isSubmitting = false,
  decisionError,
  reasonServerError,
  initialReason = '',
  initialShowRequiredError = false,
  initialIsConfirmOpen = false,
  priceReference,
  onRetryPriceReference,
}: ReviewDetailPageProps) {
  if (isNotFound) {
    // Figma에 없는 상태. 기존 안내 화면(PageMessage)으로 보인다.
    return (
      <PageMessage
        screenId={SCREEN_ID}
        title="진열 요청을 찾을 수 없어요"
        description="이미 지워졌거나 주소가 잘못됐어요. 목록에서 다시 골라 주세요."
        action={
          <Link to={ROUTES.adminHome.path} className={buttonClassName({ variant: 'default' })}>
            진열 요청 목록
          </Link>
        }
      />
    );
  }

  const backLink = (
    <Link
      to={ROUTES.adminHome.path}
      className={cx('self-start rounded-xs text-body-sm-strong text-fg2 hover:text-fg', FOCUS_RING)}
    >
      <span aria-hidden="true">← </span>진열 요청 목록
    </Link>
  );

  function renderContent() {
    if (isLoading) return <DetailSkeleton />;
    if (error || !detail) {
      return (
        <LoadErrorNotice
          error={{ ...error, message: error?.message || LOAD_ERROR_MESSAGE }}
          onRetry={onRetry}
        />
      );
    }
    return (
      <>
        <div className="flex flex-col gap-1.5">
          <div className="flex items-center gap-2.5">
            <h1 className="text-h1 text-fg">{detail.revision.name}</h1>
            <ReviewStatusBadge status={detail.status} />
          </div>
          <p className="text-body-sm text-sub">
            {detail.company.name} · 요청 {formatReviewDateTime(detail.submittedAt)} ·{' '}
            {requestKindLabel(detail.history.length)}
          </p>
        </div>
        <DetailBody
          detail={detail}
          categoryPath={categoryPath}
          priceReference={priceReference}
          onRetryPriceReference={onRetryPriceReference}
          decision={
            detail.status === 'pending' ? (
              <DecisionPanel
                productName={detail.revision.name}
                onApprove={onApprove}
                onReject={onReject}
                isSubmitting={isSubmitting}
                decisionError={decisionError}
                reasonServerError={reasonServerError}
                initialReason={initialReason}
                initialShowRequiredError={initialShowRequiredError}
                initialIsConfirmOpen={initialIsConfirmOpen}
              />
            ) : (
              <ResultPanel detail={detail} decisionError={decisionError} />
            )
          }
        />
      </>
    );
  }

  return (
    <main
      data-screen-id={SCREEN_ID}
      className="mx-auto flex w-full max-w-360 flex-col gap-5 px-6 pt-6 pb-16 xl:px-36"
    >
      {backLink}
      {/* 불러오는 중·오류에도 h1이 있도록 제목을 따로 둔다. */}
      {(isLoading || error || !detail) && <h1 className="sr-only">진열 요청 상세 검토</h1>}
      {renderContent()}
    </main>
  );
}
