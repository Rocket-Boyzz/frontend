import { fireEvent, screen, within } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { renderInRouter } from '../../test/renderInRouter';
import { ConsumerLoginPage } from './ConsumerLoginPage';

describe('ConsumerLoginPage', () => {
  describe('SCR-002 소셜 계정 선택', () => {
    it('카카오·네이버·Google 버튼만 있고 이메일·기업 가입 입력은 없다(ADR-009, FR-002)', () => {
      renderInRouter(<ConsumerLoginPage />);

      expect(
        screen.getByRole('heading', { level: 1, name: '가상 쇼핑 시작하기' }),
      ).toBeInTheDocument();
      expect(screen.getAllByRole('button').map((button) => button.textContent)).toEqual([
        'K카카오로 계속하기',
        'N네이버로 계속하기',
        'GGoogle로 계속하기',
      ]);
      expect(screen.queryByRole('textbox')).not.toBeInTheDocument();
      expect(screen.queryByRole('link', { name: /회원가입/ })).not.toBeInTheDocument();
      for (const link of screen.getAllByRole('link', { name: '기업 로그인 ›' })) {
        expect(link).toHaveAttribute('href', '/biz/login');
      }
    });

    it('ROC-254: 동의 문구의 이용약관·개인정보 처리방침은 /terms·/privacy 링크다', () => {
      renderInRouter(<ConsumerLoginPage />);

      const consent = screen.getByText(/계속하면/);
      expect(consent).toHaveTextContent('계속하면 이용약관과 개인정보 처리방침에 동의하게 돼요.');
      expect(within(consent).getByRole('link', { name: '이용약관' })).toHaveAttribute(
        'href',
        '/terms',
      );
      expect(within(consent).getByRole('link', { name: '개인정보 처리방침' })).toHaveAttribute(
        'href',
        '/privacy',
      );
      // 한글은 단어 단위로 줄을 바꾼다.
      expect(consent).toHaveClass('break-keep');
    });

    it('소셜 버튼을 누르면 제공자를 넘긴다', () => {
      const handleSelect = vi.fn();
      renderInRouter(<ConsumerLoginPage onSelectProvider={handleSelect} />);

      fireEvent.click(screen.getByRole('button', { name: /네이버로 계속하기/ }));

      expect(handleSelect).toHaveBeenCalledWith('naver');
    });

    it('요청 중이면 소셜 버튼을 막고, 오류는 오류 Notice로 보인다(Figma에 없음)', () => {
      renderInRouter(<ConsumerLoginPage isPending errorMessage="탈퇴한 계정이에요." />);

      for (const button of screen.getAllByRole('button'))
        expect(button).toHaveAttribute('aria-disabled', 'true');
      expect(screen.getByRole('alert')).toHaveTextContent('탈퇴한 계정이에요.');
    });
  });

  // TC 시나리오 없음: ROC-273 — 화면에 들어올 때부터 있던 오류는 alert로 끼어들지 않고, 그 뒤에 생긴 오류만 즉시 알린다(WCAG 4.1.3)
  it('ROC-273: 이동하며 넘겨받은 오류(isErrorOnArrival)는 alert 없이 보이고, 선택 뒤 생긴 오류는 alert다', () => {
    const { unmount } = renderInRouter(
      <ConsumerLoginPage errorMessage="탈퇴한 계정이에요." isErrorOnArrival />,
    );
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    expect(screen.getByText('탈퇴한 계정이에요.')).toBeInTheDocument();
    unmount();

    renderInRouter(<ConsumerLoginPage errorMessage="지원하지 않는 제공자예요." />);
    expect(screen.getByRole('alert')).toHaveTextContent('지원하지 않는 제공자예요.');
  });

  describe('SCR-003 소셜 모의 인증', () => {
    it('consent 값이 있으면 넘겨줄 정보를 보이고, 제공받지 못한 값은 "제공 안 함"으로 보인다', () => {
      renderInRouter(
        <ConsumerLoginPage
          consent={{
            provider: 'kakao',
            profile: { nickname: '장보는곰', ageRange: null, gender: null },
          }}
        />,
      );

      expect(
        screen.getByRole('heading', { level: 1, name: '이 정보를 내일의 장에 공유할게요' }),
      ).toBeInTheDocument();
      expect(screen.getByText('카카오 로그인 · 모의 인증')).toBeInTheDocument();
      expect(screen.getByText('장보는곰')).toBeInTheDocument();
      expect(screen.getAllByText('제공 안 함')).toHaveLength(2);
      expect(screen.queryByRole('button', { name: /카카오로 계속하기/ })).not.toBeInTheDocument();
    });

    it('취소·동의·변경 버튼이 각 콜백을 부른다', () => {
      const handleCancel = vi.fn();
      const handleConsent = vi.fn();
      const handleChange = vi.fn();
      renderInRouter(
        <ConsumerLoginPage
          consent={{
            provider: 'google',
            profile: { nickname: '장보는곰', ageRange: '30대', gender: '여성' },
            onCancel: handleCancel,
            onConsent: handleConsent,
            onChangeField: handleChange,
          }}
        />,
      );

      fireEvent.click(screen.getByRole('button', { name: '취소' }));
      // 모바일 상단 ← 도 취소와 같이 SCR-002로 돌아간다.
      fireEvent.click(screen.getByRole('button', { name: '취소하고 계정 다시 고르기' }));
      fireEvent.click(screen.getByRole('button', { name: '동의하고 계속하기' }));
      fireEvent.click(screen.getByRole('button', { name: '연령대 변경' }));

      expect(handleCancel).toHaveBeenCalledTimes(2);
      expect(handleConsent).toHaveBeenCalledTimes(1);
      expect(handleChange).toHaveBeenCalledWith('ageRange');
      const gender = screen.getByText('성별').closest('div');
      expect(gender).not.toBeNull();
      expect(within(gender as HTMLElement).getByText('여성')).toBeInTheDocument();
    });

    it('요청 중이면 동의 버튼을 막는다', () => {
      renderInRouter(
        <ConsumerLoginPage
          consent={{
            provider: 'kakao',
            profile: { nickname: '장보는곰', ageRange: null, gender: null },
            isSubmitting: true,
          }}
        />,
      );

      expect(screen.getByRole('button', { name: '동의하고 계속하기' })).toHaveAttribute(
        'aria-disabled',
        'true',
      );
    });
  });
});

describe('SCR-002 왼쪽 패널 설명 줄바꿈', () => {
  it('"시작해요." 다음에서 줄을 바꾸고, 긴 줄은 단어 단위로 다시 줄바꿈한다(사용자 요청)', () => {
    renderInRouter(<ConsumerLoginPage />);

    const sub = screen.getByText(/^소셜 계정으로 바로 시작해요\./);
    expect(sub.textContent).toBe(
      '소셜 계정으로 바로 시작해요.\n처음이면 자동으로 가입되고, 이미 가입했다면 로그인돼요.',
    );
    expect(sub).toHaveClass('whitespace-pre-line', 'break-keep');
  });
});
