import { type ReactNode, useId } from 'react';
import { Link } from 'react-router';
import { Button, buttonClassName, Notice, Skeleton, SkeletonGroup } from '../../components/ui';
import spinnerIcon from '../../components/ui/icons/spinner.svg';
import { bizAdminTabPath } from '../biz/bizAdminTabs';
import { SMALL_SAMPLE_MIN_VIEWERS } from '../dashboard/dashboardGroups';
import { JudgementPill } from '../dashboard/DashboardSummary';
import { formatCount } from '../dashboard/dashboardFormat';
import type { ProductMetrics } from '../dashboard/dashboardTypes';
import { InsightReport, type InsightReportHistory, ReportHead } from './InsightReport';
import type { InsightPanelState } from './insightTypes';
import { type InsightView, insightViewOf } from './insightView';

/*
 * SCR-023 AI 인사이트 리포트 칸(ROC-61, FR-041·042, AC-12). 요청 전 · 생성 중 · 완료 · 실패를 그린다.
 * - 생성 중(ROC-229, Figma v2 511:4702): "생성 중" 표시·회전 표시·안내 문구. 다시 만드는 중에도 같은 화면이다.
 * - 완료(ROC-229, Figma v2 507:4691): 리포트 카드 + 근거 지표 칸(InsightReport). 검사를 모두 통과한 인사이트만 그린다(AIR-006).
 * - 데이터 없음(ROC-229, Figma v2 511:4970): 안내만 두고 버튼은 두지 않는다.
 * - 실패(122:2965)·요청 전·예산 상한: ROC-63 범위라 v1 구성 그대로 둔다.
 * 요청 전 상태와 예산 상한 안내는 Figma에 프레임이 없어 같은 칸 구성과 공통 Notice·Button으로 만들었다.
 */

export interface InsightReportPanelProps {
  state: InsightPanelState;
  /** 소표본 경고의 고유 조회자 수와 가격 카드의 테스트 가격 */
  reportMeta: {
    uniqueViewers: number;
    price: number;
  };
  /** 완료 리포트의 차트·가격 카드 값. 없으면 문장만 그린다. */
  metrics?: ProductMetrics;
  /** 리포트 만들기·다시 만들기 */
  onCreate: () => void;
  /** 실패 후 다시 시도(재시도 연동은 ROC-63·64) */
  onRetry: () => void;
  /** 위에 서버 판정 카드가 있는지. 없으면 실패 안내에서 "위 판정 카드…" 문구를 뺀다. */
  hasJudgements?: boolean;
  /**
   * 고른 상품·기간이 소표본(고유 조회자 30명 미만)인지. 생성은 막지 않고(ADR-039 제안),
   * 요청 전·생성 중·완료에서 경고를 보인다(30~99명 "표본 적음"과 구분).
   */
  isSmallSample?: boolean;
  /**
   * 고른 상품·기간에 수집된 반응이 있는지(core가 모두 0이면 false). 없으면 요청 전 상태 대신
   * 데이터 없음 안내(NO_DATA 화면과 같다)를 보이고 리포트 만들기 버튼을 두지 않는다.
   */
  hasCollectedData?: boolean;
  /** 생성 기록 고르기(ROC-229). 없으면(연결 전) 고르기를 그리지 않는다. */
  history?: InsightReportHistory;
  /** 생성 기록을 다시 불러오기(목록 조회 실패 후) */
  onReloadHistory?: () => void;
  /** 고른 기록의 결과를 다시 불러오기(결과 조회 실패 후) */
  onRetryHistoryDetail?: () => void;
  /** 오늘 판단 기준 시각(테스트·상태 미리보기) */
  now?: Date;
}

/** 소표본 경고를 보이는 칸 상태: 요청 전·생성 중·완료. 실패 안내에는 겹쳐 보이지 않는다. */
const SMALL_SAMPLE_VISIBLE_VIEWS: ReadonlySet<string> = new Set(['idle', 'running', 'report']);

const FAILED_LEAD = '리포트를 만들지 못했어요.';
const DASHBOARD_STILL_AVAILABLE = '위 판정 카드와 대시보드 탭의 지표는 그대로 볼 수 있어요.';

export function InsightReportPanel({
  state,
  reportMeta,
  metrics,
  onCreate,
  onRetry,
  hasJudgements = false,
  isSmallSample = false,
  hasCollectedData = true,
  history,
  onReloadHistory,
  onRetryHistoryDetail,
  now,
}: InsightReportPanelProps) {
  const view = insightViewOf(state, hasCollectedData);
  const smallSampleNotice = isSmallSample && SMALL_SAMPLE_VISIBLE_VIEWS.has(view.kind) && (
    // Figma 382:4304 "Notice · 표본 부족"(공통 Notice warn). 요청 전·생성 중·완료에 같은 문구로 둔다.
    <Notice tone="warn">
      표본이 적어요 · 고유 조회자 {formatCount(reportMeta.uniqueViewers)}({SMALL_SAMPLE_MIN_VIEWERS}
      명 미만). 고객군별 결론 없이 참고용으로 봐 주세요.
    </Notice>
  );

  switch (view.kind) {
    case 'report':
      return (
        <InsightReport
          result={view.result}
          metrics={metrics}
          testPrice={reportMeta.price}
          onCreate={onCreate}
          smallSampleNotice={smallSampleNotice}
          history={history}
          now={now}
        />
      );
    case 'loading':
      return (
        // Figma에 생성 기록 불러오는 중 프레임이 없어 리포트 머리 모양의 자리표시로 만들었다.
        <SkeletonGroup
          label="생성 기록을 불러오는 중"
          className="flex flex-col gap-3 rounded-md border border-line3 bg-surface px-4 py-4 xl:px-6"
        >
          <Skeleton className="h-6 w-40" />
          <Skeleton className="h-11 w-full xl:w-75" />
          <Skeleton className="h-3 w-1/2" />
          <Skeleton className="h-16 w-full" />
        </SkeletonGroup>
      );
    case 'detailError':
      return (
        <DetailErrorPanel
          history={history}
          now={now}
          onCreate={onCreate}
          onRetry={onRetryHistoryDetail}
          message={view.error.message}
          requestId={view.error.requestId}
        />
      );
    case 'historyError':
      return (
        // Figma에 프레임이 없어 공통 Notice(error)·Button으로 만들었다.
        <StatePanel>
          <Notice
            tone="error"
            requestId={view.error.requestId}
            actions={
              onReloadHistory && (
                <Button size="sm" onClick={onReloadHistory}>
                  다시 시도
                </Button>
              )
            }
          >
            생성 기록을 불러오지 못했어요. {view.error.message}
          </Notice>
        </StatePanel>
      );
    case 'running':
      return (
        <StatePanel
          action={
            <Button variant="primary" size="sm" disabled>
              만드는 중…
            </Button>
          }
          notice={smallSampleNotice}
        >
          <JudgementPill judgement={{ tone: 'neutral', label: '생성 중' }} />
          {/* 회전 표시(Figma 511:4964). 움직임 줄이기 설정이면 멈춘다. */}
          <img
            src={spinnerIcon}
            alt=""
            width={28}
            height={28}
            className="animate-spin motion-reduce:animate-none"
          />
          {/* 화면 읽기 프로그램이 생성 시작을 알리도록 정중한 알림 영역에 둔다. */}
          <div role="status" className="flex flex-col items-center gap-3">
            <StateText
              title="AI가 리포트를 만들고 있어요"
              body="검사를 통과할 때까지 최대 3번 다시 쓰기 때문에 30초에서 3분쯤 걸릴 수 있어요. 이 화면을 나가도 계속 만들어요."
            />
          </div>
          {/* 실행 ID는 생성 중에도 보인다(FR-041, ADR-019). Figma 511:4702에는 자리가 없어 보조 글자로 둔다. */}
          {view.traceId && (
            <p className="text-caption break-all text-cap">실행 ID {view.traceId}</p>
          )}
        </StatePanel>
      );
    case 'noData':
      return (
        <StatePanel>
          <JudgementPill judgement={{ tone: 'caution', label: '데이터 없음' }} />
          <StateText
            title="아직 이 기간에 조회한 소비자가 없어요"
            body="지금 다시 만들어도 결과는 같아요. 소비자 반응이 쌓인 뒤 다시 만들어 주세요."
          />
        </StatePanel>
      );
    default:
      return (
        <LegacyPanel
          view={view}
          onCreate={onCreate}
          onRetry={onRetry}
          hasJudgements={hasJudgements}
          smallSampleNotice={smallSampleNotice}
        />
      );
  }
}

/**
 * 고른 기록의 결과를 불러오지 못함(ROC-229, Figma에 없음). 머리(기록 고르기·새로 만들기)는 그대로 두고
 * 리포트 자리에 공통 Notice(error)와 다시 시도를 둔다. 다시 시도는 고른 기록의 결과만 다시 부른다.
 */
function DetailErrorPanel({
  history,
  now,
  onCreate,
  onRetry,
  message,
  requestId,
}: {
  history?: InsightReportHistory;
  now?: Date;
  onCreate: () => void;
  onRetry?: () => void;
  message: string;
  requestId?: string;
}) {
  const titleId = useId();
  const selected = history?.items.find((item) => item.id === history.selectedId);
  return (
    <section
      aria-labelledby={titleId}
      className="flex flex-col rounded-md border border-line3 bg-surface py-2"
    >
      <ReportHead
        titleId={titleId}
        history={history}
        now={now}
        onCreate={onCreate}
        traceId={selected?.traceId}
      />
      <div className="px-4 pt-1 pb-4 xl:px-6">
        <Notice
          tone="error"
          requestId={requestId}
          actions={
            onRetry && (
              <Button size="sm" onClick={onRetry}>
                다시 시도
              </Button>
            )
          }
        >
          리포트를 불러오지 못했어요. {message}
        </Notice>
      </div>
    </section>
  );
}

/** 생성 중·데이터 없음 칸(Figma 511:4956·511:5224): 머리(제목 + 버튼) 아래 가운데 정렬 안내 */
function StatePanel({
  action,
  notice,
  children,
}: {
  action?: ReactNode;
  notice?: ReactNode;
  children: ReactNode;
}) {
  const titleId = useId();
  return (
    <section
      aria-labelledby={titleId}
      className="flex flex-col gap-4 rounded-md border border-line3 bg-surface px-4 pt-4 pb-5 xl:px-6 xl:pt-5 xl:pb-6"
    >
      <div className="flex items-center justify-between gap-3">
        <h3 id={titleId} className="text-h3 text-fg">
          AI 인사이트 리포트
        </h3>
        {action}
      </div>
      {notice}
      <div className="flex flex-col items-center gap-3 py-10 text-center xl:px-6">{children}</div>
    </section>
  );
}

function StateText({ title, body }: { title: string; body: string }) {
  return (
    <>
      <p className="text-panel break-keep text-fg">{title}</p>
      <p className="max-w-130 text-body break-keep text-fg2">{body}</p>
    </>
  );
}

/** 요청 전·실패·예산 상한(ROC-63 범위, v1 구성 그대로) */
function LegacyPanel({
  view,
  onCreate,
  onRetry,
  hasJudgements,
  smallSampleNotice,
}: {
  view: Extract<InsightView, { kind: 'idle' | 'failed' | 'paused' }>;
  onCreate: () => void;
  onRetry: () => void;
  hasJudgements: boolean;
  smallSampleNotice: ReactNode;
}) {
  const titleId = useId();
  return (
    <section
      aria-labelledby={titleId}
      className="flex flex-col gap-3.5 rounded-md border border-line3 bg-surface px-3.5 py-4 xl:p-5"
    >
      <div className="flex items-center justify-between gap-3">
        <h3 id={titleId} className="text-panel text-fg">
          AI 인사이트 리포트
        </h3>
        <HeadAction view={view} onCreate={onCreate} onRetry={onRetry} />
      </div>
      {smallSampleNotice}
      <LegacyBody view={view} onRetry={onRetry} hasJudgements={hasJudgements} />
    </section>
  );
}

function HeadAction({
  view,
  onCreate,
  onRetry,
}: {
  view: InsightView;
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

function LegacyBody({
  view,
  onRetry,
  hasJudgements,
}: {
  view: Extract<InsightView, { kind: 'idle' | 'failed' | 'paused' }>;
  onRetry: () => void;
  hasJudgements: boolean;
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
