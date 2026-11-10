/*
 * 화면 표시용 로고. Figma 원본(src/assets/brand/source, 가로형 1431×391·심볼 662×820, 합계 약 937KB)은
 * 화면에서 최대 132px로만 그려서, 가장 큰 표시 크기의 3배(가로형 396×108·심볼 320×396)로 줄인 파일을 쓴다.
 * 원본에서 다시 만들 때는 같은 비율을 유지한다. 원본 폴더는 import하지 않으므로 빌드에 들어가지 않는다.
 */
import logoHorizontal from '../../assets/brand/logo-horizontal.png';
import logoSymbol from '../../assets/brand/logo-symbol.png';
import { cx } from './classNames';

/** 서비스 이름. 로고 이미지의 대체 텍스트로 쓴다. */
export const SERVICE_NAME = '내일의 장';

export type LogoVariant = 'horizontal' | 'symbol';

export interface LogoProps {
  /** horizontal=Figma Logo/Horizontal(154:107, logo_h.png), symbol=Logo/Symbol(154:108, logo.png) */
  variant: LogoVariant;
  /** 크기 클래스. 원본 비율을 유지한 채 이 상자 안에 맞춘다(object-contain). 예: h-9 w-33, size-8 */
  className?: string;
  /**
   * 읽어 줄 이름. 기본은 서비스 이름이다.
   * 옆에 서비스 이름 글자가 함께 있으면 ''를 넘겨 장식으로 숨긴다.
   */
  alt?: string;
}

const LOGO_SOURCES: Record<LogoVariant, string> = {
  horizontal: logoHorizontal,
  symbol: logoSymbol,
};

/**
 * Figma 로고 이미지. 크기는 화면마다 달라(헤더 132×36, 바닥글 102×28, 받침 안 32~132 정사각) className으로 정한다.
 */
export function Logo({ variant, className, alt = SERVICE_NAME }: LogoProps) {
  return (
    <img
      src={LOGO_SOURCES[variant]}
      alt={alt}
      className={cx('block max-w-none shrink-0 object-contain', className)}
    />
  );
}
