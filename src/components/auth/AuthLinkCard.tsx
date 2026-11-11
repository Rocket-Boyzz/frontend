import { Link } from 'react-router';
import { cx, FOCUS_RING } from '../ui/classNames';
import { Icon } from '../ui/Icon';

export interface AuthLinkCardProps {
  title: string;
  description: string;
  linkLabel: string;
  to: string;
  /** 배치용 클래스(보이는 너비 구간 등). */
  className?: string;
}

/**
 * 인증 화면 폼 아래 "다른 계정 화면으로 가기" 안내 상자(Figma biz 181:1745, link-card 188:3365·188:3487).
 * bg/sunken 바탕, 모서리 12, 왼쪽 제목·설명과 오른쪽 primary 글자 링크.
 * sunk 바탕 위라 링크 글자는 primary(4.18:1)가 아니라 primary-ink(5.81:1)다. hover는 hover 규칙 4번(글자 링크를 한 단계 진하게, primary-ink → fg2).
 */
export function AuthLinkCard({ title, description, linkLabel, to, className }: AuthLinkCardProps) {
  return (
    <div
      className={cx(
        'flex w-full items-center justify-between gap-3 rounded-xl bg-sunk px-4 py-3.5',
        className,
      )}
    >
      <div className="flex min-w-0 flex-col gap-0.5">
        <p className="text-body-strong text-fg">{title}</p>
        <p className="text-caption text-sub">{description}</p>
      </div>
      <Link
        to={to}
        className={cx(
          'inline-flex shrink-0 items-center rounded-xs text-body-sm-strong whitespace-nowrap text-primary-ink hover:text-fg2',
          FOCUS_RING,
        )}
      >
        {linkLabel}
        <Icon name="next" size={16} />
      </Link>
    </div>
  );
}
