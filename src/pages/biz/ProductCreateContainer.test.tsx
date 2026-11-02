import { fireEvent, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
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
