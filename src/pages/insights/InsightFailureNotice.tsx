import { type ReactNode, useId } from 'react';
import { Link, useSearchParams } from 'react-router';
import { Button, buttonClassName, Notice } from '../../components/ui';
import { bizAdminSelectionOf, bizAdminTabPath } from '../biz/bizAdminTabs';
import type { InsightFailureView } from './insightView';

/*
 * 리포트 생성 실패·예산 상한 안내(ROC-63, AC-12). Figma 122:2965의 Notice · 목록 · 버튼 구성이다.
 * 표본 부족(NO_DATA)은 이 안내가 아니라 데이터 없음 칸이다(InsightReportPanel). 여기는 그 외 실패와 예산 상한이다(ROC-220).
 * 기록이 없으면 리포트 칸 전체(LegacyPanel), 기록이 있으면 리포트 머리 아래(InsightReport)에 같은 내용을 둔다.
 */

const FAILED_LEAD = '리포트를 만들지 못했어요.';
/** 기록이 있는 상품·기간의 앞말(ROC-63, 사용자 확정 문구·Figma 없음). 안내 문구(view.message)를 이어서 붙인다. */
const FAILED_LEAD_NEW_REPORT = '새 리포트를 만들지 못했어요.';
/** 지난 리포트가 실제로 아래에 보일 때만 덧붙인다. */
const FAILED_LEAD_OVER_REPORT = `${FAILED_LEAD_NEW_REPORT} 아래는 지난 리포트예요.`;

/**
 * 실패 문구의 앞말. 예산 상한 문구에는 영향이 없다.
 * - plain: 기록 없음(Figma 122:2965) "리포트를 만들지 못했어요."
 * - newReport: 기록은 있지만 지난 리포트가 아직 보이지 않을 때(다른 기록을 불러오는 중·결과 조회 실패)
 * - overReport: 지난 리포트가 아래에 보일 때
 */
export type InsightFailureLead = 'plain' | 'newReport' | 'overReport';

const FAILED_LEADS: Record<InsightFailureLead, string> = {
  plain: FAILED_LEAD,
  newReport: FAILED_LEAD_NEW_REPORT,
  overReport: FAILED_LEAD_OVER_REPORT,
};
/**
 * 실패 직후 다시 시도를 막는 동안의 안내(ROC-64, 사용자 결정 2026-11-10). 남은 초는 보이지 않는다.
 * 실패 문구(view.message)가 이미 이 문장을 담고 있으면 문장을 또 덧붙이지 않고 그 문구를 버튼의 설명으로 잇는다.
 */
export const RETRY_WAIT_HINT = '잠시 후 다시 시도해 주세요.';

/**
 * 운영자 확인 문구(ROC-220). 실제 알림 채널은 없고 서버 로그만 남으므로(ADR-048) "알림을 보냈어요"라고 쓰지 않는다.
 * 실행 ID가 있을 때만 보여 운영자가 원인을 찾을 단서가 있다는 사실과 맞춘다.
 */
const OPERATOR_CAN_CHECK = '운영자가 실행 ID로 원인을 확인할 수 있어요.';
const DASHBOARD_STILL_AVAILABLE = '위 판정 카드와 대시보드 탭의 지표는 그대로 볼 수 있어요.';

export interface InsightFailureNoticeProps {
  view: InsightFailureView;
  /** 실패 후 다시 시도. 예산 상한(paused)에는 다시 시도가 없다. */
  onRetry: () => void;
  /** 위에 서버 판정 카드가 있는지. 없으면 "위 판정 카드…" 문구를 뺀다. */
  hasJudgements: boolean;
  /**
   * 다시 시도를 누를 수 있는지. 실패한 생성은 저장되지 않아 같은 날에도 다시 시도할 수 있지만,
   * 오늘 만든 기록이 이미 있으면 하루 한 번 제한이 먼저다(새로 만들기와 같은 규칙).
   */
  canRetry?: boolean;
  /**
   * 다시 시도가 막힌 이유를 적은 문장의 id. 막혔을 때 다시 시도 버튼의 설명으로 잇는다(ROC-222).
   * 실패 직후 대기(isRetryWaiting) 문장도 이 id를 쓴다. 없으면 이 안내가 자기 id를 만든다.
   */
  retryHintId?: string;
  /**
   * 실패한 지 30초가 안 돼 다시 시도를 막는 중인지(ROC-64). 하루 한 번 제한(canRetry false)이 이미 막고 있으면
   * 그 안내가 우선이라 이 안내는 보이지 않는다.
   */
  isRetryWaiting?: boolean;
  /** 실패 문구의 앞말. 기본은 기록 없음의 "리포트를 만들지 못했어요." */
  lead?: InsightFailureLead;
}

export function InsightFailureNotice({
  view,
  onRetry,
  hasJudgements,
  canRetry = true,
  retryHintId,
  isRetryWaiting = false,
  lead = 'plain',
}: InsightFailureNoticeProps) {
  const ownHintId = useId();
  const stillAvailable = hasJudgements && DASHBOARD_STILL_AVAILABLE;
  if (view.kind === 'paused') {
    return (
      <>
        <Notice tone="warn">
          <KeepWords>리포트 생성을 일시 중단했어요. {view.message}</KeepWords>
        </Notice>
        <Bullets items={[stillAvailable]} />
        <div>
          <DashboardLink />
        </div>
      </>
    );
  }
  const hintId = retryHintId ?? ownHintId;
  // 하루 한 번 제한이 먼저다. 그 안내는 부모가 보이고(retryHintId), 이 안내는 제한이 없을 때만 대기를 보인다.
  const isWaiting = isRetryWaiting && canRetry;
  const messageHasWaitHint = view.message.includes(RETRY_WAIT_HINT);
  return (
    <>
      <Notice tone="error">
        <KeepWords id={isWaiting && messageHasWaitHint ? hintId : undefined}>
          {FAILED_LEADS[lead]} {view.message}
        </KeepWords>
      </Notice>
      <Bullets
        items={[
          view.traceId && `실행 ID ${view.traceId} — 문의할 때 알려 주세요.`,
          view.traceId && OPERATOR_CAN_CHECK,
          stillAvailable,
        ]}
      />
      <div className="flex flex-wrap gap-2">
        <Button
          variant="primary"
          size="sm"
          disabled={!canRetry || isWaiting}
          aria-describedby={canRetry ? (isWaiting ? hintId : undefined) : retryHintId}
          onClick={onRetry}
        >
          다시 시도
        </Button>
        <DashboardLink />
      </div>
      {isWaiting && !messageHasWaitHint && (
        <p id={hintId} className="text-caption break-keep text-cap">
          {RETRY_WAIT_HINT}
        </p>
      )}
    </>
  );
}

/**
 * 좁은 화면(390)에서 단어 중간이 끊기지 않게 한다. 공통 Notice에는 break-keep이 없어(ADR 2026-11-06 확인 필요) 이 안내 안에서만 건다.
 */
function KeepWords({ id, children }: { id?: string; children: ReactNode }) {
  return (
    <span id={id} className="break-keep">
      {children}
    </span>
  );
}

/**
 * 대시보드 직접 확인 경로(AC-12). 탭 이동이라 링크다.
 * 보던 상품·기간은 주소(?product=&period=)에 있으므로(ROC-64, useProductMetrics) 그대로 실어 대시보드가 같은 선택으로 열린다.
 * 추이 단위는 인사이트가 주 단위로 고정이라 싣지 않는다(대시보드 기본값).
 */
function DashboardLink() {
  const [searchParams] = useSearchParams();
  return (
    <Link
      to={bizAdminTabPath('dashboard', bizAdminSelectionOf(searchParams))}
      className={buttonClassName({ size: 'sm' })}
    >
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
