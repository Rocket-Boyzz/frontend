import { fireEvent, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { renderInRouter } from '../../test/renderInRouter';
import { ProfileEditPage } from './ProfileEditPage';

const SAVE = '저장하기';

describe('ProfileEditPage (ROC-28 SCR-004 내 정보 수정)', () => {
  it('ROC-28 — 기존 값을 골라 둔 채 보여 주고, 저장하기로 바꾼 값을 넘긴다', () => {
    const handleSubmit = vi.fn();
    renderInRouter(
      <ProfileEditPage
        nickname="장보는곰"
        initialAgeGroup="20대"
        initialGender="여"
        onSubmit={handleSubmit}
      />,
    );

    expect(screen.getByRole('radio', { name: '20대' })).toBeChecked();
    expect(screen.getByRole('radio', { name: '여성' })).toBeChecked();
    fireEvent.click(screen.getByRole('radio', { name: '30대' }));
    fireEvent.click(screen.getByRole('button', { name: SAVE }));

    expect(handleSubmit).toHaveBeenCalledWith({ ageGroup: '30대', gender: '여' });
  });

  it('ROC-28 — 마이페이지로 돌아가는 링크가 있다', () => {
    renderInRouter(<ProfileEditPage initialAgeGroup="20대" initialGender="여" />);

    const links = screen.getAllByRole('link', { name: /마이페이지/ });
    expect(links.length).toBeGreaterThan(0);
    for (const link of links) expect(link).toHaveAttribute('href', '/my');
  });

  it('ROC-28 — 하단 고정 버튼 영역은 폼 간격 18에 맞춰 위 여백을 줄인다(199:2247: 본문 아래 16 + 버튼 영역 위 12)', () => {
    renderInRouter(<ProfileEditPage initialAgeGroup="20대" initialGender="여" />);

    expect(screen.getByRole('button', { name: SAVE }).parentElement).toHaveClass('max-lg:pt-2.5');
  });

  it('ROC-28 — 저장 완료면 저장한 값으로 성공 안내를 보인다(199:2188)', () => {
    renderInRouter(
      <ProfileEditPage
        initialAgeGroup="30대"
        initialGender="여"
        savedProfile={{ ageGroup: '30대', gender: '여' }}
      />,
    );

    expect(screen.getByRole('status')).toHaveTextContent(
      '저장했어요 · 다음 반응부터 30대·여성으로 집계돼요.',
    );
  });

  it('ROC-28 — 저장한 뒤 다시 고르면 지난 저장 안내는 숨긴다', () => {
    renderInRouter(
      <ProfileEditPage
        initialAgeGroup="30대"
        initialGender="여"
        savedProfile={{ ageGroup: '30대', gender: '여' }}
      />,
    );

    fireEvent.click(screen.getByRole('radio', { name: '40대' }));

    expect(screen.queryByText(/저장했어요/)).not.toBeInTheDocument();
  });

  it('ROC-28 — 처리 중이면 저장하기를 막고 aria-busy를 둔다', () => {
    renderInRouter(<ProfileEditPage initialAgeGroup="20대" initialGender="여" isSubmitting />);

    const button = screen.getByRole('button', { name: SAVE });
    expect(button).toHaveAttribute('aria-disabled', 'true');
    expect(button).toHaveAttribute('aria-busy', 'true');
  });

  it('ROC-28 — 저장 실패는 오류 Notice로 보인다(Figma에 없음)', () => {
    renderInRouter(
      <ProfileEditPage
        initialAgeGroup="20대"
        initialGender="여"
        saveError={{ message: '잠시 후 다시 시도해 주세요.', requestId: 'req_2' }}
      />,
    );

    const alert = screen.getByRole('alert');
    expect(alert).toHaveTextContent('잠시 후 다시 시도해 주세요.');
    expect(alert).toHaveTextContent('req_2');
  });

  it('ROC-28 — 기존 값을 불러오는 중이면 자리표시를 보이고 고를 수 없다(Figma에 없음)', () => {
    renderInRouter(<ProfileEditPage isLoading />);

    expect(screen.getByRole('status')).toHaveTextContent('내 정보를 불러오는 중');
    expect(screen.queryByRole('radio')).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: SAVE })).toHaveAttribute('aria-disabled', 'true');
  });

  it('ROC-28 — 불러오기 실패면 오류와 다시 시도를 보이고 저장하기는 없다(Figma에 없음)', () => {
    const handleRetry = vi.fn();
    renderInRouter(<ProfileEditPage loadError={{ requestId: 'req_3' }} onRetry={handleRetry} />);

    const alert = screen.getByRole('alert');
    expect(alert).toHaveTextContent('내 정보를 불러오지 못했어요');
    expect(alert).toHaveTextContent('req_3');
    fireEvent.click(screen.getByRole('button', { name: '다시 시도' }));
    expect(handleRetry).toHaveBeenCalled();
    expect(screen.queryByRole('button', { name: SAVE })).not.toBeInTheDocument();
    expect(screen.queryByRole('radio')).not.toBeInTheDocument();
  });
});
