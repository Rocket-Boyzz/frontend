import type { ReactNode } from 'react';
import type { Role } from '../auth/types';
import { BusinessLayout } from './BusinessLayout';
import { ConsumerLayout } from './ConsumerLayout';
import { OperatorLayout } from './OperatorLayout';

interface RoleLayoutProps {
  role: Role;
  children?: ReactNode;
}

/**
 * 보는 사람의 역할에 맞는 레이아웃을 고른다.
 * 화면 주인이 아니라 보는 사람 기준이라, 운영자가 장보기를 보거나 다른 역할 화면에서 접근 불가 안내를 볼 때도 자기 헤더가 유지된다.
 */
export function RoleLayout({ role, children }: RoleLayoutProps) {
  switch (role) {
    case 'consumer':
      return <ConsumerLayout>{children}</ConsumerLayout>;
    case 'company':
      return <BusinessLayout>{children}</BusinessLayout>;
    case 'operator':
      return <OperatorLayout>{children}</OperatorLayout>;
  }
}
