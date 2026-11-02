import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { renderInRouter } from '../../test/renderInRouter';
import { ProductCreateContainer } from './ProductCreateContainer';

function choose(label: RegExp, value: string) {
  fireEvent.change(screen.getByLabelText(label), { target: { value } });
}

describe('ROC-43 SCR-019 목데이터 연결', () => {
  it('고른 소분류에 따라 가격 참고 정상·표본 부족·통계 없음을 보여 준다', () => {
    renderInRouter(<ProductCreateContainer />);

    choose(/중분류/, '10');
    choose(/소분류/, '101');
    expect(screen.getByText(/^가격 참고\(같은 소분류 기준\): 평균 4,350원/)).toBeInTheDocument();

    choose(/소분류/, '102');
    expect(screen.getByText(/같은 소분류 상품이 2개뿐이라/)).toBeInTheDocument();

    choose(/중분류/, '11');
    expect(
      screen.getByText('중분류·소분류를 고르면 같은 분류 상품의 가격 참고를 보여 드려요.'),
    ).toBeInTheDocument();
    choose(/소분류/, '112');
    expect(screen.getByText(/아직 가격 참고 정보가 없어요/)).toBeInTheDocument();
  });
});

describe('ROC-45 대표 이미지 목 업로드', () => {
  it('파일을 고르면 올리는 중을 거쳐 올린 이미지로 바뀌고 미리보기에 보인다', async () => {
    const createObjectURL = vi.fn(() => 'blob:mock-preview');
    const revokeObjectURL = vi.fn();
    Object.assign(URL, { createObjectURL, revokeObjectURL });
    renderInRouter(<ProductCreateContainer />);

    const file = new File(['png'], 'butter_squid.png', { type: 'image/png' });
    fireEvent.change(screen.getByLabelText('대표 이미지 파일'), { target: { files: [file] } });

    expect(screen.getByText(/올리는 중이에요/)).toBeInTheDocument();
    await waitFor(() => expect(screen.queryByText(/올리는 중이에요/)).not.toBeInTheDocument());
    expect(screen.getByText('butter_squid.png')).toBeInTheDocument();
    expect(
      within(screen.getByRole('region', { name: /미리보기/ })).getByRole('img'),
    ).toHaveAttribute('src', 'blob:mock-preview');

    fireEvent.click(screen.getByRole('button', { name: '제거' }));
    expect(revokeObjectURL).toHaveBeenCalledWith('blob:mock-preview');
  });
});
