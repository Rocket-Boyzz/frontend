import { fireEvent, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { renderInRouter } from '../../test/renderInRouter';
import { BizSignupPage, COMPANY_STEP_SUBMIT_LABEL } from './BizSignupPage';

const TAKEN = '이미 가입된 사업자등록번호예요. 기업 로그인을 이용하거나 운영자에게 문의해 주세요.';
const VERIFIED = { name: '가온식품', maskedBizRegNo: '123-45-*****' };

describe('BizSignupPage(SCR-015)', () => {
  describe('1단계 회사 정보', () => {
    it('회사명·사업자등록번호를 받고, 버튼 이름은 문서(D-08)의 "사업자등록번호 확인"이다', () => {
      const handleSubmit = vi.fn();
      renderInRouter(<BizSignupPage onSubmitCompany={handleSubmit} />);

      expect(
        screen.getByRole('heading', { level: 1, name: '회사 정보를 입력해 주세요' }),
      ).toBeInTheDocument();
      expect(screen.getByRole('progressbar', { name: '가입 진행률' })).toHaveAttribute(
        'aria-valuenow',
        '1',
      );
      expect(screen.getByRole('textbox', { name: '회사명' })).toHaveAttribute(
        'aria-required',
        'true',
      );

      fireEvent.change(screen.getByRole('textbox', { name: '회사명' }), {
        target: { value: '가온식품' },
      });
      fireEvent.change(screen.getByRole('textbox', { name: '사업자등록번호' }), {
        target: { value: '1234567891' },
      });
      fireEvent.click(screen.getByRole('button', { name: COMPANY_STEP_SUBMIT_LABEL }));

      expect(COMPANY_STEP_SUBMIT_LABEL).toBe('사업자등록번호 확인');
      expect(handleSubmit).toHaveBeenCalledWith({ name: '가온식품', bizRegNo: '1234567891' });
      expect(screen.getByRole('link', { name: '기업 로그인 ›' })).toHaveAttribute(
        'href',
        '/biz/login',
      );
    });

    it('모바일 상단 제목은 폼 h1과 같은 글이라 화면 읽기 프로그램에서 숨긴다', () => {
      renderInRouter(<BizSignupPage />);

      expect(screen.getByText(/회사 정보를\s*입력해 주세요/, { selector: 'p' })).toHaveAttribute(
        'aria-hidden',
        'true',
      );
    });

    it('번호 중복이면 서버 문구를 사업자등록번호 칸 오류로 보이고 입력값을 유지한다(188:3493)', () => {
      renderInRouter(
        <BizSignupPage
          companyDefaults={{ name: '가온식품', bizRegNo: '123-45-67890' }}
          fieldErrors={{ bizRegNo: TAKEN }}
        />,
      );

      const bizRegNo = screen.getByRole('textbox', { name: '사업자등록번호' });
      expect(bizRegNo).toHaveValue('123-45-67890');
      expect(bizRegNo).toHaveAttribute('aria-invalid', 'true');
      expect(bizRegNo).toHaveAccessibleDescription(TAKEN);
      expect(screen.getByRole('textbox', { name: '회사명' })).not.toHaveAttribute('aria-invalid');
    });

    it('필드에 속하지 않는 오류는 폼 위 오류 Notice로 보인다(Figma에 없음)', () => {
      renderInRouter(<BizSignupPage errorMessage="잠시 후 다시 시도해 주세요." />);

      expect(screen.getByRole('alert')).toHaveTextContent('잠시 후 다시 시도해 주세요.');
    });
  });

  describe('2단계 로그인 계정', () => {
    it('가린 번호로 확인 완료를 보이고, 계정 값을 API 필드 이름으로 넘긴다', () => {
      const handleSubmit = vi.fn();
      const handleBack = vi.fn();
      renderInRouter(
        <BizSignupPage
          step="account"
          verifiedCompany={VERIFIED}
          onSubmitAccount={handleSubmit}
          onBack={handleBack}
        />,
      );

      expect(
        screen.getByRole('heading', { level: 1, name: '로그인 계정을 만들어 주세요' }),
      ).toBeInTheDocument();
      expect(screen.getByText('가온식품 · 123-45-***** 번호 확인 완료')).toBeInTheDocument();
      expect(screen.getByRole('progressbar')).toHaveAttribute('aria-valuenow', '2');

      fireEvent.change(screen.getByRole('textbox', { name: '로그인 아이디' }), {
        target: { value: 'gaon_foods' },
      });
      fireEvent.change(screen.getByLabelText(/^비밀번호\*$/), { target: { value: 'password1' } });
      fireEvent.change(screen.getByLabelText(/^비밀번호 확인/), { target: { value: 'password1' } });
      fireEvent.click(screen.getByRole('button', { name: '가입 완료' }));

      expect(handleSubmit).toHaveBeenCalledWith({
        loginId: 'gaon_foods',
        password: 'password1',
        passwordConfirm: 'password1',
      });

      // 데스크톱 "이전" 버튼과 모바일 상단 ← 가 모두 onBack을 부른다.
      fireEvent.click(screen.getByRole('button', { name: '이전' }));
      fireEvent.click(screen.getByRole('button', { name: '이전 단계로' }));
      expect(handleBack).toHaveBeenCalledTimes(2);
    });

    it('필드별 오류를 각 칸에 보인다', () => {
      renderInRouter(
        <BizSignupPage
          step="account"
          verifiedCompany={VERIFIED}
          fieldErrors={{ passwordConfirm: '비밀번호가 서로 달라요.' }}
        />,
      );

      expect(screen.getByLabelText(/^비밀번호 확인/)).toHaveAccessibleDescription(
        '비밀번호가 서로 달라요.',
      );
    });
  });

  describe('가입 완료', () => {
    it('다음 할 일과 관리자 페이지·상품 생성 도우미 링크를 보인다(188:3629)', () => {
      renderInRouter(<BizSignupPage step="complete" verifiedCompany={VERIFIED} />);

      expect(
        screen.getByRole('heading', { level: 1, name: '가입이 끝났어요' }),
      ).toBeInTheDocument();
      expect(screen.getByRole('link', { name: '관리자 페이지' })).toHaveAttribute(
        'href',
        '/biz/admin',
      );
      expect(screen.getByRole('link', { name: '첫 상품 만들기' })).toHaveAttribute(
        'href',
        '/biz/create',
      );
      expect(screen.getAllByText(/환영해요,\s*가온식품/).length).toBeGreaterThan(0);
      expect(screen.queryByRole('textbox')).not.toBeInTheDocument();

      // 모바일 순서(첫 상품 만들기 → 관리자 페이지)가 DOM·포커스 순서이고, 데스크톱에서만 가로로 뒤집는다.
      const create = screen.getByRole('link', { name: '첫 상품 만들기' });
      const admin = screen.getByRole('link', { name: '관리자 페이지' });
      expect(create.compareDocumentPosition(admin) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
      expect(create.parentElement).toHaveClass('flex-col', 'lg:flex-row-reverse');
      // 환영 문구는 h1(가입이 끝났어요)과 달라 화면 읽기 프로그램에서도 읽는다.
      for (const welcome of screen.getAllByText(/환영해요,\s*가온식품/)) {
        expect(welcome).not.toHaveAttribute('aria-hidden');
      }
    });
  });
});
