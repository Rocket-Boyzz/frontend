import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { Button } from './Button';
import { Notice } from './Notice';

describe('Notice', () => {
  it('오류는 즉시 알림(alert)으로, 성공은 상태 알림(status)으로 알린다', () => {
    render(
      <>
        <Notice tone="error">저장하지 못했어요.</Notice>
        <Notice tone="success">저장했어요.</Notice>
      </>,
    );

    expect(screen.getByRole('alert')).toHaveTextContent('저장하지 못했어요.');
    expect(screen.getByRole('status')).toHaveTextContent('저장했어요.');
  });

  it('안내·주의는 알림 역할 없이 보여 준다', () => {
    render(
      <>
        <Notice tone="note">안내</Notice>
        <Notice tone="warn">주의</Notice>
      </>,
    );

    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    expect(screen.queryByRole('status')).not.toBeInTheDocument();
    expect(screen.getByText('안내')).toBeInTheDocument();
    expect(screen.getByText('주의')).toBeInTheDocument();
  });

  it('요청 ID·실행 ID와 행동 버튼을 함께 보여 준다', () => {
    render(
      <Notice
        tone="error"
        requestId="req_7f3c21"
        traceId="run-q8w2e5r1t9"
        actions={<Button size="sm">다시 시도</Button>}
      >
        LLM 응답 오류로 3번 시도 모두 실패했습니다.
      </Notice>,
    );

    expect(screen.getByText('요청 ID').nextElementSibling).toHaveTextContent('req_7f3c21');
    expect(screen.getByText('실행 ID').nextElementSibling).toHaveTextContent('run-q8w2e5r1t9');
    expect(screen.getByRole('button', { name: '다시 시도' })).toBeInTheDocument();
  });

  it('ID가 없으면 ID 줄을 그리지 않는다', () => {
    render(<Notice tone="error">실패</Notice>);

    expect(screen.queryByText('요청 ID')).not.toBeInTheDocument();
    expect(screen.queryByText('실행 ID')).not.toBeInTheDocument();
  });
});
