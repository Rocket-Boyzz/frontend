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

describe('ROC-174 /biz/create 단계 흐름(SCR-019 → 020 → 수정 → 019)', () => {
  it('최종 미리보기로 갔다가 수정으로 돌아오면 입력값과 대표 이미지가 그대로다', async () => {
    Object.assign(URL, { createObjectURL: vi.fn(() => 'blob:flow'), revokeObjectURL: vi.fn() });
    const { container } = renderInRouter(<ProductCreateContainer />);

    choose(/중분류/, '10');
    choose(/소분류/, '101');
    fireEvent.change(screen.getByLabelText(/상품명/), { target: { value: '버터풍미 오징어채' } });
    fireEvent.change(screen.getByLabelText(/테스트 가격/), { target: { value: '4900' } });
    fireEvent.change(screen.getByLabelText(/용량/), { target: { value: '200g · 1개' } });
    fireEvent.change(screen.getByLabelText(/핵심 특징/), { target: { value: '버터 풍미' } });
    fireEvent.change(screen.getByRole('textbox', { name: '상품 상세 설명' }), {
      target: { value: '고소한 오징어채.' },
    });
    const file = new File(['png'], 'butter_squid.png', { type: 'image/png' });
    fireEvent.change(screen.getByLabelText('대표 이미지 파일'), { target: { files: [file] } });
    await waitFor(() => expect(screen.queryByText(/올리는 중이에요/)).not.toBeInTheDocument());

    fireEvent.click(screen.getByRole('button', { name: '최종 미리보기' }));
    expect(container.querySelector('[data-screen-id="SCR-020"]')).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: '등록 전 마지막으로 확인해 주세요' })).toHaveFocus();

    fireEvent.click(screen.getByRole('button', { name: '수정' }));
    expect(container.querySelector('[data-screen-id="SCR-019"]')).toBeInTheDocument();
    expect(screen.getByLabelText(/상품명/)).toHaveValue('버터풍미 오징어채');
    expect(screen.getByLabelText(/소분류/)).toHaveValue('101');
    expect(screen.getByText('butter_squid.png')).toBeInTheDocument();
  });
});
