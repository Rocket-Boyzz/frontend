import { fireEvent, render, screen, within } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { SelectTileGroup } from './SelectTileGroup';

const OPTIONS = [
  { value: '여', label: '여성' },
  { value: '남', label: '남성' },
] as const;

function radioLabels(container: HTMLElement) {
  return within(container)
    .getAllByRole('radio')
    .map((radio) => radio.closest('label')?.textContent);
}

describe('SelectTileGroup (ROC-28 Figma Select Tile 177:127)', () => {
  it('ROC-28 — 이름 있는 그룹 안에 같은 name의 네이티브 라디오로 그린다(화살표 키 이동은 브라우저 기본)', () => {
    render(
      <SelectTileGroup
        legend="성별"
        name="gender"
        columns={2}
        options={OPTIONS}
        value={null}
        onChange={() => {}}
      />,
    );

    const group = screen.getByRole('group', { name: '성별' });
    expect(radioLabels(group)).toEqual(['여성', '남성']);
    for (const radio of within(group).getAllByRole('radio')) {
      expect(radio).toHaveAttribute('name', 'gender');
      expect(radio).not.toBeChecked();
    }
  });

  it('ROC-28 — 고른 값이 선택 상태가 되고, 다른 타일을 누르면 그 값을 넘긴다', () => {
    const handleChange = vi.fn();
    render(
      <SelectTileGroup
        legend="성별"
        name="gender"
        columns={2}
        options={OPTIONS}
        value="여"
        onChange={handleChange}
      />,
    );

    expect(screen.getByRole('radio', { name: '여성' })).toBeChecked();
    fireEvent.click(screen.getByRole('radio', { name: '남성' }));

    expect(handleChange).toHaveBeenCalledWith('남');
  });

  it('ROC-28 — 안내 문구는 그룹 설명으로 연결한다', () => {
    render(
      <SelectTileGroup
        legend="성별"
        name="gender"
        columns={2}
        options={OPTIONS}
        value={null}
        onChange={() => {}}
        hint="성별을 골라 주세요."
      />,
    );

    expect(screen.getByRole('group', { name: '성별' })).toHaveAccessibleDescription(
      '성별을 골라 주세요.',
    );
  });

  it('ROC-28 — disabled면 모든 타일을 고를 수 없다', () => {
    render(
      <SelectTileGroup
        legend="성별"
        name="gender"
        columns={2}
        options={OPTIONS}
        value="여"
        onChange={() => {}}
        disabled
      />,
    );

    for (const radio of screen.getAllByRole('radio')) expect(radio).toBeDisabled();
  });
});
