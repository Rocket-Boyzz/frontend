import { act, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { ProductCategory } from './productTypes';
import { SubcategoryChips } from './SubcategoryChips';

/*
 * jsdom은 레이아웃을 계산하지 않아 칩 너비·줄 너비를 직접 정한다. 버튼 너비 = 글자 수 × 10 + 28, 칩 사이 간격 8
 * (실제 Tab Chip은 좌우 14 + 글자 너비, 간격 gap-2). 줄 너비는 줄 바깥 칸(clientWidth)으로 읽는다.
 * 글자 수에는 버튼 안의 모든 글자가 들어간다. 더보기 버튼("더보기 ▾")은 5글자라 78이다.
 */
const SUBS: ProductCategory[] = [
  { id: 31, name: '일반스낵' },
  { id: 32, name: '쿠키/비스킷' },
  { id: 33, name: '파이/케익' },
  { id: 34, name: '기타과자' },
  { id: 35, name: '그래놀라' },
];

let lineWidth = 0;
let resizeCallbacks: ResizeObserverCallback[] = [];

class FakeResizeObserver {
  constructor(callback: ResizeObserverCallback) {
    resizeCallbacks.push(callback);
  }
  observe() {}
  unobserve() {}
  disconnect() {}
}

function notifyResize() {
  act(() => {
    for (const callback of [...resizeCallbacks]) callback([], {} as ResizeObserver);
  });
}

beforeEach(() => {
  resizeCallbacks = [];
  vi.stubGlobal('ResizeObserver', FakeResizeObserver);
  vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(function (
    this: HTMLElement,
  ) {
    const width = this.tagName === 'BUTTON' ? (this.textContent ?? '').length * 10 + 28 : 0;
    return { width } as DOMRect;
  });
  vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockImplementation(() => lineWidth);
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

function renderChips(props: Partial<Parameters<typeof SubcategoryChips>[0]> = {}) {
  const onSelectSubcategory = vi.fn();
  const view = render(
    <SubcategoryChips
      middleName="스낵/과자"
      subcategories={SUBS}
      selectedSubcategoryId={null}
      onSelectSubcategory={onSelectSubcategory}
      {...props}
    />,
  );
  return { ...view, onSelectSubcategory };
}

function chipNames(group: HTMLElement): string[] {
  return within(group)
    .getAllByRole('button')
    .map((button) => button.textContent ?? '');
}

describe('SubcategoryChips 선택 표시·순서 (ROC-232)', () => {
  it('ROC-232: "전체"가 맨 앞, 소분류 칩이 그 뒤에 오고, 고른 것이 없으면 "전체"가 선택 상태다', () => {
    lineWidth = 1000;
    renderChips();

    const group = screen.getByRole('group', { name: '스낵/과자 소분류' });
    expect(chipNames(group)).toEqual([
      '전체',
      '일반스낵',
      '쿠키/비스킷',
      '파이/케익',
      '기타과자',
      '그래놀라',
    ]);
    expect(within(group).getByRole('button', { name: '전체' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    expect(within(group).getByRole('button', { name: '쿠키/비스킷' })).toHaveAttribute(
      'aria-pressed',
      'false',
    );
  });

  it('ROC-232: 고른 소분류는 "전체" 바로 다음 맨 앞에 두고 나머지는 원래 순서를 지킨다. "전체"는 선택이 아니다', () => {
    lineWidth = 1000;
    renderChips({ selectedSubcategoryId: 34 });

    const group = screen.getByRole('group', { name: '스낵/과자 소분류' });
    expect(chipNames(group)).toEqual([
      '전체',
      '기타과자',
      '일반스낵',
      '쿠키/비스킷',
      '파이/케익',
      '그래놀라',
    ]);
    expect(within(group).getByRole('button', { name: '기타과자' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    expect(within(group).getByRole('button', { name: '전체' })).toHaveAttribute(
      'aria-pressed',
      'false',
    );
  });

  it('ROC-232: 선택 칩은 tint 바탕에 primary 굵은 글자이고, 선택 칩이 아니면 흰 바탕 칩이다', () => {
    lineWidth = 1000;
    renderChips({ selectedSubcategoryId: 32 });

    const selected = screen.getByRole('button', { name: '쿠키/비스킷' });
    expect(selected).toHaveClass('bg-tint', 'text-primary', 'text-body-sm-strong');
    expect(selected).not.toHaveClass('bg-ink');
    expect(screen.getByRole('button', { name: '일반스낵' })).toHaveClass(
      'bg-surface',
      'border-line2',
    );
  });

  it('ROC-232: 소분류 칩을 누르면 그 id를, "전체"를 누르면 null을 넘긴다', () => {
    lineWidth = 1000;
    const { onSelectSubcategory } = renderChips({ selectedSubcategoryId: 32 });

    fireEvent.click(screen.getByRole('button', { name: '파이/케익' }));
    fireEvent.click(screen.getByRole('button', { name: '전체' }));

    expect(onSelectSubcategory.mock.calls).toEqual([[33], [null]]);
  });

  it('ROC-232: 줄 바탕은 bg/sunken, 모서리 radius/md, 안쪽 여백 12, 칩 간격 8이다(Figma 544:3260)', () => {
    lineWidth = 1000;
    renderChips();

    const group = screen.getByRole('group', { name: '스낵/과자 소분류' });
    const surface = group.closest('.bg-sunk');
    expect(surface).toHaveClass('rounded-md', 'p-3');
    expect(group).toHaveClass('flex-wrap', 'gap-2');
  });
});

describe('SubcategoryChips 더보기·접기 (ROC-232)', () => {
  // 전체 48, 소분류 칩 68·88·78·68·68, 더보기 버튼 78. 칩 6개를 한 줄에 놓으면 458이라 380에서는 넘친다.
  it('ROC-232: 칩이 한 줄에 모두 들어가면 더보기 버튼을 두지 않는다', () => {
    lineWidth = 1000;
    renderChips();

    expect(screen.queryByRole('button', { name: '더보기' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: '접기' })).not.toBeInTheDocument();
  });

  it('ROC-232: 한 줄을 넘으면 1줄에 들어가는 칩과 더보기 버튼만 보이고 나머지 칩은 숨겨 키보드로도 닿지 않는다', () => {
    lineWidth = 380;
    renderChips({ selectedSubcategoryId: 32 });

    const group = screen.getByRole('group', { name: '스낵/과자 소분류' });
    // 칩 n개 + 버튼(78): n=3 → (56+96+76)+78 = 306 ≤ 380, n=4 → 392 > 380
    expect(chipNames(group)).toEqual([
      '전체',
      '쿠키/비스킷',
      '일반스낵',
      '더보기 ▾',
      '파이/케익',
      '기타과자',
      '그래놀라',
    ]);
    for (const name of ['전체', '쿠키/비스킷', '일반스낵']) {
      expect(within(group).getByRole('button', { name })).not.toHaveAttribute('inert');
    }
    for (const name of ['파이/케익', '기타과자', '그래놀라']) {
      expect(within(group).getByRole('button', { name })).toHaveAttribute('inert');
    }
    const toggle = screen.getByRole('button', { name: '더보기' });
    expect(toggle).toHaveAttribute('aria-expanded', 'false');
    expect(toggle).toHaveAttribute('aria-controls', group.id);
  });

  it('ROC-232: 더보기를 누르면 모든 칩이 보이고 버튼이 마지막 칩 뒤의 "접기"로 바뀌며, 다시 누르면 접힌다', () => {
    lineWidth = 380;
    renderChips();

    const group = screen.getByRole('group', { name: '스낵/과자 소분류' });
    fireEvent.click(screen.getByRole('button', { name: '더보기' }));

    expect(chipNames(group)).toEqual([
      '전체',
      '일반스낵',
      '쿠키/비스킷',
      '파이/케익',
      '기타과자',
      '그래놀라',
      '접기 ▴',
    ]);
    for (const button of within(group).getAllByRole('button')) {
      expect(button).not.toHaveAttribute('inert');
    }
    const collapse = screen.getByRole('button', { name: '접기' });
    expect(collapse).toHaveAttribute('aria-expanded', 'true');

    fireEvent.click(collapse);
    expect(screen.getByRole('button', { name: '더보기' })).toHaveAttribute(
      'aria-expanded',
      'false',
    );
    expect(screen.getByRole('button', { name: '그래놀라' })).toHaveAttribute('inert');
  });

  it('ROC-232: 접힌 줄은 칩 한 줄 높이(36) 안으로 잘라 두 번째 줄부터 보이지 않는다', () => {
    lineWidth = 380;
    renderChips();

    const group = screen.getByRole('group', { name: '스낵/과자 소분류' });
    expect(group).toHaveClass('max-h-11', 'overflow-hidden');

    fireEvent.click(screen.getByRole('button', { name: '더보기' }));
    expect(group).not.toHaveClass('max-h-11');
    expect(group).not.toHaveClass('overflow-hidden');
  });

  it('ROC-232: 펼친 채로 소분류를 고르면 고른 칩이 맨 앞으로 옮겨져도 펼침 상태는 그대로다', () => {
    lineWidth = 380;
    const { rerender, onSelectSubcategory } = renderChips();

    fireEvent.click(screen.getByRole('button', { name: '더보기' }));
    fireEvent.click(screen.getByRole('button', { name: '그래놀라' }));
    expect(onSelectSubcategory).toHaveBeenCalledWith(35);

    rerender(
      <SubcategoryChips
        middleName="스낵/과자"
        subcategories={SUBS}
        selectedSubcategoryId={35}
        onSelectSubcategory={onSelectSubcategory}
      />,
    );
    expect(screen.getByRole('button', { name: '접기' })).toHaveAttribute('aria-expanded', 'true');
    expect(chipNames(screen.getByRole('group', { name: '스낵/과자 소분류' })).slice(0, 2)).toEqual([
      '전체',
      '그래놀라',
    ]);
  });

  it('ROC-232: 줄 너비가 바뀌면(1440 ↔ 390) 다시 재서 1줄에 들어가는 칩 수와 더보기 유무를 바꾼다', () => {
    lineWidth = 1000;
    renderChips();
    expect(screen.queryByRole('button', { name: '더보기' })).not.toBeInTheDocument();

    lineWidth = 380;
    notifyResize();
    expect(screen.getByRole('button', { name: '더보기' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: '그래놀라' })).toHaveAttribute('inert');

    lineWidth = 1000;
    notifyResize();
    expect(screen.queryByRole('button', { name: '더보기' })).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: '그래놀라' })).not.toHaveAttribute('inert');
  });
});
