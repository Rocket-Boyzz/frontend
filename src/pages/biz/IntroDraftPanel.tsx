import { useId } from 'react';
import { Button } from '../../components/ui';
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
 * 모바일 프레임(53:1312)에는 이 카드가 없어(사용자 결정 2026-11-10) 모바일에서는 상태와 관계없이 숨긴다.
 * 모바일은 상세 설명 칸 아래 안내(진행 문구, 실패 시 서버 문구·실행 ID·직접 작성 안내)와 "설명 초안 만들기" 버튼으로 다시 시도한다.
 */
export function IntroDraftPanel({ state, onRetry }: IntroDraftPanelProps) {
  const headingId = useId();
  const view = introDraftAgentView(state);
  return (
    <section
      aria-labelledby={headingId}
      className="flex flex-col gap-4 rounded-md border border-line bg-surface p-5 max-xl:hidden"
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
