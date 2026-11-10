import { type ReactNode, useId } from 'react';
import { Button, Notice, Skeleton, SkeletonGroup } from '../../components/ui';
import spinnerIcon from '../../components/ui/icons/spinner.svg';
import { SMALL_SAMPLE_MIN_VIEWERS } from '../dashboard/dashboardGroups';
import { JudgementPill } from '../dashboard/DashboardSummary';
import { formatCount } from '../dashboard/dashboardFormat';
import type { ProductMetrics } from '../dashboard/dashboardTypes';
import { InsightFailureNotice, type InsightFailureNoticeProps } from './InsightFailureNotice';
import {
  CREATED_TODAY_HINT,
  FailureBlock,
  InsightReport,
  type InsightReportHistory,
  ReportHead,
} from './InsightReport';
import type { InsightPanelState } from './insightTypes';
import { useRetryWaitLink } from './useRetryWaitLink';
import { type InsightView, insightViewOf } from './insightView';

/*
 * SCR-023 AI 인사이트 리포트 칸(ROC-61, FR-041·042, AC-12). 요청 전 · 생성 중 · 완료 · 실패를 그린다.
 * - 생성 중(ROC-229, Figma v2 511:4702): "생성 중" 표시·회전 표시·안내 문구. 다시 만드는 중에도 같은 화면이다.
 * - 완료(ROC-229, Figma v2 507:4691): 리포트 카드 + 근거 지표 칸(InsightReport). 검사를 모두 통과한 인사이트만 그린다(AIR-006).
 * - 데이터 없음(표본 부족 NO_DATA, ROC-229, Figma v2 511:4970): 안내만 두고, 요청이 NO_DATA로 끝났을 때만 보조 버튼 "다시 만들기"를 둔다(ROC-220).
 * - 실패(122:2965)·요청 전·예산 상한(기록 없음): v1 구성 그대로 리포트 칸 전체에 그린다(LegacyPanel).
 * - 생성 기록이 있는데 새로 만들기가 실패·예산 상한(ROC-63, Figma에 프레임 없음): 지난 리포트·기록 고르기·버튼은 그대로 두고
 *   122:2965의 Notice·목록·버튼(InsightFailureNotice)을 리포트 머리 아래에 둔다.
 * 요청 전 상태와 예산 상한 안내는 Figma에 프레임이 없어 같은 칸 구성과 공통 Notice·Button으로 만들었다.
 * 새로 만들기·리포트 만들기·실패 안내의 다시 시도는 서버가 정한 오늘 생성 가능 여부(history.canCreateToday, ROC-222)를 함께 따른다.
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
  /** 실패 후 다시 시도(새로 만들기와 같은 생성 요청) */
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
  /** 생성 기록 고르기(ROC-229)와 오늘 생성 가능 여부(ROC-222). 없으면(연결 전) 고르기를 그리지 않고 막지 않는다. */
  history?: InsightReportHistory;
  /** 생성 기록을 다시 불러오기(목록 조회 실패 후) */
  onReloadHistory?: () => void;
  /** 고른 기록의 결과를 다시 불러오기(결과 조회 실패 후) */
  onRetryHistoryDetail?: () => void;
  /** 기록 고르기의 "· 오늘" 표시 기준 시각(테스트·상태 미리보기). 버튼 잠금에는 쓰지 않는다. */
  now?: Date;
  /**
   * 실패한 지 30초가 안 돼 그 상품·기간의 생성 버튼(실패 안내의 다시 시도, 지난 리포트 머리의 새로 만들기)을 막는 중인지(ROC-64).
   * 하루 한 번 제한이 먼저다. 표본 부족의 다시 만들기·예산 상한 안내는 대상이 아니다.
   */
  isRetryWaiting?: boolean;
}

/** 소표본 경고를 보이는 칸 상태: 요청 전·생성 중·완료. 실패 안내에는 겹쳐 보이지 않는다. */
const SMALL_SAMPLE_VISIBLE_VIEWS: ReadonlySet<string> = new Set(['idle', 'running', 'report']);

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
  isRetryWaiting = false,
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
          failure={view.failure && { view: view.failure, onRetry, hasJudgements, isRetryWaiting }}
          history={history}
          now={now}
        />
      );
    case 'loading': {
      // Figma에 생성 기록 불러오는 중 프레임이 없어 리포트 머리 모양의 자리표시로 만들었다.
      const skeleton = (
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
      if (!view.failure) return skeleton;
      // 실패한 뒤 다른 기록을 고르는 동안(ROC-63): 실패 안내는 그대로 두고 아래에 자리표시를 둔다.
      return (
        <div className="flex flex-col gap-3.5">
          <div className="rounded-md border border-line3 bg-surface py-2">
            <FailureBlock
              lead="newReport"
              failure={{ view: view.failure, onRetry, hasJudgements, isRetryWaiting }}
              history={history}
            />
          </div>
          {skeleton}
        </div>
      );
    }
    case 'detailError':
      return (
        <DetailErrorPanel
          history={history}
          now={now}
          onCreate={onCreate}
          onRetry={onRetryHistoryDetail}
          message={view.error.message}
          requestId={view.error.requestId}
          failure={view.failure && { view: view.failure, onRetry, hasJudgements, isRetryWaiting }}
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
        <StatePanel
          // 요청이 표본 부족으로 끝난 경우만. 강조하지 않는 보조 버튼이다(ROC-220, 결과가 같다는 안내 아래에서 누를 수 있게만 둔다).
          action={
            view.canRetry && (
              <Button size="sm" onClick={onRetry}>
                다시 만들기
              </Button>
            )
          }
        >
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
          canCreate={history?.canCreateToday ?? true}
          isRetryWaiting={isRetryWaiting}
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
  failure,
}: {
  history?: InsightReportHistory;
  now?: Date;
  onCreate: () => void;
  onRetry?: () => void;
  message: string;
  requestId?: string;
  /** 새로 만들기 실패 안내(ROC-63). 머리 아래, 결과 조회 오류 위에 둔다. */
  failure?: Omit<InsightFailureNoticeProps, 'canRetry' | 'lead'>;
}) {
  const titleId = useId();
  const retryWait = useRetryWaitLink(failure, history?.canCreateToday ?? true);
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
        {...retryWait.head}
      />
      {retryWait.failure && (
        // 고른 기록의 결과를 못 불러와 아래에 지난 리포트가 없다.
        <FailureBlock lead="newReport" failure={retryWait.failure} history={history} />
      )}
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
  canCreate,
  isRetryWaiting,
}: {
  view: Extract<InsightView, { kind: 'idle' | 'failed' | 'paused' }>;
  onCreate: () => void;
  onRetry: () => void;
  hasJudgements: boolean;
  smallSampleNotice: ReactNode;
  /** 서버가 정한 오늘 생성 가능 여부(ROC-222). false면 리포트 만들기·다시 시도를 막는다. */
  canCreate: boolean;
  /** 실패 직후 30초 대기 중(ROC-64). 다시 시도만 막는다. */
  isRetryWaiting: boolean;
}) {
  const titleId = useId();
  const hintId = useId();
  return (
    <section
      aria-labelledby={titleId}
      className="flex flex-col gap-3.5 rounded-md border border-line3 bg-surface px-3.5 py-4 xl:p-5"
    >
      <div className="flex items-center justify-between gap-3">
        <h3 id={titleId} className="text-panel text-fg">
          AI 인사이트 리포트
        </h3>
        <HeadAction
          view={view}
          onCreate={onCreate}
          onRetry={onRetry}
          canCreate={canCreate}
          isRetryWaiting={isRetryWaiting}
          hintId={hintId}
        />
      </div>
      {smallSampleNotice}
      <LegacyBody
        view={view}
        onRetry={onRetry}
        hasJudgements={hasJudgements}
        canCreate={canCreate}
        isRetryWaiting={isRetryWaiting}
        hintId={hintId}
      />
    </section>
  );
}

function HeadAction({
  view,
  onCreate,
  onRetry,
  canCreate,
  isRetryWaiting,
  hintId,
}: {
  view: InsightView;
  onCreate: () => void;
  onRetry: () => void;
  canCreate: boolean;
  isRetryWaiting: boolean;
  hintId: string;
}) {
  switch (view.kind) {
    case 'idle':
      return (
        <Button
          variant="primary"
          size="sm"
          disabled={!canCreate}
          aria-describedby={canCreate ? undefined : hintId}
          onClick={onCreate}
        >
          리포트 만들기
        </Button>
      );
    case 'failed':
      // 하루 한 번 제한이 먼저다. 둘 중 하나라도 막으면 막고, 설명은 보이는 문장(제한 안내 또는 대기 안내)을 잇는다.
      return (
        <Button
          variant="primary"
          size="sm"
          disabled={!canCreate || isRetryWaiting}
          aria-describedby={canCreate && !isRetryWaiting ? undefined : hintId}
          onClick={onRetry}
        >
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
  canCreate,
  isRetryWaiting,
  hintId,
}: {
  view: Extract<InsightView, { kind: 'idle' | 'failed' | 'paused' }>;
  onRetry: () => void;
  hasJudgements: boolean;
  canCreate: boolean;
  isRetryWaiting: boolean;
  hintId: string;
}) {
  if (view.kind === 'idle' && !canCreate) {
    // 기록이 목록에 없는데 서버가 오늘 만들었다고 한 경우(기록을 읽지 못했거나 목록과 서버가 어긋남)
    return (
      <p id={hintId} className="text-caption break-keep text-cap">
        {CREATED_TODAY_HINT}
      </p>
    );
  }
  if (view.kind === 'idle') {
    return (
      // Figma 382:3942. 소표본이 아닌 요청 전에도 같은 안내를 쓴다.
      <p className="text-caption break-keep text-cap">
        아직 만든 리포트가 없어요. ‘리포트 만들기’를 누르면 서버 판정을 근거로 리포트를 만들어요.
      </p>
    );
  }
  // 다시 시도가 있는 실패(paused는 없다)가 서버 때문에 막혔으면 이유를 안내 위에 보인다. 머리의 다시 시도와 안내 안의 다시 시도가 이 문장을 설명으로 쓴다.
  const isRetryLocked = view.kind === 'failed' && !canCreate;
  return (
    <>
      {isRetryLocked && (
        <p id={hintId} className="text-caption break-keep text-cap">
          {CREATED_TODAY_HINT}
        </p>
      )}
      <InsightFailureNotice
        view={view}
        onRetry={onRetry}
        hasJudgements={hasJudgements}
        canRetry={canCreate}
        retryHintId={hintId}
        isRetryWaiting={isRetryWaiting}
      />
    </>
  );
}
