import { render, screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { DELIVERY_STAGES } from './deliveryStatus';
import { DeliveryProgress } from './DeliveryProgress';

describe('DeliveryProgress(Figma 450:242, ROC-39)', () => {
  it.each(DELIVERY_STAGES.map((info, index) => [info, index] as const))(
    '$0.stage 단계는 하늘 배너에 제목·설명을 보이고 진행 막대를 그 칸까지 채운다',
    ({ stage, label, message }, index) => {
      render(<DeliveryProgress stage={stage} />);

      const banner = screen.getByTestId('delivery-sky');
      expect(within(banner).getByText(label)).toBeInTheDocument();
      expect(within(banner).getByText(message)).toBeInTheDocument();

      const steps = within(screen.getByRole('list', { name: '배송 진행' })).getAllByRole(
        'listitem',
      );
      expect(steps.map((step) => step.textContent)).toEqual(DELIVERY_STAGES.map((s) => s.label));
      steps.forEach((step, stepIndex) => {
        const bar = step.querySelector('[data-bar]');
        expect(bar).toHaveClass(stepIndex <= index ? 'bg-point' : 'bg-line');
      });
    },
  );

  it('지금 단계는 aria-current="step"이고 이름만 Bold다', () => {
    render(<DeliveryProgress stage="departed" />);

    const steps = within(screen.getByRole('list', { name: '배송 진행' })).getAllByRole('listitem');
    expect(steps.filter((step) => step.getAttribute('aria-current') === 'step')).toHaveLength(1);
    expect(steps[2]).toHaveAttribute('aria-current', 'step');
    steps.forEach((step, index) => {
      const name = step.querySelector('[data-step-name]');
      if (index === 2) expect(name).toHaveClass('font-bold');
      else expect(name).not.toHaveClass('font-bold');
      // 아직 오지 않은 단계는 text/caption 색이다.
      if (index > 2) expect(name).toHaveClass('text-cap');
      else expect(name).toHaveClass('text-fg');
    });
  });

  it('화면 읽기 프로그램이 매초 읽지 않게 live region을 쓰지 않는다', () => {
    const { container } = render(<DeliveryProgress stage="shipping" />);

    expect(container.querySelector('[aria-live], [role="status"], [role="alert"]')).toBeNull();
  });

  it('도착 단계 하늘은 낮 하늘이라 별 이미지를 두지 않고, 밤·새벽 단계는 단계별 별 이미지를 둔다', () => {
    const { rerender } = render(<DeliveryProgress stage="arrived" />);
    expect(screen.getByTestId('delivery-sky').querySelector('img')).toBeNull();

    rerender(<DeliveryProgress stage="ordered" />);
    const night = screen.getByTestId('delivery-sky').querySelector('img')?.getAttribute('src');
    rerender(<DeliveryProgress stage="departed" />);
    const dawn = screen.getByTestId('delivery-sky').querySelector('img')?.getAttribute('src');
    expect(night).toBeTruthy();
    expect(dawn).toBeTruthy();
    expect(night).not.toBe(dawn);
  });

  it('단계 이름은 단어 단위로 줄바꿈한다(좁은 폭에서 "새벽 배송 출발"이 단어 중간에서 끊기지 않게)', () => {
    render(<DeliveryProgress stage="ordered" />);

    const steps = within(screen.getByRole('list', { name: '배송 진행' })).getAllByRole('listitem');
    steps.forEach((step) =>
      expect(step.querySelector('[data-step-name]')).toHaveClass('break-keep'),
    );
  });
});
