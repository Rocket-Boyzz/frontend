import type { ReactNode } from 'react';
import { buttonClassName, type ButtonVariant } from '../../components/ui';
import { cx } from '../../components/ui/classNames';
import type { HeatLevel } from './onboardingContent';

/*
 * 기업 온보딩 화면 안의 예시 부품. 실제 화면의 부품(버튼·입력칸·카드)을 닮게 그린 장식이라 누를 수도 입력할 수도 없다.
 * 쓰는 쪽에서 aria-hidden과 pointer-events-none으로 감싼다.
 */

/**
 * 데스크톱 크기로 그린 예시 카드를 모바일 Figma 너비에 맞게 줄인다(Figma 모바일 프레임은 같은 카드를 비례 축소한 것이다).
 * CSS zoom은 줄인 크기만큼 자리도 줄여, 글자·여백·테두리가 함께 같은 비율로 작아진다. 데스크톱(xl)에서는 1배다.
 */
export function MockScale({ scale, children }: { scale: number; children: ReactNode }) {
  return (
    <div style={{ zoom: scale }} className="xl:[zoom:1]!">
      {children}
    </div>
  );
}

const HEAT_LEVEL_CLASS: Record<HeatLevel, string> = {
  1: 'bg-tint text-fg',
  2: 'bg-chart-heat-2 text-fg',
  3: 'bg-tint2 text-fg',
  4: 'bg-primary text-on-primary',
};

export interface HeatCellProps {
  level: HeatLevel;
  rate: string;
  /** 표본 수. 없으면 비율만 보인다. */
  n?: string;
  className?: string;
}

/** Figma Chart/Heat Cell(63:170). 단계별 색은 연함(tint) → 진함(primary). */
export function HeatCell({ level, rate, n, className }: HeatCellProps) {
  return (
    <div
      className={cx(
        'flex min-w-0 flex-1 flex-col items-center justify-center gap-0.5 rounded-bar text-body-sm-strong',
        HEAT_LEVEL_CLASS[level],
        className,
      )}
    >
      <span>{rate}</span>
      {n && <span className={cx('text-caption font-normal', level !== 4 && 'text-cap')}>{n}</span>}
    </div>
  );
}

/** 누를 수 없는 버튼 모양(Figma Button S). */
export function MockButton({
  variant,
  children,
}: {
  variant: Exclude<ButtonVariant, 'point'>;
  children: ReactNode;
}) {
  return <span className={buttonClassName({ variant, size: 'sm' })}>{children}</span>;
}

/** 입력칸 모양(Figma Field 30:2·30:38). 입력할 수 없는 그림이다. */
export function MockField({
  label,
  value,
  isTextarea = false,
}: {
  label: string;
  value: string;
  isTextarea?: boolean;
}) {
  return (
    <div className="flex w-full flex-col gap-1.5">
      <p className="flex items-center gap-1 text-body-sm-strong text-fg">
        {label}
        <span className="text-err">*</span>
      </p>
      <div
        className={cx(
          'flex rounded-sm border border-line-control bg-surface px-3 text-body text-fg',
          isTextarea ? 'h-24 items-start py-2.5' : 'h-11 items-center',
        )}
      >
        {value}
      </div>
    </div>
  );
}
