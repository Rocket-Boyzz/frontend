import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { AgentRow } from './AgentRow';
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
