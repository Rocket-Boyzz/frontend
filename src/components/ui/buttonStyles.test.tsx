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

  it('className은 뒤에 덧붙인다', () => {
    expect(buttonClassName({ className: 'mt-4' }).endsWith(' mt-4')).toBe(true);
  });
});
