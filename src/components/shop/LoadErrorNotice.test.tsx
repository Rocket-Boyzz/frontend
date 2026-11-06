import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { DEFAULT_LOAD_ERROR_MESSAGE, LoadErrorNotice } from './LoadErrorNotice';

describe('LoadErrorNotice 제목 (ROC-36 검토 반영)', () => {
  it('ROC-36: 제목이 없으면 서버 message만 보이고, message도 없으면 상품 기본 문구가 보인다', () => {
    const { rerender } = render(<LoadErrorNotice error={{ message: '서버 문구' }} />);
    expect(screen.getByRole('alert')).toHaveTextContent('서버 문구');

    rerender(<LoadErrorNotice error={{}} />);
    expect(screen.getByRole('alert')).toHaveTextContent(DEFAULT_LOAD_ERROR_MESSAGE);
  });

  it('ROC-36: 제목이 있으면 제목 다음 줄에 서버 message를 보이고 요청 ID·다시 시도도 그대로 둔다', () => {
    const onRetry = vi.fn();
    render(
      <LoadErrorNotice
        error={{ title: '카테고리를 불러오지 못했어요', message: '서버 문구', requestId: 'req_1' }}
        onRetry={onRetry}
      />,
    );

    const alert = screen.getByRole('alert');
    expect(alert).toHaveTextContent('카테고리를 불러오지 못했어요 서버 문구');
    expect(alert).toHaveTextContent('req_1');
    fireEvent.click(screen.getByRole('button', { name: '다시 시도' }));
    expect(onRetry).toHaveBeenCalledTimes(1);
  });

  it('ROC-36: 제목이 있고 message가 없으면 상품이라는 말이 든 기본 문구 대신 다시 시도 안내를 보인다', () => {
    render(<LoadErrorNotice error={{ title: '카테고리를 불러오지 못했어요' }} />);

    const alert = screen.getByRole('alert');
    expect(alert).toHaveTextContent('카테고리를 불러오지 못했어요 잠시 후 다시 시도해 주세요.');
    expect(alert).not.toHaveTextContent('상품');
  });
});
