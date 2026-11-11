import { useId } from 'react';
import { cx } from '../../components/ui/classNames';
import { Spinner } from '../../components/ui/Spinner';
import type { AnalysisAgentStatus } from './ideaAnalysisTypes';

/** Figma Agent Row(29:153) status 칩. */
const STATUS_STYLE: Record<AnalysisAgentStatus, { label: string; className: string }> = {
  waiting: { label: '대기', className: 'bg-sunk2 text-sub' },
  running: { label: '진행 중', className: 'bg-tint2 text-fg' },
  done: { label: '완료', className: 'bg-ok-tint text-ok' },
  error: { label: '오류', className: 'bg-err text-on-err' },
  skipped: { label: '건너뜀', className: 'bg-sunk2 text-cap' },
};

export interface AgentRowProps {
  name: string;
  description: string;
  status: AnalysisAgentStatus;
}

/**
 * 생성 도우미 에이전트 진행 상태 한 줄(Figma Agent Row 29:153). 목록(<ul>) 안에 놓는다.
 * SCR-017 1차 분석 진행, SCR-019 설명 초안 에이전트(ROC-42)가 같은 모양을 쓴다.
 */
export function AgentRow({ name, description, status }: AgentRowProps) {
  const nameId = useId();
  const style = STATUS_STYLE[status];
  return (
    <li
      aria-labelledby={nameId}
      className="flex items-start gap-2.5 rounded-md border border-line bg-surface p-3"
    >
      <span className="flex w-16 shrink-0 items-center gap-1">
        <span className={cx('rounded-xs px-1.5 py-0.5 text-badge', style.className)}>
          {style.label}
        </span>
        {/* 진행 중에만 칩 옆에 회전 표시(Figma Spinner 642:140, 14px). 상태는 칩 글자가 알린다. */}
        {status === 'running' && <Spinner size={14} />}
      </span>
      <span className="flex min-w-0 flex-1 flex-col gap-0.5">
        <span id={nameId} className="text-body-sm-strong text-fg">
          {name}
        </span>
        <span className="text-caption text-cap">{description}</span>
      </span>
    </li>
  );
}

export interface AgentProgressItem {
  name: string;
  status: AnalysisAgentStatus;
}

/**
 * 에이전트별 진행(대기→진행 중→완료·오류)을 한 문장으로 요약한다. 화면 읽기 프로그램용 알림 문구다.
 * 모두 대기면 빈 문구, 진행 중이면 끝난 개수, 모두 끝나면 완료, 오류가 있으면 오류가 난 에이전트 이름이다.
 */
export function agentProgressMessage(label: string, agents: readonly AgentProgressItem[]): string {
  if (agents.every((agent) => agent.status === 'waiting')) return '';
  const isActive = agents.some((agent) => agent.status === 'waiting' || agent.status === 'running');
  if (isActive) {
    const finished = agents.filter(
      (agent) => agent.status !== 'waiting' && agent.status !== 'running',
    );
    return `${label} 진행 중 · ${agents.length}개 중 ${finished.length}개 끝남`;
  }
  const failed = agents.filter((agent) => agent.status === 'error');
  if (failed.length > 0) return `${label} 오류: ${failed.map((agent) => agent.name).join(', ')}`;
  return `${label} 완료`;
}

export interface AgentProgressStatusProps {
  /** 문구 앞에 붙는 작업 이름. 예: "1차 분석" */
  label: string;
  agents: readonly AgentProgressItem[];
}

/**
 * 에이전트 진행 요약 알림 영역(화면에는 보이지 않는다). 영역은 처음부터 그려 두고 문구만 바꿔야
 * 화면 읽기 프로그램이 새 문구를 읽는다(WCAG 4.1.3). 숨겨질 수 있는 카드 안에 두지 말고 늘 보이는 곳에 둔다.
 */
export function AgentProgressStatus({ label, agents }: AgentProgressStatusProps) {
  return (
    <div role="status" className="sr-only">
      {agentProgressMessage(label, agents)}
    </div>
  );
}
