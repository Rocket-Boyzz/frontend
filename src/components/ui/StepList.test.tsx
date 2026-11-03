import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { StepList } from './StepList';

describe('ROC-61 StepList(Figma Step 29:67, 세로 목록)', () => {
  it('현재 단계 앞은 완료, 뒤는 할 일로 보이고 현재 단계를 aria-current로 알린다', () => {
    render(<StepList label="리포트 생성 단계" steps={['집계', '작성', '검사']} currentIndex={1} />);

    const list = screen.getByRole('list', { name: '리포트 생성 단계' });
    const items = screen.getAllByRole('listitem');
    expect(list).toContainElement(items[0]);
    expect(items[0]).toHaveTextContent('집계 (완료)');
    expect(items[1]).toHaveAttribute('aria-current', 'step');
    expect(items[1].querySelector('.text-body-sm-strong')).toHaveTextContent('작성');
    expect(items[2]).not.toHaveAttribute('aria-current');
    expect(items[2]).toHaveTextContent('3검사');
  });

  it('단계 이름이 겹쳐도 key 경고 없이 모두 그린다', () => {
    const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
    try {
      render(<StepList label="단계" steps={['확인', '확인']} currentIndex={0} />);
      expect(screen.getAllByRole('listitem')).toHaveLength(2);
      const messages = errorSpy.mock.calls.map((args) => args.map(String).join(' '));
      expect(messages.filter((message) => message.includes('same key'))).toEqual([]);
    } finally {
      errorSpy.mockRestore();
    }
  });
});
