import { fireEvent, screen, within } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { renderInRouter } from '../../test/renderInRouter';
import { ADMIN_LOGGED_OUT_MESSAGE, AdminLoginPage } from './AdminLoginPage';

const FAILED = '운영자 ID 또는 비밀번호가 맞지 않아요. 다시 확인해 주세요.';

describe('AdminLoginPage(SCR-024)', () => {
  it('운영자 ID·비밀번호로 제출하고, 처음으로 링크는 두지 않는다', () => {
    const handleSubmit = vi.fn();
    renderInRouter(<AdminLoginPage onSubmit={handleSubmit} />);

    expect(screen.getByRole('heading', { level: 1, name: '운영자 로그인' })).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: /처음으로/ })).not.toBeInTheDocument();

    fireEvent.change(screen.getByLabelText('운영자 ID'), { target: { value: 'admin' } });
    fireEvent.change(screen.getByLabelText('비밀번호'), { target: { value: 'pw' } });
    fireEvent.click(screen.getByRole('button', { name: '로그인' }));

    expect(handleSubmit).toHaveBeenCalledWith({ loginId: 'admin', password: 'pw' });
  });

  it('로그인 실패면 오류 Notice와 비밀번호 칸 오류 테두리를 보인다(201:592)', () => {
    renderInRouter(<AdminLoginPage errorMessage={FAILED} />);

    expect(screen.getByRole('alert')).toHaveTextContent(FAILED);
    expect(screen.getByLabelText('비밀번호')).toHaveAttribute('aria-invalid', 'true');
    expect(screen.getByLabelText('운영자 ID')).not.toHaveAttribute('aria-invalid');
  });

  it('기본으로는 Toast를 띄우지 않고, 로그아웃 직후면 "로그아웃했어요"를 띄운다(201:661)', () => {
    const { unmount } = renderInRouter(<AdminLoginPage />);
    expect(screen.getByRole('status')).toBeEmptyDOMElement();
    unmount();

    renderInRouter(<AdminLoginPage showLoggedOutToast />);
    const status = screen.getByRole('status');
    expect(within(status).getByText(ADMIN_LOGGED_OUT_MESSAGE)).toBeInTheDocument();
    // 오른쪽 폼 영역 가운데(왼쪽 패널 620 다음)에 띄운다.
    expect(status).toHaveClass('lg:left-155');
  });
});
