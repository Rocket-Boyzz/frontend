import type { CSSProperties } from 'react';
import { cx } from './classNames';
import { ICON_SOURCES, type IconName, TAB_ICON_SOURCES, type TabIconName } from './iconSources';

export interface IconProps {
  name: IconName | TabIconName;
  /**
   * 의미가 있는 아이콘이면 읽어 줄 이름을 준다(role="img").
   * 없으면 장식으로 보고 화면 읽기 프로그램에서 숨긴다. 버튼 안 아이콘은 보통 버튼에 aria-label을 주고 이 값은 비운다.
   */
  label?: string;
  /** 바깥 여백 같은 배치용 클래스. 선 색은 글자색(currentColor)을 따르므로 text-* 클래스로 바꾼다. */
  className?: string;
}

/**
 * 24×24 선 아이콘(하단 탭 아이콘 chart·bulb는 22×22). Figma 설명대로 인스턴스마다 선 색을 바꿀 수 있게,
 * 원본 SVG 파일을 그대로 마스크로 쓰고 글자색(currentColor)으로 칠한다.
 * 고대비 모드(forced-colors)에서는 시스템 글자색으로 칠한다.
 */
export function Icon({ name, label, className }: IconProps) {
  const isTabIcon = name in TAB_ICON_SOURCES;
  const source = isTabIcon ? TAB_ICON_SOURCES[name as TabIconName] : ICON_SOURCES[name as IconName];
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
        isTabIcon ? 'size-5.5' : 'size-6',
        className,
      )}
    />
  );
}
