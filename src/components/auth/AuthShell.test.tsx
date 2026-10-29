import { screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { renderInRouter } from '../../test/renderInRouter';
import { AuthShell, AuthStickyCta } from './AuthShell';

function renderShell() {
  return renderInRouter(
    <AuthShell
      screenId="SCR-014"
      panel={<aside data-testid="panel" />}
      mobileHeader={<header data-testid="mobile-header" />}
    >
      <form data-testid="form">
        <AuthStickyCta>
          <button type="submit">로그인</button>
        </AuthStickyCta>
      </form>
    </AuthShell>,
  );
}

describe('AuthShell 화면 높이 레이아웃', () => {
  it('화면 높이를 꽉 채우고 문서 스크롤을 만들지 않는다', () => {
    const { container } = renderShell();

    const root = container.querySelector('[data-screen-id="SCR-014"]');
    expect(root).toHaveClass('h-dvh', 'overflow-hidden', 'flex', 'flex-col', 'lg:flex-row');
    expect(root).not.toHaveClass('min-h-dvh');
  });

  it('높이가 모자라면 스크롤 영역(main)만 안에서 세로로 스크롤하고 가로로는 넘치지 않는다', () => {
    renderShell();

    const main = screen.getByRole('main');
    expect(main).toHaveClass('min-h-0', 'flex-1', 'overflow-y-auto', 'overflow-x-hidden');
    // 1024px 미만: 상단 브랜드 영역도 스크롤 영역 안 맨 위에 있어 폼과 함께 스크롤된다.
    expect(main.firstElementChild).toBe(screen.getByTestId('mobile-header'));
    // 키보드로 이동한 입력칸이 하단 고정 버튼 영역(최대 138)에 가리지 않게 아래 스크롤 여백 140을 둔다.
    expect(main).toHaveClass('max-lg:scroll-pb-35');
    // 데스크톱: 폼은 가운데(my-auto)이고 넘치면 위부터 보인다. 너비는 최대 400이고 좁아지면 줄어든다.
    const formBox = screen.getByTestId('form').parentElement;
    expect(formBox).toHaveClass('w-full', 'lg:max-w-100', 'lg:my-auto');
    expect(formBox).not.toHaveClass('lg:w-100');
  });

  it('하단 고정 버튼은 폼 영역 스크롤 안에서 아래에 붙는다(1024px 미만)', () => {
    renderShell();

    expect(screen.getByRole('button', { name: '로그인' }).parentElement).toHaveClass(
      'max-lg:sticky',
      'max-lg:bottom-0',
      'max-lg:mt-auto',
    );
  });
});
