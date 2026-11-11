import { fireEvent, screen, within } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { expectOneDesktopOneMobileBack } from '../../test/backLinkPlacement';
import { renderInRouter } from '../../test/renderInRouter';
import { JoinPage } from './JoinPage';

const SUBMIT = '가입 완료';
const NICKNAME = '닉네임';

function radioLabels(container: HTMLElement) {
  return within(container)
    .getAllByRole('radio')
    .map((radio) => radio.closest('label')?.textContent);
}

function nicknameInput() {
  return screen.getByRole('textbox', { name: NICKNAME });
}

function typeNickname(value: string) {
  fireEvent.change(nicknameInput(), { target: { value } });
}

describe('JoinPage (ROC-28 SCR-004 추가 정보 입력 v2)', () => {
  it('ROC-28·29 — 연령대 5구간과 성별 2개를 고른다(NFR-007·ADR-018)', () => {
    renderInRouter(<JoinPage nickname="장보는곰" />);

    expect(
      screen.getByRole('heading', { level: 1, name: '장보는곰 님, 연령대와 성별을 알려 주세요' }),
    ).toBeInTheDocument();
    expect(radioLabels(screen.getByRole('group', { name: '연령대' }))).toEqual([
      '10대',
      '20대',
      '30대',
      '40대',
      '50대+',
    ]);
    expect(radioLabels(screen.getByRole('group', { name: '성별' }))).toEqual(['여성', '남성']);
  });

  it('ROC-28 — 둘 다 고르기 전에는 가입 완료가 비활성이고 항목별 안내와 수집 목적을 보인다(FR-001, 181:1871)', () => {
    renderInRouter(<JoinPage />);

    expect(screen.getByRole('button', { name: SUBMIT })).toHaveAttribute('aria-disabled', 'true');
    expect(screen.getByRole('group', { name: '연령대' })).toHaveAccessibleDescription(
      '연령대를 골라 주세요.',
    );
    expect(screen.getByRole('group', { name: '성별' })).toHaveAccessibleDescription(
      '성별을 골라 주세요.',
    );
    expect(
      screen.getByText(/기업이 상품 반응을 연령대·성별로 나눠 보는 데만 쓰여요/),
    ).toBeInTheDocument();
  });

  it('ROC-28 — 하나만 고르면 고른 항목의 안내는 사라지고 버튼은 그대로 비활성이다', () => {
    renderInRouter(<JoinPage initialNickname="장보는곰" />);

    fireEvent.click(screen.getByRole('radio', { name: '20대' }));

    expect(screen.queryByText('연령대를 골라 주세요.')).not.toBeInTheDocument();
    expect(screen.getByText('성별을 골라 주세요.')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: SUBMIT })).toHaveAttribute('aria-disabled', 'true');
  });

  // TC 시나리오 없음: ROC-273 — 입력 전 가입 완료는 aria-disabled로 포커스를 남기고, 비어 있는 항목을 버튼 설명으로 알린다(WCAG 2.4.3)
  it('ROC-273: 비활성 가입 완료는 포커스를 받고, 비어 있는 항목을 버튼 설명으로 알리며 누르면 제출하지 않는다', () => {
    const handleSubmit = vi.fn();
    renderInRouter(<JoinPage onSubmit={handleSubmit} initialNickname="장보는곰" />);

    const button = screen.getByRole('button', { name: SUBMIT });
    button.focus();
    expect(button).toHaveFocus();
    expect(button).toHaveAccessibleDescription(
      '가입을 끝내려면 모두 입력해야 해요. 아직 입력하지 않은 항목: 연령대, 성별',
    );
    fireEvent.click(button);
    expect(handleSubmit).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole('radio', { name: '20대' }));
    expect(button).toHaveAccessibleDescription(
      '가입을 끝내려면 모두 입력해야 해요. 아직 입력하지 않은 항목: 성별',
    );
    fireEvent.click(screen.getByRole('radio', { name: '여성' }));
    expect(button).not.toHaveAttribute('aria-disabled', 'true');
    expect(button).not.toHaveAccessibleDescription();
  });

  it('ROC-28·29 — 모두 채우면 가입 완료로 보낼 값(닉네임·연령대·여/남)을 넘긴다', () => {
    const handleSubmit = vi.fn();
    renderInRouter(<JoinPage onSubmit={handleSubmit} />);

    typeNickname('장보는곰');
    fireEvent.click(screen.getByRole('radio', { name: '50대+' }));
    fireEvent.click(screen.getByRole('radio', { name: '여성' }));
    fireEvent.click(screen.getByRole('button', { name: SUBMIT }));

    expect(handleSubmit).toHaveBeenCalledWith({
      nickname: '장보는곰',
      ageGroup: '50대+',
      gender: '여',
    });
  });

  it('ROC-28·29 — 처음 값(미리보기 등)은 미리 채워 두고, 바꿀 수 있다', () => {
    const handleSubmit = vi.fn();
    renderInRouter(
      <JoinPage
        initialNickname="장보는곰"
        initialAgeGroup="30대"
        initialGender="남"
        onSubmit={handleSubmit}
      />,
    );

    expect(nicknameInput()).toHaveValue('장보는곰');
    expect(screen.getByRole('radio', { name: '30대' })).toBeChecked();
    expect(screen.getByRole('radio', { name: '남성' })).toBeChecked();
    fireEvent.click(screen.getByRole('radio', { name: '40대' }));
    fireEvent.click(screen.getByRole('button', { name: SUBMIT }));

    expect(handleSubmit).toHaveBeenCalledWith({
      nickname: '장보는곰',
      ageGroup: '40대',
      gender: '남',
    });
  });

  it('ROC-28·29 — 처리 중이면 버튼·닉네임 칸·타일을 막고 aria-busy를 둔다', () => {
    renderInRouter(
      <JoinPage
        initialNickname="장보는곰"
        initialAgeGroup="20대"
        initialGender="여"
        isSubmitting
      />,
    );

    const button = screen.getByRole('button', { name: SUBMIT });
    expect(button).toHaveAttribute('aria-disabled', 'true');
    expect(button).toHaveAttribute('aria-busy', 'true');
    expect(nicknameInput()).toBeDisabled();
    for (const radio of screen.getAllByRole('radio')) expect(radio).toBeDisabled();
  });

  it('ROC-28 — 저장 실패는 오류 Notice로 서버 message와 요청 ID를 보인다(Figma에 없음)', () => {
    renderInRouter(
      <JoinPage error={{ message: '연령대와 성별을 모두 골라 주세요.', requestId: 'req_1' }} />,
    );

    const alert = screen.getByRole('alert');
    expect(alert).toHaveTextContent('연령대와 성별을 모두 골라 주세요.');
    expect(alert).toHaveTextContent('req_1');
  });

  it('ROC-28 — 서버 message가 없으면 기본 문구를 보인다', () => {
    renderInRouter(<JoinPage error={{}} />);

    expect(screen.getByRole('alert')).toHaveTextContent('저장하지 못했어요');
  });

  it('ROC-28 — 하단 고정 버튼 영역은 폼 간격 18에 맞춰 위 여백을 줄인다(182:1794: 본문 아래 16 + 버튼 영역 위 12)', () => {
    renderInRouter(<JoinPage />);

    expect(screen.getByRole('button', { name: SUBMIT }).parentElement).toHaveClass('max-lg:pt-2.5');
  });

  describe('닉네임 입력 (ROC-29, Figma에 없음)', () => {
    it('ROC-29 — 닉네임 입력칸이 연령대 선택 위에 있다', () => {
      renderInRouter(<JoinPage />);

      const ageGroup = screen.getByRole('group', { name: '연령대' });
      expect(
        nicknameInput().compareDocumentPosition(ageGroup) & Node.DOCUMENT_POSITION_FOLLOWING,
      ).toBeTruthy();
    });

    it.each([
      ['비어 있으면', ''],
      ['공백뿐이면', '   '],
    ])(
      'ROC-29 — 닉네임이 %s 연령대·성별을 골라도 가입 완료가 비활성이고 칸 아래에 안내한다(FR-001)',
      (_, value) => {
        const handleSubmit = vi.fn();
        renderInRouter(
          <JoinPage initialAgeGroup="20대" initialGender="여" onSubmit={handleSubmit} />,
        );

        typeNickname(value);

        const button = screen.getByRole('button', { name: SUBMIT });
        expect(button).toHaveAttribute('aria-disabled', 'true');
        expect(nicknameInput()).toHaveAccessibleDescription('닉네임을 입력해 주세요.');
        // Enter 등으로 폼 제출이 일어나도 보내지 않는다.
        const form = button.closest('form');
        if (form) fireEvent.submit(form);
        expect(handleSubmit).not.toHaveBeenCalled();
      },
    );

    it('ROC-29 — 앞뒤 공백을 뺀 닉네임을 넘기고, 입력하면 안내가 사라진다', () => {
      const handleSubmit = vi.fn();
      renderInRouter(
        <JoinPage initialAgeGroup="20대" initialGender="여" onSubmit={handleSubmit} />,
      );

      typeNickname('  장보는 곰  ');

      expect(screen.queryByText('닉네임을 입력해 주세요.')).not.toBeInTheDocument();
      fireEvent.click(screen.getByRole('button', { name: SUBMIT }));
      expect(handleSubmit).toHaveBeenCalledWith({
        nickname: '장보는 곰',
        ageGroup: '20대',
        gender: '여',
      });
    });

    it('ROC-29 — 길이 상한을 두지 않는다(백엔드에 규칙 없음)', () => {
      renderInRouter(<JoinPage />);

      expect(nicknameInput()).not.toHaveAttribute('maxlength');
    });

    it('ROC-29 — 서버 닉네임 오류는 칸 아래 오류로 보이고, 고치면 onNicknameChange를 부른다', () => {
      const handleChange = vi.fn();
      renderInRouter(
        <JoinPage
          initialNickname="장보는곰"
          nicknameError="이미 사용 중인 닉네임입니다."
          onNicknameChange={handleChange}
        />,
      );

      expect(nicknameInput()).toHaveAttribute('aria-invalid', 'true');
      expect(nicknameInput()).toHaveAccessibleDescription('이미 사용 중인 닉네임입니다.');
      typeNickname('장보는곰2');
      expect(handleChange).toHaveBeenCalledWith('장보는곰2');
    });
  });

  describe('처음으로(데스크톱 오른쪽 위 링크·모바일 ←)', () => {
    it('ROC-28 — 기본은 지금처럼 처음으로(/) 간다', () => {
      renderInRouter(<JoinPage />);

      // 데스크톱 오른쪽 위 링크와 모바일 ←(aria-label)이 같은 이름으로 두 개다. 앞 화살표는 Icon(장식)이라 이름에 들어가지 않는다.
      const links = screen.getAllByRole('link', { name: '처음으로' });
      expectOneDesktopOneMobileBack(links);
      for (const link of links) expect(link).toHaveAttribute('href', '/');
    });

    it('ROC-28 — back으로 데스크톱 링크와 모바일 ←의 이동 대상을 함께 바꾼다', () => {
      renderInRouter(<JoinPage back={{ label: '계정 다시 고르기', to: '/login' }} />);

      const links = screen.getAllByRole('link', { name: '계정 다시 고르기' });
      expectOneDesktopOneMobileBack(links);
      for (const link of links) expect(link).toHaveAttribute('href', '/login');
      expect(screen.queryByRole('link', { name: /처음으로/ })).not.toBeInTheDocument();
    });

    it('ROC-28 — back에 동작(onClick)을 넘기면 두 곳 모두 버튼이 되어 그 동작을 부른다', () => {
      const handleBack = vi.fn();
      renderInRouter(<JoinPage back={{ label: '로그아웃하고 처음으로', onClick: handleBack }} />);

      const buttons = screen.getAllByRole('button', { name: '로그아웃하고 처음으로' });
      expectOneDesktopOneMobileBack(buttons);
      for (const button of buttons) fireEvent.click(button);

      expect(handleBack).toHaveBeenCalledTimes(2);
    });

    it('ROC-28 — 환영 화면의 데스크톱 링크도 같은 back을 쓴다', () => {
      renderInRouter(
        <JoinPage step="welcome" back={{ label: '계정 다시 고르기', to: '/login' }} />,
      );

      for (const link of screen.getAllByRole('link', { name: '계정 다시 고르기' })) {
        expect(link).toHaveAttribute('href', '/login');
      }
    });
  });

  describe('가입 완료 환영(181:1935)', () => {
    it('ROC-28 — 고른 연령대로 첫 안내를 쓰고, 장보기 시작하기는 홈으로 간다', () => {
      const handleStart = vi.fn();
      renderInRouter(
        <JoinPage
          step="welcome"
          nickname="장보는곰"
          initialAgeGroup="20대"
          onStartShopping={handleStart}
        />,
      );

      expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent(
        '가입이 끝났어요, 장보는곰 님',
      );
      expect(screen.getByText('홈에서 20대가 좋아할 신상품부터 보여 드려요.')).toBeInTheDocument();
      const start = screen.getByRole('link', { name: '장보기 시작하기' });
      expect(start).toHaveAttribute('href', '/home');
      fireEvent.click(start);
      expect(handleStart).toHaveBeenCalled();
      expect(screen.queryByRole('radio')).not.toBeInTheDocument();
      expect(screen.queryByRole('textbox')).not.toBeInTheDocument();
    });
  });
});
