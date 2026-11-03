import { fireEvent, screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { createStaticAuthSource } from '../../auth/staticAuthSource';
import {
  LOCATION_TEST_ID,
  renderWithRouteSource,
  TEST_AUTH_STATES,
} from '../../test/renderWithRoute';
import { MOCK_REVIEW_DETAILS } from './reviewMocks';

const operator = createStaticAuthSource(TEST_AUTH_STATES.operator);
const PENDING = MOCK_REVIEW_DETAILS[0];

describe('ROC-50 운영자 진열 심사 목데이터 연결', () => {
  it('/admin은 진열 요청 목록이고 상태 필터로 좁힌다', () => {
    renderWithRouteSource('/admin', operator);
    expect(
      screen.getByRole('heading', { level: 1, name: '서비스 운영자 페이지' }),
    ).toBeInTheDocument();
    expect(within(screen.getByRole('table')).getAllByRole('row')).toHaveLength(5);

    fireEvent.change(screen.getByLabelText('상태'), { target: { value: 'rejected' } });
    const rows = within(screen.getByRole('table')).getAllByRole('row');
    expect(rows).toHaveLength(2);
    expect(rows[1]).toHaveTextContent('저당 초코 그래놀라바');
  });

  it('상세에서 승인을 확인하면 목록으로 돌아가 완료 알림을 보인다', () => {
    renderWithRouteSource(`/admin/requests/${PENDING.id}`, operator);
    expect(
      screen.getByRole('heading', { level: 1, name: '매콤 닭가슴살 컵밥' }),
    ).toBeInTheDocument();
    expect(
      screen.getByText('가공식품 > 간편조리식품 > 컵밥', { selector: 'dd' }),
    ).toBeInTheDocument();
    // ROC-183: 목 가격 통계(Figma 143:221 예시 값)로 가격 참고를 보인다.
    expect(
      screen.getByText(/같은 소분류 중앙값 4,200원 \(−7\.1%, 25~75% 2,500~6,900원\)/),
    ).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: '진열 승인' }));
    fireEvent.click(
      within(screen.getByRole('dialog', { name: '진열을 승인할까요?' })).getByRole('button', {
        name: '진열 승인',
      }),
    );

    expect(screen.getByTestId(LOCATION_TEST_ID)).toHaveTextContent('/admin');
    expect(
      screen.getByText('‘매콤 닭가슴살 컵밥’ 진열을 승인했어요 · 장보기에 바로 보여요'),
    ).toBeInTheDocument();
  });

  it('상세에서 반려하면 목록으로 돌아가 반려 알림을 보인다', () => {
    renderWithRouteSource(`/admin/requests/${PENDING.id}`, operator);
    fireEvent.change(screen.getByLabelText(/반려 사유/), {
      target: { value: '효능 표현을 빼 주세요.' },
    });
    fireEvent.click(screen.getByRole('button', { name: '반려' }));
    expect(screen.getByTestId(LOCATION_TEST_ID)).toHaveTextContent('/admin');
    expect(
      screen.getByText('‘매콤 닭가슴살 컵밥’ 진열 요청을 반려했어요 · 기업 화면에 사유가 보여요'),
    ).toBeInTheDocument();
  });

  it('없는 요청이면 찾을 수 없다고 알린다', () => {
    renderWithRouteSource('/admin/requests/unknown', operator);
    expect(
      screen.getByRole('heading', { level: 1, name: '진열 요청을 찾을 수 없어요' }),
    ).toBeInTheDocument();
  });
});
