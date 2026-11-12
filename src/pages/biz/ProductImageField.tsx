import {
  type ChangeEvent,
  type DragEvent,
  type ReactNode,
  type Ref,
  useImperativeHandle,
  useRef,
} from 'react';
import iconImage from '../../assets/biz/icon-image-28.svg';
import iconImageError from '../../assets/biz/icon-image-error-28.svg';
import { Button } from '../../components/ui';
import { cx, FOCUS_RING, PRODUCT_PHOTO_EDGE_CLASS } from '../../components/ui/classNames';
import { formatByteSize } from '../../utils/formatByteSize';
import { GENERATED_IMAGE_META } from './imageGenerationText';
import type { ProductImageState } from './productCreateTypes';
import {
  IMAGE_ACCEPT,
  IMAGE_GUIDE_TEXT,
  IMAGE_UPLOAD_FAILED_MESSAGE,
  type ImageSelectionError,
  imageSelectionErrorMessage,
} from './productImageRules';

/** Figma Upload Box Error(30:71) 제목. 형식·크기 위반과 업로드 실패에 같이 쓴다. */
const ERROR_TITLE = '이미지를 올리지 못했어요';
const EMPTY_TITLE = '대표 이미지를 끌어 놓거나 선택해 주세요';

/** 파일 행의 글자 버튼(Figma 변경 Body/Small fg2 · 제거 Body/Small err). */
const TEXT_BUTTON_CLASS = cx(
  'shrink-0 rounded-xs text-body-sm disabled:cursor-not-allowed disabled:opacity-50',
  FOCUS_RING,
);

/** 바깥(대표 이미지 AI 생성 영역의 "사진 올리기")에서 파일 선택창을 여는 손잡이. */
export interface ProductImageFieldHandle {
  openPicker: () => void;
}

export interface ProductImageFieldProps {
  /** 키보드 포커스를 옮길 대상(끌어 놓기 상자 또는 "변경" 버튼)의 id. */
  id: string;
  state: ProductImageState;
  /** 형식·크기 위반(파일을 적용하지 않음). */
  selectionError: ImageSelectionError | null;
  /** 최종 미리보기 검사에서 대표 이미지 문제를 보일 문구(Figma 50:537). */
  requiredMessage?: string;
  /**
   * 파일을 고를 때마다 바뀌는 값. 같은 형식·크기 오류가 연달아 나도 알림 영역을 새로 그려 다시 읽히게 한다.
   */
  selectionAttempt?: number;
  /** 고른 파일을 넘긴다. 형식·크기 검사는 부르는 쪽이 한다. */
  onFile: (file: File) => void;
  onRemove?: () => void;
  onRetry?: () => void;
  /** 파일 상자 위에 둘 내용(대표 이미지 AI 생성 버튼·안내·진행·결과 카드, ROC-306). "사진 올리기" 버튼은 ref의 openPicker로 같은 파일 선택창을 연다. */
  generator?: ReactNode;
  ref?: Ref<ProductImageFieldHandle>;
  /** true면 파일 상자(끌어 놓기 상자·파일 줄)를 그리지 않는다. 결과 카드가 그 자리를 대신할 때 쓴다. 파일 선택창과 오류 문구는 그대로 둔다. */
  isBoxHidden?: boolean;
}

/**
 * 대표 이미지 업로드(Figma Upload Box 30:77). Empty·Filled·Error 변형을 상태에 맞춰 그린다.
 * 업로드 중은 Figma에 없어 Filled 모양에 "올리는 중이에요"를 붙였다.
 */
export function ProductImageField({
  id,
  state,
  selectionError,
  requiredMessage,
  selectionAttempt = 0,
  onFile,
  onRemove,
  onRetry,
  generator,
  isBoxHidden = false,
  ref,
}: ProductImageFieldProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const hasFile = state.status === 'uploading' || state.status === 'uploaded';
  // 주소를 모르는 이전 이미지(재요청 화면, url이 빈 문자열)는 img를 그리지 않고 틀만 둔다(빈 src는 페이지를 다시 받을 수 있다).
  const previewUrl = hasFile
    ? state.selected.previewUrl || (state.status === 'uploaded' ? state.image.url : '')
    : '';
  const isFailed = state.status === 'failed';
  const errorMessage = selectionError
    ? imageSelectionErrorMessage(selectionError)
    : isFailed
      ? state.error.message || IMAGE_UPLOAD_FAILED_MESSAGE
      : undefined;
  // 포커스를 받는 버튼(끌어 놓기 상자·변경)에 오류 문구를 설명으로 연결한다.
  // 끌어 놓기 상자의 오류 사유는 버튼 글자에 들어 있어 따로 연결하지 않는다.
  const errorId = `${id}-error`;
  const requiredId = `${id}-required`;
  const describedBy =
    [hasFile && errorMessage ? errorId : null, requiredMessage ? requiredId : null]
      .filter(Boolean)
      .join(' ') || undefined;
  const isInvalid = errorMessage || requiredMessage ? true : undefined;

  function openPicker() {
    inputRef.current?.click();
  }

  useImperativeHandle(ref, () => ({ openPicker }));

  function handleInputChange(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    // 같은 파일을 다시 골라도 change가 나도록 비운다.
    event.target.value = '';
    if (file) onFile(file);
  }

  function handleDragOver(event: DragEvent<HTMLElement>) {
    event.preventDefault();
  }

  function handleDrop(event: DragEvent<HTMLElement>) {
    event.preventDefault();
    const file = event.dataTransfer.files[0];
    if (file) onFile(file);
  }

  return (
    <div className={cx('flex flex-col gap-2', generator !== undefined && 'max-xl:gap-3')}>
      <input
        ref={inputRef}
        type="file"
        accept={IMAGE_ACCEPT}
        aria-label="대표 이미지 파일"
        tabIndex={-1}
        className="sr-only"
        onChange={handleInputChange}
      />
      {generator}
      {isBoxHidden ? null : hasFile ? (
        <div
          onDragOver={handleDragOver}
          onDrop={handleDrop}
          className="flex items-center gap-1.5 rounded-md border border-line-control bg-surface p-4"
        >
          <div className="size-14 shrink-0 overflow-hidden rounded-sm bg-sunk">
            {previewUrl ? (
              // 상품 사진 외곽선(ROC-277). 틀(rounded-sm)의 모서리를 따라가게 rounded-[inherit].
              <img
                src={previewUrl}
                alt=""
                className={cx('size-full rounded-[inherit] object-cover', PRODUCT_PHOTO_EDGE_CLASS)}
              />
            ) : null}
          </div>
          <div
            className="flex min-w-0 flex-1 flex-col gap-0.5"
            aria-busy={state.status === 'uploading'}
          >
            <p className="truncate text-body-sm-strong text-fg">{state.selected.name}</p>
            <p className="truncate text-caption text-cap">
              {state.selected.isGenerated
                ? GENERATED_IMAGE_META
                : formatByteSize(state.selected.byteSize)}
              {state.status === 'uploading' && ' · 올리는 중이에요'}
            </p>
          </div>
          <button
            id={id}
            type="button"
            onClick={openPicker}
            aria-describedby={describedBy}
            aria-invalid={isInvalid}
            className={cx(TEXT_BUTTON_CLASS, 'text-fg2 hover:text-fg')}
          >
            변경
          </button>
          <button type="button" onClick={onRemove} className={cx(TEXT_BUTTON_CLASS, 'text-err')}>
            제거
          </button>
        </div>
      ) : (
        <button
          id={id}
          type="button"
          onClick={openPicker}
          aria-describedby={describedBy}
          aria-invalid={isInvalid}
          onDragOver={handleDragOver}
          onDrop={handleDrop}
          className={cx(
            'flex w-full flex-col items-center gap-1.5 rounded-md border border-dashed bg-sunk p-4 text-center',
            // hover 규칙 3(색이 채워진 조작 요소 → 상태 레이어)
            'hover:state-dim',
            FOCUS_RING,
            errorMessage ? 'border-err' : 'border-line-control',
          )}
        >
          <img src={errorMessage ? iconImageError : iconImage} alt="" width={28} height={28} />
          <span className={cx('text-body-sm-strong', errorMessage ? 'text-err' : 'text-fg')}>
            {errorMessage ? ERROR_TITLE : EMPTY_TITLE}
          </span>
          <span className={cx('text-caption', errorMessage ? 'text-err' : 'text-cap')}>
            {errorMessage ?? IMAGE_GUIDE_TEXT}
          </span>
        </button>
      )}
      {/* 파일이 있는 채로(또는 결과 카드가 상자를 대신하는 채로) 다른 파일이 형식·크기에 걸리면 지금 이미지는 두고 사유만 아래에 보인다. */}
      {(hasFile || isBoxHidden) && errorMessage && (
        <p id={errorId} className="text-caption text-err">
          {errorMessage}
        </p>
      )}
      {errorMessage && (
        <p key={selectionAttempt} role="alert" className="sr-only">
          {errorMessage}
        </p>
      )}
      {isFailed && (state.error.requestId || onRetry) && (
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
          {onRetry && (
            <Button size="sm" onClick={onRetry}>
              다시 시도
            </Button>
          )}
          {/* 요청 ID는 Notice와 같은 모양(Caption, text/caption)으로 보인다. */}
          {state.error.requestId && (
            <dl className="flex flex-wrap gap-1 text-caption text-cap">
              <dt>요청 ID</dt>
              <dd className="break-all">{state.error.requestId}</dd>
            </dl>
          )}
        </div>
      )}
      {requiredMessage && (
        <p id={requiredId} className="text-caption text-err">
          {requiredMessage}
        </p>
      )}
    </div>
  );
}
