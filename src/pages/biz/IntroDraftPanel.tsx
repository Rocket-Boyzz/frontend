import { useId } from 'react';
import { Button } from '../../components/ui';
import { cx } from '../../components/ui/classNames';
import { AgentRow } from './AgentRow';
import {
  INTRO_DRAFT_AGENT_NAME,
  INTRO_DRAFT_PANEL_TITLE,
  INTRO_DRAFT_RETRY_LABEL,
  introDraftAgentView,
} from './introDraftText';
import type { IntroDraftState } from './useIntroDraft';

export interface IntroDraftPanelProps {
  state: IntroDraftState;
  /** 실패했을 때 "다시 시도". 입력칸 검사부터 다시 한다. */
  onRetry: () => void;
}

/**
 * 오른쪽 열 "2차 · 설명 초안 에이전트" 카드(Figma agents 193:3491·193:3691·50:524·50:789). 한 줄 에이전트 행(Agent Row)에
 * 대기·진행 중·완료·오류를 보이고, 실패하면 아래에 "다시 시도"를 둔다.
 * 모바일 프레임(53:1312)에는 이 카드가 없다. 진행·결과·실패(실행 ID·다시 시도)를 보여야 해서 대기 상태가 아닐 때만 보인다(Figma에 없음).
 */
export function IntroDraftPanel({ state, onRetry }: IntroDraftPanelProps) {
  const headingId = useId();
  const view = introDraftAgentView(state);
  return (
    <section
      aria-labelledby={headingId}
      className={cx(
        'flex flex-col gap-4 rounded-md border border-line bg-surface p-5',
        state.status === 'idle' && 'max-xl:hidden',
      )}
    >
      <h2 id={headingId} className="text-panel text-fg">
        {INTRO_DRAFT_PANEL_TITLE}
      </h2>
      <ul>
        <AgentRow
          name={INTRO_DRAFT_AGENT_NAME}
          description={view.description}
          status={view.status}
        />
      </ul>
      {state.status === 'failed' && (
        <div>
          <Button size="sm" onClick={onRetry}>
            {INTRO_DRAFT_RETRY_LABEL}
          </Button>
        </div>
      )}
    </section>
  );
}
