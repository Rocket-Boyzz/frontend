import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { Button } from './Button';

describe('Button', () => {
  it('기본 type은 button이라 폼을 제출하지 않는다', () => {
    const handleSubmit = vi.fn();
    render(
      <form
        onSubmit={(event) => {
          event.preventDefault();
          handleSubmit();
        }}
      >
        <Button>저장</Button>
      </form>,
    );

    const button = screen.getByRole('button', { name: '저장' });
    expect(button).toHaveAttribute('type', 'button');
    fireEvent.click(button);
    expect(handleSubmit).not.toHaveBeenCalled();
  });

  it('type="submit"을 주면 폼을 제출한다', () => {
    const handleSubmit = vi.fn();
    render(
      <form
        onSubmit={(event) => {
          event.preventDefault();
          handleSubmit();
        }}
      >
        <Button type="submit">저장</Button>
      </form>,
    );

    fireEvent.click(screen.getByRole('button', { name: '저장' }));
    expect(handleSubmit).toHaveBeenCalledTimes(1);
  });

  it('비활성이면 누를 수 없고 비활성으로 알린다', () => {
    const handleClick = vi.fn();
    render(
      <Button disabled onClick={handleClick}>
        진열 요청
      </Button>,
    );

    const button = screen.getByRole('button', { name: '진열 요청' });
    expect(button).toBeDisabled();
    fireEvent.click(button);
    expect(handleClick).not.toHaveBeenCalled();
  });

  it('aria-disabled면 포커스는 남기고, 누를 수 없으며 비활성 모양(50% 투명)이고 hover를 걸지 않는다', () => {
    const handleClick = vi.fn();
    render(
      <Button aria-disabled onClick={handleClick}>
        참여하기
      </Button>,
    );

    const button = screen.getByRole('button', { name: '참여하기' });
    expect(button).toBeEnabled();
    expect(button).toHaveAttribute('aria-disabled', 'true');
    button.focus();
    expect(button).toHaveFocus();
    fireEvent.click(button);
    expect(handleClick).not.toHaveBeenCalled();
    expect(button).toHaveClass('aria-disabled:opacity-50', 'aria-disabled:cursor-not-allowed');
    expect(button).toHaveClass('not-disabled:not-aria-disabled:hover:bg-sunk');
  });
});
