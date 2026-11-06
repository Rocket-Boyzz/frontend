import { Link } from 'react-router';
import { Button, buttonClassName, Notice } from '../../components/ui';
import { bizAdminTabPath } from '../biz/bizAdminTabs';
import type { InsightFailureView } from './insightView';

/*
 * 리포트 생성 실패·예산 상한 안내(ROC-63, AC-12). Figma 122:2965의 Notice · 목록 · 버튼 구성이다.
 * 기록이 없으면 리포트 칸 전체(LegacyPanel), 기록이 있으면 리포트 머리 아래(InsightReport)에 같은 내용을 둔다.
 */

const FAILED_LEAD = '리포트를 만들지 못했어요.';
/** 기록이 있는 상품·기간의 앞말(ROC-63, 사용자 확정 문구·Figma 없음). 서버 사유는 이어서 붙인다. */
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
  /** 실패 문구의 앞말. 기본은 기록 없음의 "리포트를 만들지 못했어요." */
  lead?: InsightFailureLead;
}

export function InsightFailureNotice({
  view,
  onRetry,
  hasJudgements,
  canRetry = true,
  lead = 'plain',
}: InsightFailureNoticeProps) {
  const stillAvailable = hasJudgements && DASHBOARD_STILL_AVAILABLE;
  if (view.kind === 'paused') {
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
  return (
    <>
      <Notice tone="error">
        {FAILED_LEADS[lead]} {view.message}
      </Notice>
      <Bullets
        items={[
          view.traceId && `실행 ID ${view.traceId} — 문의할 때 알려 주세요.`,
          view.hasOperatorAlert && '운영자에게 실패 알림을 보냈어요.',
          stillAvailable,
        ]}
      />
      <div className="flex flex-wrap gap-2">
        <Button variant="primary" size="sm" disabled={!canRetry} onClick={onRetry}>
          다시 시도
        </Button>
        <DashboardLink />
      </div>
    </>
  );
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
