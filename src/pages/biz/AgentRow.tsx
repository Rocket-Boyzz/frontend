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
