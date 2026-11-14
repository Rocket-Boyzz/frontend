import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { Button } from './Button';
import { buttonClassName } from './buttonStyles';

describe('buttonClassName', () => {
  it('링크에 붙이면 같은 variant·size의 Button과 같은 클래스가 된다', () => {
    render(
      <>
        <Button variant="point" size="sm">
          버튼
        </Button>
        <a href="/home" className={buttonClassName({ variant: 'point', size: 'sm' })}>
          링크
        </a>
      </>,
    );

    expect(screen.getByRole('link', { name: '링크' }).className).toBe(
      screen.getByRole('button', { name: '버튼' }).className,
    );
  });

  // TC 시나리오 없음: ROC-277 — 버튼 누름 효과(96% 축소)는 비활성에는 걸리지 않고 동작 줄이기 설정이면 꺼진다. :active는 jsdom에서 재현할 수 없어 클래스로 확인하고 모양은 브라우저에서 본다.
  it('ROC-277: 누르는 동안 줄어드는 효과가 비활성(disabled·aria-disabled)을 빼고 동작 줄이기 설정에서만 꺼지게 걸린다', () => {
    const classNames = buttonClassName().split(' ');

    expect(classNames).toContain('motion-safe:not-disabled:not-aria-disabled:active:scale-[0.96]');
    // 크기와 hover 배경색만 150ms로 바뀐다.
    expect(classNames).toContain('transition-[scale,background-color]');
    expect(classNames).toContain('duration-150');
  });

  it('className은 뒤에 덧붙인다', () => {
    expect(buttonClassName({ className: 'mt-4' }).endsWith(' mt-4')).toBe(true);
  });
});

// TC 시나리오 없음: ROC-332 — 큰 시작 버튼(xl)은 높이 60·모서리 radius-cta·글자 text-cta이고 lg·sm 모서리는 그대로다.
describe('buttonClassName xl(ROC-332, 랜딩 큰 시작 버튼)', () => {
  it('ROC-332: xl은 L(48)의 1.25배인 높이 60·모서리 radius-cta·글자 text-cta이고, lg·sm은 모서리 6을 그대로 쓴다', () => {
    const xl = buttonClassName({ variant: 'point', size: 'xl' }).split(' ');
    expect(xl).toEqual(expect.arrayContaining(['h-15', 'px-6.25', 'rounded-cta', 'text-cta']));
    expect(xl).not.toContain('rounded-sm');

    for (const size of ['lg', 'sm'] as const) {
      expect(buttonClassName({ variant: 'point', size }).split(' ')).toContain('rounded-sm');
    }
  });
});
