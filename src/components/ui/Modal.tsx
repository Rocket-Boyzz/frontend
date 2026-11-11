import {
  type KeyboardEvent,
  type MouseEvent,
  type ReactNode,
  type SyntheticEvent,
  useEffect,
  useId,
  useRef,
} from 'react';
import { Button } from './Button';
import { cx, FOCUS_RING } from './classNames';
import closeIcon from './icons/modal-x.svg';
import { MODAL_INITIAL_FOCUS_ATTRIBUTE, MODAL_INITIAL_FOCUS_PROPS } from './modalInitialFocus';

export interface ModalProps {
  /** true일 때만 그린다. 닫으면 내용 상태가 초기화된다. */
  open: boolean;
  /** 닫기 버튼·Esc·딤 클릭 모두 이 함수를 부른다. open을 false로 바꾸는 것은 부모가 한다. */
  onClose: () => void;
  title: ReactNode;
  /** 제목 아래 설명(Figma body). 모달 설명(aria-describedby)으로 연결된다. */
  description?: ReactNode;
  /** 설명 아래에 들어가는 추가 내용. */
  children?: ReactNode;
  /** 오른쪽 아래 행동 버튼 영역(Figma actions). */
  actions?: ReactNode;
  /** 닫기 버튼의 접근 가능한 이름. */
  closeLabel?: string;
}

/**
 * Figma Modal/Confirm(30:122) 틀. 동작(포커스·Esc·딤 클릭·배경 스크롤)은 ModalFrame이 맡는다.
 */
export function Modal(props: ModalProps) {
  if (!props.open) return null;
  return <ModalDialog {...props} />;
}

export interface ModalFrameProps {
  /** 닫기 요청(Esc·딤 클릭·브라우저가 닫은 경우). 열림 상태를 바꾸는 것은 부모가 한다. */
  onClose: () => void;
  /** 모달 이름이 되는 제목 요소의 id. */
  labelledBy: string;
  /** 모달 설명이 되는 요소의 id. */
  describedBy?: string;
  /**
   * false면 Esc·딤 클릭으로 닫지 않는다(가상 결제 처리 중처럼 기다려야 하는 상태).
   * 닫기 버튼을 둘지는 안쪽 내용이 정한다.
   */
  isDismissible?: boolean;
  /** 화면 전체를 덮는 배치 영역(dialog)의 여백 클래스. 기본은 사방 16px. */
  paddingClassName?: string;
  /** 흰 상자(패널). 크기·모양은 안쪽 내용이 정한다. */
  children: ReactNode;
}

/**
 * 모달 동작만 맡는 틀. 브라우저 기본 <dialog>의 showModal()로 띄워 배경을 비활성(inert)으로 만들고,
 * 닫히면 열기 전에 포커스가 있던 요소로 포커스를 돌려준다. 열려 있는 동안 배경 스크롤을 막는다.
 * 그리는 동안 열려 있다. 닫을 때는 부모가 이 요소를 빼서 안쪽 상태를 초기화한다.
 * 패널 모양이 Modal과 다른 화면(SCR-009 가상 주문·결제, SCR-010 가상 주문 완료)이 이 틀을 쓴다.
 * 첫 포커스는 브라우저 기본(첫 포커스 요소)이다. 다른 요소를 첫 포커스로 하려면 그 요소에 MODAL_INITIAL_FOCUS_PROPS를 붙인다.
 */
export function ModalFrame({
  onClose,
  labelledBy,
  describedBy,
  isDismissible = true,
  paddingClassName = 'p-4',
  children,
}: ModalFrameProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const returnFocusRef = useRef<HTMLElement | null>(null);
  const pointerDownOnBackdropRef = useRef(false);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    // StrictMode의 재실행에서도 처음 연 요소를 유지하려고 비어 있을 때만 기록한다.
    if (returnFocusRef.current === null && document.activeElement instanceof HTMLElement) {
      returnFocusRef.current = document.activeElement;
    }
    const root = document.documentElement;
    const previousOverflow = root.style.overflow;
    root.style.overflow = 'hidden';
    if (!dialog.open) dialog.showModal();
    // showModal()은 처음 포커스할 수 있는 요소(보통 닫기 X)에 포커스한다. 첫 포커스 지정(MODAL_INITIAL_FOCUS_PROPS)이 있으면 그쪽으로 옮긴다.
    dialog.querySelector<HTMLElement>(`[${MODAL_INITIAL_FOCUS_ATTRIBUTE}]`)?.focus();

    return () => {
      root.style.overflow = previousOverflow;
      // 이 정리 함수는 dialog가 DOM에서 빠진 뒤 실행되므로 배경이 다시 포커스 가능한 상태다.
      returnFocusRef.current?.focus();
    };
  }, []);

  function handleKeyDown(event: KeyboardEvent<HTMLDialogElement>) {
    if (event.key !== 'Escape') return;
    // 브라우저가 dialog를 직접 닫지 않게 막고, 열림 상태는 부모가 정하게 한다.
    event.preventDefault();
    if (isDismissible) onClose();
  }

  function handleCancel(event: SyntheticEvent<HTMLDialogElement>) {
    // Esc 이외의 닫기 요청(모바일 뒤로 가기 제스처 등)
    event.preventDefault();
    if (isDismissible) onClose();
  }

  function handleMouseDown(event: MouseEvent<HTMLDialogElement>) {
    pointerDownOnBackdropRef.current = event.target === event.currentTarget;
  }

  function handleClick(event: MouseEvent<HTMLDialogElement>) {
    // 패널 안에서 누른 채 바깥에서 뗀 경우(글자 선택 등)는 닫지 않는다.
    const isBackdropClick =
      pointerDownOnBackdropRef.current && event.target === event.currentTarget;
    pointerDownOnBackdropRef.current = false;
    if (isBackdropClick && isDismissible) onClose();
  }

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby={labelledBy}
      aria-describedby={describedBy}
      onKeyDown={handleKeyDown}
      onCancel={handleCancel}
      // 브라우저가 강제로 닫은 경우에도 부모 상태를 맞춘다.
      onClose={onClose}
      onMouseDown={handleMouseDown}
      onClick={handleClick}
      // dialog 자체는 화면 전체를 덮는 투명한 배치 영역이고, 딤은 ::backdrop, 흰 상자는 안쪽 패널이다.
      className={cx(
        'm-0 h-full max-h-none w-full max-w-none items-center justify-center border-0 bg-transparent backdrop:bg-scrim open:flex',
        paddingClassName,
      )}
    >
      {children}
    </dialog>
  );
}

function ModalDialog({
  onClose,
  title,
  description,
  children,
  actions,
  closeLabel = '닫기',
}: ModalProps) {
  const titleId = useId();
  const descriptionId = useId();

  return (
    <ModalFrame
      onClose={onClose}
      labelledBy={titleId}
      describedBy={description ? descriptionId : undefined}
    >
      <div className="flex max-h-full w-full max-w-110 flex-col gap-4 overflow-y-auto rounded-md bg-surface p-6 shadow-modal">
        <div className="flex items-center gap-2">
          <h2 id={titleId} className="min-w-0 flex-1 text-h3 text-fg">
            {title}
          </h2>
          {/* 아이콘은 Figma대로 20px. 누르는 영역은 바깥 여백을 음수로 둬 배치를 바꾸지 않고 28px로 넓힌다. */}
          <button
            type="button"
            aria-label={closeLabel}
            onClick={onClose}
            // hover 규칙 2번(흰 바탕 → bg/sunken)
            className={cx('-m-1 shrink-0 rounded-xs p-1 hover:bg-sunk', FOCUS_RING)}
          >
            <img src={closeIcon} alt="" width={20} height={20} className="block" />
          </button>
        </div>
        {description && (
          <div id={descriptionId} className="text-body text-sub">
            {description}
          </div>
        )}
        {children}
        {actions && <div className="flex flex-wrap justify-end gap-2">{actions}</div>}
      </div>
    </ModalFrame>
  );
}

export interface ConfirmModalProps {
  open: boolean;
  title: ReactNode;
  description?: ReactNode;
  confirmLabel?: string;
  cancelLabel?: string;
  onConfirm: () => void;
  /** 취소 버튼·닫기 버튼·Esc·딤 클릭 */
  onCancel: () => void;
}

/** Figma Modal/Confirm 그대로: 취소(Default L) + 확인(Point L). */
export function ConfirmModal({
  open,
  title,
  description,
  confirmLabel = '확인',
  cancelLabel = '취소',
  onConfirm,
  onCancel,
}: ConfirmModalProps) {
  return (
    <Modal
      open={open}
      onClose={onCancel}
      title={title}
      description={description}
      actions={
        <>
          {/* 되돌리기 어려운 동작의 확인이라 첫 포커스는 닫기(X)가 아니라 취소 버튼이다. */}
          <Button variant="default" onClick={onCancel} {...MODAL_INITIAL_FOCUS_PROPS}>
            {cancelLabel}
          </Button>
          <Button variant="point" onClick={onConfirm}>
            {confirmLabel}
          </Button>
        </>
      }
    />
  );
}
