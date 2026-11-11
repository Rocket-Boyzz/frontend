import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { agentProgressMessage } from './agentProgress';
import { AgentProgressStatus, AgentRow } from './AgentRow';
import type { AnalysisAgentStatus } from './ideaAnalysisTypes';

function renderRow(status: AnalysisAgentStatus) {
  return render(
    <ul>
      <AgentRow name="가격 참고 정보" description="설명" status={status} />
    </ul>,
  );
}

describe('ROC-270 AgentRow 진행 중 회전 표시', () => {
  it('진행 중이면 칩 옆에 14px 회전 표시를 두고 화면 읽기에서는 숨긴다', () => {
    const { container } = renderRow('running');

    const spinner = container.querySelector('img');
    expect(spinner).not.toBeNull();
    expect(spinner).toHaveAttribute('width', '14');
    expect(spinner).toHaveAttribute('height', '14');
    expect(spinner).toHaveAttribute('alt', '');
    expect(spinner).toHaveClass('animate-spin', 'motion-reduce:animate-none');
    // 상태는 칩 글자로 이미 전달된다.
    expect(screen.getByRole('listitem', { name: '가격 참고 정보' })).toHaveTextContent('진행 중');
  });

  it.each<AnalysisAgentStatus>(['waiting', 'done', 'error', 'skipped'])(
    '%s 상태에는 회전 표시가 없다(끝나거나 실패하면 사라진다)',
    (status) => {
      const { container } = renderRow(status);

      expect(container.querySelector('img')).toBeNull();
    },
  );
});

// TC 시나리오 없음: ROC-273 — AI 1차 분석의 에이전트별 진행(대기→완료→오류)을 요약해 알림 영역으로 알린다(WCAG 4.1.3)
describe('ROC-273 agentProgressMessage', () => {
  const agents = (...statuses: AnalysisAgentStatus[]) =>
    statuses.map((status, index) => ({ name: `에이전트${index + 1}`, status }));

  it('모두 대기면 알릴 것이 없다', () => {
    expect(agentProgressMessage('1차 분석', agents('waiting', 'waiting'))).toBe('');
  });

  it('진행 중이거나 대기가 남아 있으면 끝난 개수를 알린다', () => {
    expect(agentProgressMessage('1차 분석', agents('done', 'running', 'waiting'))).toBe(
      '1차 분석 진행 중 · 3개 중 1개 끝남',
    );
    expect(agentProgressMessage('1차 분석', agents('done', 'done', 'running'))).toBe(
      '1차 분석 진행 중 · 3개 중 2개 끝남',
    );
  });

  it('모두 끝나면 완료를 알린다(건너뜀 포함)', () => {
    expect(agentProgressMessage('1차 분석', agents('done', 'done', 'skipped'))).toBe(
      '1차 분석 완료',
    );
  });

  it('오류가 있으면 오류가 난 에이전트 이름을 알린다', () => {
    expect(agentProgressMessage('1차 분석', agents('error', 'skipped', 'skipped'))).toBe(
      '1차 분석 오류: 에이전트1',
    );
  });
});

describe('ROC-273 AgentProgressStatus', () => {
  it('알림 영역을 처음부터 그려 두고, 진행에 따라 문구만 바꾼다', () => {
    const { rerender } = render(
      <AgentProgressStatus label="1차 분석" agents={agents('waiting', 'waiting')} />,
    );
    const status = screen.getByRole('status');
    expect(status).toBeEmptyDOMElement();

    rerender(<AgentProgressStatus label="1차 분석" agents={agents('running', 'waiting')} />);
    expect(screen.getByRole('status')).toBe(status);
    expect(status).toHaveTextContent('1차 분석 진행 중 · 2개 중 0개 끝남');

    rerender(<AgentProgressStatus label="1차 분석" agents={agents('done', 'error')} />);
    expect(status).toHaveTextContent('1차 분석 오류: 에이전트2');
  });

  function agents(...statuses: AnalysisAgentStatus[]) {
    return statuses.map((status, index) => ({ name: `에이전트${index + 1}`, status }));
  }
});
