import type { ButtonHTMLAttributes, MouseEvent } from 'react';
import { cx, FOCUS_RING, PRESS_CLASS } from '../ui/classNames';
import { SOCIAL_PROVIDER_META, type SocialProvider } from './socialProviders';

interface ProviderStyle {
  button: string;
  mark: string;
  markLetter: string;
  label: string;
}

/*
 * Figma Social Button(177:122) Provider별 색. 각 서비스 고유 색을 그대로 쓴다(Figma 설명).
 * hover는 공통 hover 규칙을 따른다: 흰 바탕(Google)은 bg-sunk, 색 바탕(카카오·네이버)은 state-dim.
 */
const PROVIDER_STYLE: Record<SocialProvider, ProviderStyle> = {
  kakao: {
    button: 'bg-kakao not-disabled:not-aria-disabled:hover:state-dim',
    mark: 'bg-kakao-ink',
    markLetter: 'text-kakao',
    label: 'text-kakao-ink',
  },
  naver: {
    button: 'bg-naver not-disabled:not-aria-disabled:hover:state-dim',
    mark: 'bg-surface',
    markLetter: 'text-naver',
    label: 'text-on-primary',
  },
  google: {
    button: 'border border-google-line bg-surface not-disabled:not-aria-disabled:hover:bg-sunk',
    mark: 'bg-google-blue',
    markLetter: 'text-on-primary',
    label: 'text-google-ink',
  },
};

export interface ProviderMarkProps {
  provider: SocialProvider;
  /** sm=22(소셜 버튼 안), md=28(SCR-003 제공자 표시) */
  size?: 'sm' | 'md';
}

/**
 * 제공자 임시 마크(원 안의 K·N·G). Figma Guide H에 따라 공식 로고를 받기 전까지 쓰는 임시 표시다.
 * 옆에 제공자 이름이 함께 나오므로 장식으로 숨긴다.
 */
export function ProviderMark({ provider, size = 'sm' }: ProviderMarkProps) {
  const style = PROVIDER_STYLE[provider];
  return (
    <span
      aria-hidden="true"
      className={cx(
        'flex shrink-0 items-center justify-center rounded-full text-badge',
        size === 'sm' ? 'size-5.5' : 'size-7',
        // SCR-003 제공자 표시(181:1782)는 카카오 노랑 바탕에 검은 글자라 버튼 안 마크와 색이 반대다.
        size === 'md' && provider === 'kakao'
          ? 'bg-kakao text-kakao-ink'
          : [style.mark, style.markLetter].join(' '),
      )}
    >
      {SOCIAL_PROVIDER_META[provider].markLetter}
    </span>
  );
}

export interface SocialButtonProps extends Omit<
  ButtonHTMLAttributes<HTMLButtonElement>,
  'children' | 'className'
> {
  provider: SocialProvider;
  /** 바깥 너비 같은 배치용 클래스. */
  className?: string;
}

/** Figma Social Button(177:122). 높이 52, 모서리 12, 가운데에 마크 + "○○로 계속하기". */
export function SocialButton({
  provider,
  className,
  type = 'button',
  onClick,
  ...rest
}: SocialButtonProps) {
  const style = PROVIDER_STYLE[provider];
  // 로그인을 시작하는 동안에는 disabled 대신 aria-disabled로 포커스를 남기고 중복 시작만 막는다(공통 Button과 같다).
  const isAriaDisabled = rest['aria-disabled'] === true || rest['aria-disabled'] === 'true';

  function handleClick(event: MouseEvent<HTMLButtonElement>) {
    if (isAriaDisabled) {
      event.preventDefault();
      return;
    }
    onClick?.(event);
  }

  return (
    <button
      type={type}
      {...rest}
      onClick={handleClick}
      className={cx(
        'flex h-13 w-full items-center justify-center gap-2.5 rounded-xl px-5',
        'disabled:cursor-not-allowed disabled:opacity-50',
        'aria-disabled:cursor-not-allowed aria-disabled:opacity-50',
        // 로그인 주요 행동 버튼이라 공통 Button처럼 누름 효과를 준다(ROC-277).
        PRESS_CLASS,
        FOCUS_RING,
        style.button,
        className,
      )}
    >
      <ProviderMark provider={provider} />
      <span className={cx('text-body-strong whitespace-nowrap', style.label)}>
        {SOCIAL_PROVIDER_META[provider].continueLabel}
      </span>
    </button>
  );
}
