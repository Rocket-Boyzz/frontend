import { cx } from '../ui/classNames';

export interface AuthTip {
  title: string;
  /** 모바일 제목. 데스크톱과 다를 때만 넣는다(예: SCR-004 환영 "담고 가상 결제"). */
  mobileTitle?: string;
  /** 1024px 이상 설명. */
  description: string;
  /** 1024px 미만 설명(짧은 문구). */
  mobileDescription: string;
}

export interface AuthTipListProps {
  tips: readonly AuthTip[];
  /** 항목 사이 간격 등 배치용 클래스. 화면마다 간격이 다르다. */
  className?: string;
}

function ResponsiveText({ desktop, mobile }: { desktop: string; mobile: string }) {
  if (desktop === mobile) return desktop;
  return (
    <>
      <span className="lg:hidden">{mobile}</span>
      <span className="hidden lg:inline">{desktop}</span>
    </>
  );
}

/**
 * 가입 완료 화면의 번호 붙은 안내 목록(기업 가입 완료 188:3629·189:3465, 소비자 가입 완료 환영 181:1935·182:1827).
 * 칸: surface 바탕, border/subtle, 모서리 12, 안쪽 모바일 14·1024px 이상 좌우 16. 번호: 28px 원(bg/tint, action/primary 글자).
 */
export function AuthTipList({ tips, className }: AuthTipListProps) {
  return (
    <ol className={cx('flex flex-col', className)}>
      {tips.map((tip, index) => (
        <li
          key={tip.title}
          className="flex items-center gap-3 rounded-xl border border-line3 bg-surface p-3.5 lg:px-4"
        >
          <span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-tint text-body-sm-strong text-primary-ink">
            {index + 1}
          </span>
          <div className="flex min-w-0 flex-1 flex-col gap-0.5">
            <p className="text-body-strong text-fg">
              <ResponsiveText desktop={tip.title} mobile={tip.mobileTitle ?? tip.title} />
            </p>
            <p className="text-caption text-sub">
              <ResponsiveText desktop={tip.description} mobile={tip.mobileDescription} />
            </p>
          </div>
        </li>
      ))}
    </ol>
  );
}
