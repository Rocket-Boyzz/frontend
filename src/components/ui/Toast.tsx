import { type ReactNode, useEffect, useEffectEvent } from 'react';
import { cx, PANEL_EDGE_CLASS } from './classNames';
import { ExitPresence } from './ExitPresence';
import { useIsExiting } from './exitPresenceContext';
import { Icon } from './Icon';

/**
 * 기본 표시 시간(ms). Figma·문서에 정해진 값이 없어 임시로 둔 값이다. 정책이 정해지면 바꾼다.
 * null을 넘기면 자동으로 닫지 않는다.
 */
export const TOAST_DEFAULT_DURATION_MS = 4000;

/**
 * 기본 위치: 화면 하단 가운데, 아래에서 48px.
 * Figma 데스크톱 프레임(SCR-001 로그아웃 후 201:3795, SCR-024 로그아웃 후 201:661)이 모두 아래 48px이다.
 */
export const TOAST_DEFAULT_PLACEMENT = 'inset-x-4 bottom-12';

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
  /**
   * 위치 클래스(fixed 기준 inset·bottom). 기본 TOAST_DEFAULT_PLACEMENT.
   * 화면 아래 고정 버튼을 피하거나 분할 화면의 오른쪽 영역 가운데에 띄울 때 바꾼다.
   */
  placementClassName?: string;
}

/**
 * Figma Toast(198:108). 화면 하단 가운데에 잠시 뜨는 알림(Figma 설명).
 * 알림 영역(role="status")은 항상 그려 두고 내용만 바꿔서, 화면 읽기 프로그램이 새 문구를 읽게 한다.
 * 화면에 하나만 두고 쓴다(여러 개 쌓기는 아직 정하지 않았다).
 * 등장은 300ms, 닫힐 때 퇴장은 150ms 동안 문구를 남겨 두었다가 뺀다(ROC-277). 동작 줄이기 설정이면 바로 나타나고 사라진다.
 */
export function Toast({
  open,
  message,
  showIcon = true,
  onClose,
  durationMs = TOAST_DEFAULT_DURATION_MS,
  placementClassName = TOAST_DEFAULT_PLACEMENT,
}: ToastProps) {
  const handleTimeout = useEffectEvent(() => onClose());

  useEffect(() => {
    if (!open || durationMs === null) return;
    const timerId = window.setTimeout(handleTimeout, durationMs);
    return () => window.clearTimeout(timerId);
  }, [open, durationMs]);

  return (
    <div
      role="status"
      aria-live="polite"
      aria-atomic="true"
      className={cx('pointer-events-none fixed z-50 flex justify-center', placementClassName)}
    >
      <ExitPresence show={open}>
        {open && <ToastBubble message={message} showIcon={showIcon} />}
      </ExitPresence>
    </div>
  );
}

interface ToastBubbleProps {
  message: ReactNode;
  showIcon: boolean;
  /** false면 등장·퇴장 애니메이션을 두지 않는다. 화면에 정지한 장식(랜딩 이용 방법 02의 "담았어요")으로 쓸 때. */
  animated?: boolean;
}

/** Toast의 말풍선. 알림 영역(role="status")·위치·타이머 없이 모양만 필요할 때 이것만 쓴다(ToastBubble). */
export function ToastBubble({ message, showIcon, animated = true }: ToastBubbleProps) {
  const isExiting = useIsExiting();
  return (
    <div
      data-closing={isExiting ? '' : undefined}
      // 퇴장 중에는 눌리지 않게 한다(pointer-events-none).
      className={cx(
        'flex max-w-full items-center gap-2.5 rounded-xl bg-ink px-5 py-3.5 text-body-strong shadow-modal',
        PANEL_EDGE_CLASS,
        animated && 'motion-safe:animate-pop-in motion-safe:data-closing:animate-pop-out',
        isExiting ? 'pointer-events-none' : 'pointer-events-auto',
      )}
    >
      {showIcon && <Icon name="check" size={14} className="text-ok" />}
      <span className="min-w-0 text-on-ink">{message}</span>
    </div>
  );
}
