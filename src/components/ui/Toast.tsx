import { type ReactNode, useEffect, useEffectEvent } from 'react';

/**
 * 기본 표시 시간(ms). Figma·문서에 정해진 값이 없어 임시로 둔 값이다. 정책이 정해지면 바꾼다.
 * null을 넘기면 자동으로 닫지 않는다.
 */
export const TOAST_DEFAULT_DURATION_MS = 4000;

export interface ToastProps {
  /** true일 때 보인다. */
  open: boolean;
  message: ReactNode;
  /** Figma showIcon. 앞쪽 체크 표시(✓)를 보일지 */
  showIcon?: boolean;
  /** 표시 시간이 끝나면 부른다. open을 false로 바꾸는 것은 부모가 한다. */
  onClose: () => void;
  /** 표시 시간(ms). null이면 자동으로 닫지 않는다. */
  durationMs?: number | null;
}

/**
 * Figma Toast(198:108). 화면 하단 가운데에 잠시 뜨는 알림(Figma 설명).
 * 알림 영역(role="status")은 항상 그려 두고 내용만 바꿔서, 화면 읽기 프로그램이 새 문구를 읽게 한다.
 * 화면에 하나만 두고 쓴다(여러 개 쌓기는 아직 정하지 않았다).
 */
export function Toast({
  open,
  message,
  showIcon = true,
  onClose,
  durationMs = TOAST_DEFAULT_DURATION_MS,
}: ToastProps) {
  const handleTimeout = useEffectEvent(() => onClose());

  useEffect(() => {
    if (!open || durationMs === null) return;
    const timerId = window.setTimeout(handleTimeout, durationMs);
    return () => window.clearTimeout(timerId);
  }, [open, durationMs]);

  return (
    // 아래쪽 간격(48px)은 Figma 화면마다 달라(SCR-001 데스크톱·모바일) 임시로 정한 값이다.
    <div
      role="status"
      aria-live="polite"
      aria-atomic="true"
      className="pointer-events-none fixed inset-x-4 bottom-12 z-50 flex justify-center"
    >
      {open && (
        <div className="pointer-events-auto flex max-w-full items-center gap-2.5 rounded-xl bg-ink px-5 py-3.5 text-body-strong shadow-modal">
          {showIcon && (
            <span aria-hidden="true" className="shrink-0 text-ok">
              ✓
            </span>
          )}
          <span className="min-w-0 text-on-ink">{message}</span>
        </div>
      )}
    </div>
  );
}
