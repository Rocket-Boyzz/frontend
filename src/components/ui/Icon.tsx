import type { CSSProperties } from 'react';
import { cx } from './classNames';
import {
  ICON_SOURCES,
  type IconName,
  SIZED_ICON_SOURCES,
  type SizedIconName,
  type SizedIconSize,
  TAB_ICON_SOURCES,
  type TabIconName,
} from './iconSources';

interface IconBaseProps {
  /**
   * 의미가 있는 아이콘이면 읽어 줄 이름을 준다(role="img").
   * 없으면 장식으로 보고 화면 읽기 프로그램에서 숨긴다. 버튼 안 아이콘은 보통 버튼에 aria-label을 주고 이 값은 비운다.
   */
  label?: string;
  /**
   * 바깥 여백 같은 배치용 클래스. 선 색은 글자색(currentColor)을 따르므로 text-* 클래스로 바꾼다.
   * 크기 클래스(size-*)를 넘기면 기본 크기(24px, 하단 탭 22px) 클래스를 빼고 그 크기로 그린다(Tailwind 클래스는 겹치면 뒤에 정의된 쪽이 이긴다).
   */
  className?: string;
}

/** 크기를 정하지 않으면 24px(하단 탭 아이콘은 22px) 원본을 쓴다. */
interface DefaultSizeIconProps extends IconBaseProps {
  name: IconName | TabIconName;
  size?: undefined;
}

/**
 * 크기를 정하면 그 크기로 따로 그린 원본(SIZED_ICON_SOURCES)을 쓴다. 이름마다 가능한 크기가 정해져 있다.
 * 예: `<Icon name="close" size={20} />`, `<Icon name="check" size={16} />`
 */
type SizedIconProps = {
  [Name in SizedIconName]: IconBaseProps & { name: Name; size: SizedIconSize<Name> };
}[SizedIconName];

export type IconProps = DefaultSizeIconProps | SizedIconProps;

/** 크기별 Tailwind 크기 클래스. 클래스 이름은 소스에 글자 그대로 있어야 Tailwind가 만든다. */
const SIZE_CLASS = {
  10: 'size-2.5',
  14: 'size-3.5',
  16: 'size-4',
  18: 'size-4.5',
  20: 'size-5',
} as const;

function resolveSource(name: string, size: number | undefined): string {
  if (size !== undefined) {
    return (SIZED_ICON_SOURCES as Record<string, Record<number, string>>)[name][size];
  }
  return name in TAB_ICON_SOURCES
    ? TAB_ICON_SOURCES[name as TabIconName]
    : ICON_SOURCES[name as IconName];
}

/**
 * 선 아이콘(기본 24×24, 하단 탭 아이콘 chart·bulb·trophyTab은 22×22, 그 밖의 크기는 size로 고른다).
 * Figma 설명대로 인스턴스마다 선 색을 바꿀 수 있게, 원본 SVG 파일을 그대로 마스크로 쓰고 글자색(currentColor)으로 칠한다.
 * 고대비 모드(forced-colors)에서는 시스템 글자색으로 칠한다.
 */
export function Icon({ name, size, label, className }: IconProps) {
  const isTabIcon = name in TAB_ICON_SOURCES;
  const source = resolveSource(name, size);
  const hasOwnSize = className !== undefined && /(^|\s)size-/.test(className);
  const defaultSizeClass =
    size !== undefined
      ? SIZE_CLASS[size as keyof typeof SIZE_CLASS]
      : isTabIcon
        ? 'size-5.5'
        : 'size-6';
  const maskImage = `url("${source}")`;
  const style: CSSProperties = {
    maskImage,
    WebkitMaskImage: maskImage,
    maskSize: '100% 100%',
    WebkitMaskSize: '100% 100%',
    maskRepeat: 'no-repeat',
    WebkitMaskRepeat: 'no-repeat',
  };

  return (
    <span
      role={label ? 'img' : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
      data-icon={name}
      style={style}
      className={cx(
        'inline-block shrink-0 bg-current forced-colors:bg-[CanvasText]',
        !hasOwnSize && defaultSizeClass,
        className,
      )}
    />
  );
}
