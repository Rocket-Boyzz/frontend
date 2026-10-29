import type { ReactNode } from 'react';
import { cx } from '../ui/classNames';

interface AuthPanelBrandProps {
  /** 로고 받침(44×44). */
  plate: ReactNode;
  /** 서비스 이름 글자. */
  children: ReactNode;
  /** 서비스 이름 글자색. */
  nameClassName: string;
  /** 역할 표시 칩. */
  role: ReactNode;
}

/** 인증 패널 맨 위 줄(Figma top 206:112·204:140): 로고 받침 + 서비스 이름(Heading/H3) + 역할 칩, 간격 12. */
export function AuthPanelBrand({ plate, children, nameClassName, role }: AuthPanelBrandProps) {
  return (
    <div className="relative flex items-center gap-3">
      {plate}
      <p className={cx('text-h3', nameClassName)}>{children}</p>
      {role}
    </div>
  );
}
