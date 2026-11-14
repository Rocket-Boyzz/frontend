import { type CSSProperties, type ReactNode, useLayoutEffect, useState } from 'react';
import { buttonClassName, type ButtonVariant } from '../../components/ui';
import { cx } from '../../components/ui/classNames';
import type { HeatLevel } from './onboardingContent';

/*
 * 기업 온보딩 화면 안의 예시 부품. 실제 화면의 부품(버튼·입력칸·카드)을 닮게 그린 장식이라 누를 수도 입력할 수도 없다.
 * 쓰는 쪽에서 aria-hidden과 pointer-events-none으로 감싼다.
 */

/**
 * 부모가 내준 너비에 맞는 배율. 기본은 Figma 모바일 너비(figmaWidth)이고, 부모가 그보다 좁으면(320·360 같은 좁은 화면) 그 너비에 맞춰 더 줄인다.
 * 너비는 ResizeObserver로 읽는다. 없는 환경(jsdom)은 Figma 너비 배율이다.
 */
function useFitWidthScale(designWidth: number, figmaWidth: number) {
  const [element, setElement] = useState<HTMLElement | null>(null);
  const figmaScale = figmaWidth / designWidth;
  const [scale, setScale] = useState(figmaScale);

  useLayoutEffect(() => {
    if (!element || typeof ResizeObserver === 'undefined') return;
    const measure = () => {
      const available = element.clientWidth;
      if (available <= 0) return;
      setScale(Math.min(figmaWidth, available) / designWidth);
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    return () => observer.disconnect();
  }, [element, designWidth, figmaWidth]);

  return { setElement, scale };
}

/**
 * 데스크톱 크기(designWidth)로 그린 예시 카드를 모바일 너비에 맞게 줄인다. Figma 모바일 프레임은 같은 카드를 figmaWidth로 비례 축소한 것이고,
 * 부모가 figmaWidth보다 좁으면 부모 너비에 맞춰 더 줄여 가로로 넘치지 않는다.
 * CSS zoom은 줄인 크기만큼 자리도 줄여, 글자·여백·테두리가 함께 같은 비율로 작아진다. 데스크톱(xl)에서는 1배다.
 * 바깥 상자(w-full)가 부모 너비를 재고 카드를 가운데에 둔다(데스크톱에서 카드가 부모보다 조금 넓은 단계도 양쪽으로 고르게 넘친다, Figma 단계 2).
 */
export function MockScale({
  designWidth,
  figmaWidth,
  children,
}: {
  designWidth: number;
  figmaWidth: number;
  children: ReactNode;
}) {
  const { setElement, scale } = useFitWidthScale(designWidth, figmaWidth);
  return (
    <div ref={setElement} className="flex w-full min-w-0 justify-center">
      <div style={{ zoom: scale }} className="shrink-0 xl:[zoom:1]!">
        {children}
      </div>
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
  /** 모션 지연·길이 같은 요소별 style. */
  style?: CSSProperties;
}

/** Figma Chart/Heat Cell(63:170). 단계별 색은 연함(tint) → 진함(primary). */
export function HeatCell({ level, rate, n, className, style }: HeatCellProps) {
  return (
    <div
      style={style}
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
  /** 문자열 또는 타이핑 모션 같은 장식 글. */
  value: ReactNode;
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
