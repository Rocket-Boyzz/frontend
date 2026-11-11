import { fireEvent, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { renderInRouter } from '../../test/renderInRouter';
import { BizLoginPage } from './BizLoginPage';

const FAILED = '아이디 또는 비밀번호가 맞지 않아요. 다시 입력해 주세요.';

function fillAndSubmit() {
  fireEvent.change(screen.getByLabelText('아이디'), { target: { value: 'gaon_foods' } });
  fireEvent.change(screen.getByLabelText('비밀번호'), { target: { value: 'secret123' } });
  fireEvent.click(screen.getByRole('button', { name: '로그인' }));
}

describe('BizLoginPage(SCR-014)', () => {
  it('제목·입력칸·회원가입 링크·처음으로 링크를 그린다', () => {
    renderInRouter(<BizLoginPage />);

    expect(screen.getByRole('heading', { level: 1, name: '기업 로그인' })).toBeInTheDocument();
    expect(screen.getByLabelText('비밀번호')).toHaveAttribute('type', 'password');
    // 데스크톱 안내 상자와 모바일 글자 링크가 모두 /biz/signup 으로 간다.
    for (const link of screen.getAllByRole('link', { name: '기업 회원가입 ›' })) {
      expect(link).toHaveAttribute('href', '/biz/signup');
    }
    for (const link of screen.getAllByRole('link', { name: /처음으로/ })) {
      expect(link).toHaveAttribute('href', '/');
    }
  });

  it('모바일 상단 제목(기업 로그인)은 h1과 같아 화면 읽기 프로그램에서 숨긴다', () => {
    renderInRouter(<BizLoginPage />);

    expect(screen.getByText('기업 로그인', { selector: 'p' })).toHaveAttribute(
      'aria-hidden',
      'true',
    );
  });

  it('모바일 상단 브랜드 영역은 스크롤 영역(main) 맨 위에서 폼과 함께 스크롤된다', () => {
    renderInRouter(<BizLoginPage />);

    const main = screen.getByRole('main');
    const header = main.querySelector('header');
    expect(header).toBe(main.firstElementChild);
    expect(header).toHaveClass('shrink-0', 'lg:hidden');
  });

  it('제출하면 API 필드 이름(loginId·password)으로 값을 넘긴다', () => {
    const handleSubmit = vi.fn();
    renderInRouter(<BizLoginPage onSubmit={handleSubmit} />);

    fillAndSubmit();

    expect(handleSubmit).toHaveBeenCalledWith({ loginId: 'gaon_foods', password: 'secret123' });
  });

  it('로그인 실패면 두 칸을 오류로 표시하고 문구는 비밀번호 칸 아래에 한 번만 둔다(188:3371)', () => {
    renderInRouter(<BizLoginPage errorMessage={FAILED} />);

    const loginId = screen.getByLabelText('아이디');
    const password = screen.getByLabelText('비밀번호');
    expect(loginId).toHaveAttribute('aria-invalid', 'true');
    expect(password).toHaveAttribute('aria-invalid', 'true');
    expect(screen.getAllByText(FAILED)).toHaveLength(1);
    expect(loginId).toHaveAccessibleDescription(FAILED);
    expect(password).toHaveAccessibleDescription(FAILED);
  });

  it('요청 중이면 로그인 버튼을 막는다', () => {
    const handleSubmit = vi.fn();
    renderInRouter(<BizLoginPage isSubmitting onSubmit={handleSubmit} />);

    const button = screen.getByRole('button', { name: '로그인' });
    expect(button).toHaveAttribute('aria-disabled', 'true');
    expect(button).toHaveAttribute('aria-busy', 'true');
  });

  // TC 시나리오 없음: ROC-273 — 로그인 요청 중에도 버튼에 포커스가 남고 다시 눌러도 요청을 또 보내지 않는다(WCAG 2.4.3)
  it('ROC-273: 요청 중에는 포커스가 로그인 버튼에 남고, 눌러도 다시 제출하지 않는다', () => {
    const handleSubmit = vi.fn();
    renderInRouter(<BizLoginPage isSubmitting onSubmit={handleSubmit} />);
    fireEvent.change(screen.getByLabelText('아이디'), { target: { value: 'gaon_foods' } });
    fireEvent.change(screen.getByLabelText('비밀번호'), { target: { value: 'secret123' } });

    const button = screen.getByRole('button', { name: '로그인' });
    button.focus();
    fireEvent.click(button);

    expect(handleSubmit).not.toHaveBeenCalled();
    expect(button).toHaveFocus();
  });
});
