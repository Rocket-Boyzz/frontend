import { fireEvent, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { renderInRouter } from '../../test/renderInRouter';
import { MobileSearchSheet } from './MobileSearchSheet';

function renderSheet(props: Partial<Parameters<typeof MobileSearchSheet>[0]> = {}) {
  const onSubmit = vi.fn();
  const onClose = vi.fn();
  renderInRouter(<MobileSearchSheet onSubmit={onSubmit} onClose={onClose} {...props} />);
  return { onSubmit, onClose };
}

function input() {
  return screen.getByRole('textbox', { name: '상품 검색' });
}

describe('MobileSearchSheet 모바일 검색 전체 화면 (ROC-35, Figma 모바일 검색 390)', () => {
  it('ROC-35: 상품 검색 대화상자로 열리고 검색 입력에 포커스가 간다', () => {
    renderSheet();

    expect(screen.getByRole('dialog', { name: '상품 검색' })).toBeInTheDocument();
    expect(input()).toHaveFocus();
    expect(screen.getByText('상품 이름이나 키워드로 찾아 보세요.')).toBeInTheDocument();
  });

  it('ROC-35: 검색어를 제출하면 앞뒤 공백을 지운 검색어를 넘긴다', () => {
    const { onSubmit } = renderSheet();

    fireEvent.change(input(), { target: { value: '  트러플 라면 ' } });
    fireEvent.submit(screen.getByRole('search'));

    expect(onSubmit).toHaveBeenCalledExactlyOnceWith('트러플 라면');
  });

  it('ROC-35: 빈 검색어는 제출하지 않고 입력칸을 비운 채 포커스를 둔다(데스크톱 검색창과 같다)', () => {
    const { onSubmit } = renderSheet();

    fireEvent.change(input(), { target: { value: '   ' } });
    fireEvent.submit(screen.getByRole('search'));

    expect(onSubmit).not.toHaveBeenCalled();
    expect(input()).toHaveValue('');
    expect(input()).toHaveFocus();
  });

  it('ROC-35: 지금 검색어가 있으면 입력칸에 채워 연다', () => {
    renderSheet({ keyword: '마라' });

    expect(input()).toHaveValue('마라');
  });

  it('ROC-35: 뒤로 버튼과 Esc로 닫는다', () => {
    const { onClose } = renderSheet();

    fireEvent.click(screen.getByRole('button', { name: '닫기' }));
    fireEvent.keyDown(screen.getByRole('dialog'), { key: 'Escape' });

    expect(onClose).toHaveBeenCalledTimes(2);
  });
});
