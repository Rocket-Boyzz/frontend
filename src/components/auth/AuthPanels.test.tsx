import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { AuthPanelConsumer } from './AuthPanelConsumer';
import { AuthPanelPro } from './AuthPanelPro';

function scrollAreaOf(aside: HTMLElement) {
  const scrollArea = aside.querySelector(':scope > .overflow-y-auto');
  expect(scrollArea).not.toBeNull();
  return scrollArea as HTMLElement;
}

describe('인증 왼쪽 패널 높이 대응', () => {
  it.each([
    ['company', 'ch-below-736:hidden', '기업은 자사 상품과 그 반응만 볼 수 있어요'],
    ['operator', 'ch-below-760:hidden', '운영자 계정은 따로 발급해요'],
  ] as const)(
    'Pro(%s): 낮은 화면에서 예시 카드만 숨기고, 단계·각주는 숨기지 않으며 마지막에는 패널 안에서 스크롤한다',
    (role, hiddenClass, footnote) => {
      const { container } = render(<AuthPanelPro role={role} title={'제목\n둘째 줄'} sub="설명" />);

      const aside = container.querySelector('aside') as HTMLElement;
      expect(aside).toHaveClass('overflow-hidden');
      const scrollArea = scrollAreaOf(aside);
      expect(scrollArea).toHaveClass('min-h-0', 'flex-1', 'justify-between');
      expect(scrollArea).toHaveClass('ch-below-426:pt-8', 'ch-below-426:pb-8');

      // 예시 카드(장식)는 aria-hidden이고 높이 구간에 따라 숨는다.
      const mock = scrollArea.querySelector(`[aria-hidden="true"].${CSS.escape(hiddenClass)}`);
      expect(mock).not.toBeNull();

      // 단계·각주는 높이와 관계없이 그대로 읽힌다.
      const steps = screen.getByRole('list');
      expect(steps.className).not.toMatch(/hidden/);
      expect(screen.getAllByRole('listitem')).toHaveLength(3);
      expect(screen.getByText(new RegExp(footnote)).className).not.toMatch(/hidden/);

      // 격자·강조선은 스크롤 영역 밖(패널 배경)에 있어 스크롤해도 움직이지 않는다.
      expect(scrollArea.querySelector('.grid-lines-vertical')).toBeNull();
      expect(
        aside.querySelector(':scope > [aria-hidden="true"] .grid-lines-vertical'),
      ).not.toBeNull();
    },
  );

  it('Consumer: 그림(stage)은 높이 구간으로 숨기지 않고 남는 높이에 줄어드는 칸에 둔다. 흐린 원 배경은 스크롤 영역 밖에 둔다 (ROC-277)', () => {
    const { container } = render(<AuthPanelConsumer title={'30초면\n시작해요'} sub="설명" />);

    const aside = container.querySelector('aside') as HTMLElement;
    const scrollArea = scrollAreaOf(aside);
    // 글 정보만 들어갈 높이(351) 아래에서만 여백을 줄인다. 704 아래에서 그림을 숨기던 구간은 없다.
    expect(scrollArea).toHaveClass('ch-below-352:pt-8', 'ch-below-352:pb-8', 'gap-4');
    expect(scrollArea.querySelector(`.${CSS.escape('ch-below-704:hidden')}`)).toBeNull();
    const slot = scrollArea.querySelector('[data-stage-slot]');
    expect(slot).toHaveClass('min-h-0', 'shrink', 'basis-100');
    expect(slot?.querySelector('[aria-hidden="true"]')).not.toBeNull();
    expect(aside.querySelector(':scope > img')).not.toBeNull();
    expect(scrollArea.querySelector(':scope > img')).toBeNull();
    expect(screen.getByText(/결제와 배송은 실제로 일어나지 않아요/).className).not.toMatch(
      /hidden/,
    );
  });
});
