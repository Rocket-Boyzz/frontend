import { type ReactNode, useId } from 'react';
import { Link } from 'react-router';
import { formatPrice } from '../../components/shop/formatPrice';
import { Button, buttonClassName, Notice, StepList } from '../../components/ui';
import { cx } from '../../components/ui/classNames';
import { bizAdminTabPath } from '../biz/bizAdminTabs';
import { SMALL_SAMPLE_MIN_VIEWERS } from '../dashboard/dashboardGroups';
import { formatCount, formatPeriod } from '../dashboard/dashboardFormat';
import {
  failureKind,
  formatEvidenceValue,
  formatGeneratedAt,
  formatReportSpan,
  isInsightVerified,
  passedCheckLabels,
  runningStepIndex,
  traceIdOf,
} from './insightFormat';
import type { AiError, AiJobStatus, InsightPanelState, InsightResult } from './insightTypes';

/*
 * SCR-023 AI 인사이트 리포트 칸(ROC-61, FR-041·042, AC-12). 요청 전 · 생성 중 · 완료 · 실패를 그린다.
 * - 생성 중(Figma 122:2797): 단계 진행 + 실행 ID. 다시 만드는 중에도 같은 진행 표시를 보인다.
 * - 완료(119:2382): 검사를 모두 통과한 인사이트만 그린다(AIR-006). 문장은 응답 그대로 쓰고 화면이 고치지 않는다.
 * - 실패(122:2965): 인사이트 대신 실행 ID·다시 시도·대시보드 직접 확인 경로. 월 예산 상한·반응 없음도 이 자리에 보인다.
 * 요청 전 상태와 예산 상한·반응 없음 안내는 Figma에 프레임이 없어 같은 칸 구성과 공통 Notice·Button으로 만들었다.
 */

export interface InsightReportPanelProps {
  state: InsightPanelState;
  /** 리포트 머리(Figma 245:3892) 값. 리포트를 만든 상품·기간·표본 수·테스트 가격 */
  reportMeta: {
    productName: string;
    range: { from: string; to: string };
    uniqueViewers: number;
    price: number;
  };
  /** 리포트 만들기·다시 만들기 */
  onCreate: () => void;
  /** 실패 후 다시 시도(재시도 연동은 ROC-63·64) */
  onRetry: () => void;
  /** 위에 서버 판정 카드가 있는지. 없으면 실패 안내에서 "위 판정 카드…" 문구를 뺀다. */
  hasJudgements?: boolean;
  /**
   * 고른 상품·기간이 소표본(고유 조회자 30명 미만)인지. 생성은 막지 않고(ADR-039 제안),
   * 요청 전·생성 중·완료에서 경고를 보이며 완료 리포트 머리에 "표본 부족 · 참고용"을 남긴다(30~99명 "표본 적음"과 구분).
   */
  isSmallSample?: boolean;
  /**
   * 고른 상품·기간에 수집된 반응이 있는지(core가 모두 0이면 false). 없으면 요청 전 상태 대신
   * 데이터 없음 안내(NO_DATA 화면과 같은 문구)를 보이고 리포트 만들기 버튼을 두지 않는다.
   */
  hasCollectedData?: boolean;
  /**
   * 고른 기간이 진열일 이후에 시작하는지(운영 기간 일부만 고름). 그렇다면 반응 없음 안내를
   * "고른 기간에 수집된 반응이 없습니다."로 보인다(ROC-181, 대시보드 빈 상태와 같은 기준).
   */
  isPartialPeriod?: boolean;
}

/** 소표본 경고를 보이는 칸 상태: 요청 전·생성 중·완료. 실패 안내에는 겹쳐 보이지 않는다. */
const SMALL_SAMPLE_VISIBLE_VIEWS: ReadonlySet<string> = new Set(['idle', 'running', 'report']);

/** 생성 중 단계(Figma 122:2946) */
const RUNNING_STEPS = [
  '지표 집계 · 서버 판정 불러오기',
  '리포트 문장 작성',
  '인용 수치 대조 · 금지 표현 검사',
  '리포트 표시',
] as const;

const RUNNING_NOTE = '보통 30초 안에 끝나요. 그동안 대시보드 탭에서 지표를 직접 볼 수 있어요.';
const FAILED_LEAD = '리포트를 만들지 못했어요.';
/** 완료 응답인데 검사를 통과하지 못했을 때. 서버 문구가 없어 화면에서 정했다. */
const UNVERIFIED_MESSAGE = '검사를 통과하지 못한 리포트라 표시하지 않았습니다.';
/** 실패 응답에 error가 없을 때 */
const UNKNOWN_FAILURE_MESSAGE = '잠시 후 다시 시도해 주세요.';
const DASHBOARD_STILL_AVAILABLE = '위 판정 카드와 대시보드 탭의 지표는 그대로 볼 수 있어요.';
/** 반응 없음 안내. 대시보드 빈 상태(NoCollectedData)와 같은 문구·기준이다(ROC-181). */
const NO_DATA_LEAD = '아직 수집된 반응이 없습니다.';
const NO_DATA_IN_PERIOD_LEAD = '고른 기간에 수집된 반응이 없습니다.';

type View =
  | { kind: 'idle' }
  | { kind: 'running'; status: Extract<AiJobStatus, 'CREATED' | 'RUNNING'>; traceId?: string }
  | { kind: 'report'; result: InsightResult }
  /** hasOperatorAlert: 작업이 FAILED이고 시도 횟수가 있을 때만(백엔드가 3번 실패 후 운영자 알림을 남긴다) */
  | { kind: 'failed'; message: string; traceId?: string; hasOperatorAlert: boolean }
  | { kind: 'paused'; message: string }
  | { kind: 'noData' };

function errorView(error: AiError, traceId: string | undefined, isJobFailure: boolean): View {
  const kind = failureKind(error.code);
  if (kind === 'paused') return { kind, message: error.message };
  if (kind === 'noData') return { kind };
  return {
    kind,
    message: error.message || UNKNOWN_FAILURE_MESSAGE,
    traceId,
    hasOperatorAlert: isJobFailure && error.details?.attempts !== undefined,
  };
}

function failedView(message: string, traceId: string | undefined): View {
  return { kind: 'failed', message, traceId, hasOperatorAlert: false };
}

function viewOf(state: InsightPanelState, hasCollectedData: boolean): View {
  if (state.kind === 'idle') return hasCollectedData ? { kind: 'idle' } : { kind: 'noData' };
  if (state.kind === 'submitting') return { kind: 'running', status: 'CREATED' };
  if (state.kind === 'rejected') return errorView(state.error, state.error.details?.traceId, false);
  const { job } = state;
  const traceId = traceIdOf(job);
  switch (job.status) {
    case 'CREATED':
    case 'RUNNING':
      return { kind: 'running', status: job.status, traceId };
    case 'COMPLETED':
      return job.result && isInsightVerified(job.result)
        ? { kind: 'report', result: job.result }
        : failedView(UNVERIFIED_MESSAGE, traceId);
    case 'FAILED':
      return job.error
        ? errorView(job.error, traceId, true)
        : failedView(UNKNOWN_FAILURE_MESSAGE, traceId);
    default:
      // 명세에 없는 상태가 오면 화면이 깨지지 않게 실패로 보인다.
      return failedView(UNKNOWN_FAILURE_MESSAGE, traceId);
  }
}

export function InsightReportPanel({
  state,
  reportMeta,
  onCreate,
  onRetry,
  hasJudgements = false,
  isSmallSample = false,
  hasCollectedData = true,
  isPartialPeriod = false,
}: InsightReportPanelProps) {
  const titleId = useId();
  const view = viewOf(state, hasCollectedData);
  const showsSmallSample = isSmallSample && SMALL_SAMPLE_VISIBLE_VIEWS.has(view.kind);

  return (
    <section
      aria-labelledby={titleId}
      className={cx(
        'flex flex-col rounded-md border border-line3 bg-surface px-3.5 py-4 xl:p-5',
        view.kind === 'report' ? 'gap-5' : 'gap-3.5',
      )}
    >
      <div className="flex items-center justify-between gap-3">
        <h3 id={titleId} className="text-panel text-fg">
          AI 인사이트 리포트
        </h3>
        <HeadAction view={view} onCreate={onCreate} onRetry={onRetry} />
      </div>
      {showsSmallSample && (
        // Figma 382:4304 "Notice · 표본 부족"(공통 Notice warn). 요청 전·생성 중·완료에 같은 자리로 둔다.
        <Notice tone="warn">
          표본이 적어요 · 고유 조회자 {formatCount(reportMeta.uniqueViewers)}(
          {SMALL_SAMPLE_MIN_VIEWERS}명 미만). 고객군별 결론 없이 참고용으로 봐 주세요.
        </Notice>
      )}
      <PanelBody
        view={view}
        reportMeta={reportMeta}
        onRetry={onRetry}
        hasJudgements={hasJudgements}
        isSmallSample={isSmallSample}
        isPartialPeriod={isPartialPeriod}
      />
    </section>
  );
}

function HeadAction({
  view,
  onCreate,
  onRetry,
}: {
  view: View;
  onCreate: () => void;
  onRetry: () => void;
}) {
  switch (view.kind) {
    case 'idle':
      return (
        <Button variant="primary" size="sm" onClick={onCreate}>
          리포트 만들기
        </Button>
      );
    case 'running':
      return (
        <Button variant="primary" size="sm" disabled>
          생성 중…
        </Button>
      );
    case 'report':
      return (
        <Button variant="primary" size="sm" onClick={onCreate}>
          다시 만들기
        </Button>
      );
    case 'failed':
      return (
        <Button variant="primary" size="sm" onClick={onRetry}>
          다시 시도
        </Button>
      );
    default:
      return null;
  }
}

function PanelBody({
  view,
  reportMeta,
  onRetry,
  hasJudgements,
  isSmallSample,
  isPartialPeriod,
}: {
  view: View;
  reportMeta: InsightReportPanelProps['reportMeta'];
  onRetry: () => void;
  hasJudgements: boolean;
  isSmallSample: boolean;
  isPartialPeriod: boolean;
}) {
  const stillAvailable = hasJudgements && DASHBOARD_STILL_AVAILABLE;
  switch (view.kind) {
    case 'idle':
      return (
        // Figma 382:3942. 소표본이 아닌 요청 전에도 같은 안내를 쓴다.
        <p className="text-caption break-keep text-cap">
          아직 만든 리포트가 없어요. ‘리포트 만들기’를 누르면 서버 판정을 근거로 리포트를 만들어요.
        </p>
      );
    case 'running':
      return (
        <>
          <StepList
            label="리포트 생성 단계"
            steps={RUNNING_STEPS}
            currentIndex={runningStepIndex(view.status)}
          />
          <p className="text-caption break-keep text-cap">
            {view.traceId ? `실행 ID ${view.traceId} · ${RUNNING_NOTE}` : RUNNING_NOTE}
          </p>
        </>
      );
    case 'report':
      return <Report result={view.result} meta={reportMeta} isSmallSample={isSmallSample} />;
    case 'failed':
      return (
        <>
          <Notice tone="error">
            {FAILED_LEAD} {view.message}
          </Notice>
          <Bullets
            items={[
              view.traceId && `실행 ID ${view.traceId} — 문의할 때 알려 주세요.`,
              view.hasOperatorAlert && '운영자에게 실패 알림을 보냈어요.',
              stillAvailable,
            ]}
          />
          <div className="flex flex-wrap gap-2">
            <Button variant="primary" size="sm" onClick={onRetry}>
              다시 시도
            </Button>
            <DashboardLink />
          </div>
        </>
      );
    case 'paused':
      return (
        <>
          <Notice tone="warn">리포트 생성을 일시 중단했어요. {view.message}</Notice>
          <Bullets items={[stillAvailable]} />
          <div>
            <DashboardLink />
          </div>
        </>
      );
    case 'noData':
      return (
        <>
          <Notice>{isPartialPeriod ? NO_DATA_IN_PERIOD_LEAD : NO_DATA_LEAD}</Notice>
          <div>
            <DashboardLink />
          </div>
        </>
      );
  }
}

/** 대시보드 직접 확인 경로(AC-12). 탭 이동이라 링크다. */
function DashboardLink() {
  return (
    <Link to={bizAdminTabPath('dashboard')} className={buttonClassName({ size: 'sm' })}>
      대시보드에서 지표 보기
    </Link>
  );
}

/** "· " 앞말 목록(Figma 122:3117). 빈 항목은 뺀다. 남은 항목이 없으면 목록을 그리지 않는다. */
function Bullets({ items }: { items: readonly (string | false | undefined)[] }) {
  const lines = items.filter((item): item is string => Boolean(item));
  if (lines.length === 0) return null;
  return (
    <ul className="flex flex-col gap-1.5 text-body-sm break-keep text-fg2">
      {lines.map((item, index) => (
        <li key={`${index}-${item}`}>
          <span aria-hidden="true">· </span>
          {item}
        </li>
      ))}
    </ul>
  );
}

/** 완료 리포트(Figma 119:2382 md · …). */
function Report({
  result,
  meta,
  isSmallSample,
}: {
  result: InsightResult;
  meta: InsightReportPanelProps['reportMeta'];
  isSmallSample: boolean;
}) {
  const { insight } = result;
  // 소표본으로 만든 리포트 표시는 머리 메타의 표본 수 바로 옆에 둔다. 표본 수와 같이 읽혀 가장 덜 어색하다.
  const viewers = `고유 조회자 ${formatCount(meta.uniqueViewers)}`;
  const metaLine = [
    formatPeriod(meta.range),
    formatReportSpan(meta.range),
    isSmallSample ? `${viewers}(표본 부족 · 참고용)` : viewers,
    `테스트 가격 ${formatPrice(meta.price)}`,
  ].join(' · ');
  const footer = [`실행 ID ${result.traceId}`, ...passedCheckLabels(result.checks)].join(' · ');

  return (
    <>
      <Notice>
        서버 판정을 근거로 쓴 리포트입니다. 문장 속 수치는 모두 대시보드 데이터에서 가져왔고, AI는
        수치를 계산하지 않습니다.
      </Notice>
      <div className="flex flex-col gap-1.5 border-b border-line pb-3.5">
        <h4 className="text-h3 break-keep text-fg">{meta.productName} 수요 검증 리포트</h4>
        <p className="text-caption text-cap">{metaLine}</p>
      </div>
      <blockquote className="flex flex-col gap-1.5 rounded-r-sm border-l-4 border-primary bg-navy-tint px-4.5 py-3.5">
        <p className="text-body-sm-strong text-point-ink">한 줄 결론</p>
        <p className="text-body break-keep text-fg">{insight.conclusion}</p>
      </blockquote>
      <ReportSection title="1. 관심도 · 가상 구매 반응 요약">
        <ReportText>{insight.summary}</ReportText>
      </ReportSection>
      <ReportSection title="2. 근거 지표 · 집계 대조 일치">
        <EvidenceTable result={result} />
      </ReportSection>
      <ReportSection title="3. 핵심 타깃">
        <ReportText>{insight.target}</ReportText>
      </ReportSection>
      <ReportSection title="4. 가격 개선 방향">
        <ReportText>{insight.improve}</ReportText>
      </ReportSection>
      <ReportSection title="5. 표본 한계">
        <ReportText>{insight.limit}</ReportText>
      </ReportSection>
      <ReportSection title="6. 위험 요인">
        <ReportText>{insight.risk}</ReportText>
      </ReportSection>
      <ReportSection title="7. 추가 검증 사항">
        <ul aria-label="추가 검증 사항" className="flex flex-col gap-2">
          {insight.next.map((item, index) => (
            // 응답 문구가 겹칠 수 있어 순서와 함께 쓴다.
            <li key={`${index}-${item}`} className="flex items-center gap-2.5">
              {/* Figma 245:3909 빈 체크 상자. 확인 표시용 그림이라 조작하지 않는다. */}
              <span
                aria-hidden="true"
                className="size-4 shrink-0 rounded-bar border-emphasis border-line bg-surface"
              />
              <span className="min-w-0 flex-1 text-body break-keep text-fg">{item}</span>
            </li>
          ))}
        </ul>
      </ReportSection>
      <p className="border-t border-line3 pt-3.5 text-caption break-keep text-cap">
        {footer} 검사 통과
        {result.generatedAt && ` · ${formatGeneratedAt(result.generatedAt)} 생성`}
      </p>
    </>
  );
}

function ReportSection({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="flex flex-col gap-2.5">
      <h5 className="border-b border-line3 pb-2 text-panel text-fg">{title}</h5>
      {children}
    </section>
  );
}

function ReportText({ children }: { children: string }) {
  return <p className="text-body break-keep text-fg">{children}</p>;
}

/**
 * 근거 지표 표(Figma 245:3897). 지표 | 값 | 집계 대조. 검사를 통과한 리포트만 그리므로 집계 대조는
 * checks.numbers 결과("✓ 일치")를 모든 줄에 보인다. 열 너비 96, 열 간격 12, 줄 안쪽 9·14, 짝수 줄 bg/sunken.
 */
function EvidenceTable({ result }: { result: InsightResult }) {
  const isMatched = result.checks.numbers === 'pass';
  return (
    <div className="overflow-hidden rounded-md border border-line bg-surface">
      <table className="w-full border-collapse text-body-sm">
        <thead>
          <tr className="bg-sunk text-body-sm-strong text-sub [&>th]:border-b [&>th]:border-line3">
            <th scope="col" className="py-2.25 pl-3.5 text-left">
              지표
            </th>
            <th scope="col" className="w-27 py-2.25 pl-3 text-right">
              값
            </th>
            <th scope="col" className="w-30.5 py-2.25 pr-3.5 pl-3 text-right">
              집계 대조
            </th>
          </tr>
        </thead>
        <tbody>
          {result.insight.evidence.map((item, index) => (
            <tr
              key={`${index}-${item.metric}`}
              className="even:bg-sunk [&:not(:last-child)>td]:border-b [&>td]:border-line3"
            >
              <td className="py-2.25 pl-3.5 break-keep text-fg">{item.metric}</td>
              <td className="py-2.25 pl-3 text-right text-body-sm-strong text-fg">
                {formatEvidenceValue(item)}
              </td>
              <td className="py-2.25 pr-3.5 pl-3 text-right text-body-sm-strong text-ok">
                {isMatched && (
                  <>
                    <span aria-hidden="true">✓ </span>
                    <span>일치</span>
                  </>
                )}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
