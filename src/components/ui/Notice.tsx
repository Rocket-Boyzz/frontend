import type { ReactNode } from 'react';
import { cx } from './classNames';
import checkIcon from './icons/notice-check.svg';
import dashIcon from './icons/notice-dash.svg';
import errorIcon from './icons/notice-x.svg';

/** Figma Notice(29:82) Type. */
export type NoticeTone = 'note' | 'warn' | 'error' | 'success';

export interface NoticeProps {
  tone?: NoticeTone;
  /** 안내·오류 문구. 오류는 서버 오류 응답의 message를 그대로 넘긴다(코드별 문구를 이 컴포넌트에 두지 않는다). */
  children: ReactNode;
  /** 서버 오류 응답의 requestId. 있으면 "요청 ID"로 보여 준다. */
  requestId?: string;
  /** AI 실행 오류의 traceId. 있으면 "실행 ID"로 보여 준다. */
  traceId?: string;
  /** 문구 아래 행동 버튼(재시도·직접 작성 등). Button size="sm"을 권장한다. */
  actions?: ReactNode;
  /** 바깥 여백·너비 같은 배치용 클래스. */
  className?: string;
  /** 입력칸의 aria-describedby로 이 문구를 연결할 때 쓰는 id. */
  id?: string;
  /**
   * false면 오류도 alert로 알리지 않는다. 화면에 들어올 때부터 있던 오류(이동하면서 넘겨받은 로그인 실패 문구 등)는
   * 화면 읽기 프로그램이 화면 소개 중에 끼어들어 읽지 않게 false로 둔다. 사용자 행동·응답 뒤에 나타나는 오류는 기본(true)으로 알린다(WCAG 4.1.3).
   */
  announce?: boolean;
}

interface ToneStyle {
  box: string;
  text: string;
  icon: string | null;
  /** 오류는 즉시 알리고(alert), 성공은 정중하게 알린다(status). 안내·주의는 정적인 내용이라 알리지 않는다. */
  role: 'alert' | 'status' | undefined;
}

const TONE_STYLE: Record<NoticeTone, ToneStyle> = {
  note: { box: 'bg-sunk', text: 'text-body-sm text-sub', icon: null, role: undefined },
  warn: {
    box: 'bg-warn-tint',
    text: 'text-body-sm-strong text-warn-ink',
    icon: dashIcon,
    role: undefined,
  },
  error: {
    box: 'border border-err bg-surface',
    text: 'text-body-sm-strong text-err',
    icon: errorIcon,
    role: 'alert',
  },
  success: {
    box: 'bg-ok-tint',
    text: 'text-body-sm-strong text-ok',
    icon: checkIcon,
    role: 'status',
  },
};

/** 안내·주의·오류·성공 문구 상자. 오류 표시에는 tone="error"를 쓴다. */
export function Notice({
  tone = 'note',
  children,
  requestId,
  traceId,
  actions,
  className,
  id,
  announce = true,
}: NoticeProps) {
  const style = TONE_STYLE[tone];
  const hasMeta = Boolean(requestId || traceId);

  return (
    <div
      id={id}
      role={announce ? style.role : undefined}
      className={cx('flex w-full items-start gap-2 rounded-md px-3.5 py-2.5', style.box, className)}
    >
      {style.icon && <img src={style.icon} alt="" width={16} height={16} className="shrink-0" />}
      <div className="min-w-0 flex-1">
        <div className={style.text}>{children}</div>
        {hasMeta && (
          // 요청 ID·실행 ID는 Figma에 없어 Caption(12px, text/caption)으로 보완했다.
          <dl className="mt-1 text-caption text-cap">
            {requestId && (
              <div className="flex flex-wrap gap-1">
                <dt>요청 ID</dt>
                <dd className="break-all">{requestId}</dd>
              </div>
            )}
            {traceId && (
              <div className="flex flex-wrap gap-1">
                <dt>실행 ID</dt>
                <dd className="break-all">{traceId}</dd>
              </div>
            )}
          </dl>
        )}
        {actions && <div className="mt-2 flex flex-wrap gap-2">{actions}</div>}
      </div>
    </div>
  );
}
