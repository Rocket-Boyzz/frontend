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

  it('ROC-276: direction이 세로(기본)면 flex-col, 가로면 flex-row 하나만 가진다', () => {
    const { rerender } = render(<StepList label="단계" steps={['가', '나']} currentIndex={0} />);

    let list = screen.getByRole('list', { name: '단계' });
    expect(list).toHaveClass('flex', 'gap-2', 'flex-col');
    expect(list).not.toHaveClass('flex-row');

    rerender(
      <StepList label="단계" steps={['가', '나']} currentIndex={0} direction="horizontal" />,
    );
    list = screen.getByRole('list', { name: '단계' });
    expect(list).toHaveClass('flex', 'gap-2', 'flex-row');
    expect(list).not.toHaveClass('flex-col');
  });

  it('ROC-276: itemClassName은 단계 상태(done·current·todo)를 받아 항목마다 다른 클래스를 준다', () => {
    render(
      <StepList
        label="단계"
        steps={['가', '나', '다']}
        currentIndex={1}
        itemClassName={(state) => `item-${state}`}
      />,
    );

    const items = screen.getAllByRole('listitem');
    expect(items[0]).toHaveClass('item-done');
    expect(items[1]).toHaveClass('item-current');
    expect(items[2]).toHaveClass('item-todo');
  });

  it('ROC-276: labelClassName은 모든 단계 글자에 붙는다', () => {
    render(<StepList label="단계" steps={['가', '나']} currentIndex={0} labelClassName="nowrap" />);

    const labels = screen.getAllByRole('listitem').map((item) => item.lastElementChild);
    expect(labels).toHaveLength(2);
    labels.forEach((label) => expect(label).toHaveClass('nowrap'));
  });

  it('ROC-276: renderCurrentPrefix는 현재 단계 글자 앞에만, 그 단계 번호(0부터)와 함께 붙는다', () => {
    render(
      <StepList
        label="단계"
        steps={['가', '나', '다']}
        currentIndex={1}
        renderCurrentPrefix={(index) => <span data-testid="prefix">{index + 1}/3 · </span>}
      />,
    );

    const prefixes = screen.getAllByTestId('prefix');
    expect(prefixes).toHaveLength(1);
    expect(prefixes[0]).toHaveTextContent('2/3 ·');
    expect(screen.getAllByRole('listitem')[1]).toContainElement(prefixes[0]);
  });

  it('ROC-276: 완료 단계는 체크 아이콘을 그리고, 현재·할 일 단계는 번호를 그린다', () => {
    const { container } = render(
      <StepList label="단계" steps={['가', '나', '다']} currentIndex={1} />,
    );

    const items = screen.getAllByRole('listitem');
    expect(items[0].querySelector('[data-icon="check"]')).not.toBeNull();
    expect(items[1].querySelector('[data-icon]')).toBeNull();
    expect(container.querySelectorAll('[data-icon="check"]')).toHaveLength(1);
    expect(items[1]).toHaveTextContent('2나');
    expect(items[2]).toHaveTextContent('3다');
  });
});
