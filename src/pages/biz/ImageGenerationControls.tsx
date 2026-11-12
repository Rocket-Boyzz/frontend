import { useId } from 'react';
import { Button, Notice } from '../../components/ui';
import { cx, PRODUCT_PHOTO_EDGE_CLASS } from '../../components/ui/classNames';
import { AgentRow } from './AgentRow';
import {
  IMAGE_AGENT_NAME,
  IMAGE_AGENT_RUNNING_DESCRIPTION,
  IMAGE_AI_BUTTON_LABEL,
  IMAGE_AI_RUNNING_BUTTON_LABEL,
  IMAGE_APPLY_LABEL,
  IMAGE_COMPLETED_STATUS_TEXT,
  IMAGE_GUIDE_TEXT,
  IMAGE_INPUT_UNCHANGED_TEXT,
  IMAGE_PHOTO_BUTTON_LABEL,
  IMAGE_RESULT_HINT,
  IMAGE_RESULT_IMAGE_ALT,
  IMAGE_RESULT_TITLE,
  IMAGE_RUNNING_STATUS_TEXT,
  imageAttemptText,
  imageGenerationNoticeLines,
  imageGenerationNoticeTone,
  imageInputIssueText,
  imageRetryLabel,
  isImageGenerationBlockedKind,
} from './imageGenerationText';
import type { ImageGenerationInputIssue } from './imageGenerationForm';
import {
  type ImageGenerationFailure,
  type ImageGenerationState,
  isImageInputUnchanged,
} from './useImageGeneration';

export interface ImageGenerationControlsProps {
  state: ImageGenerationState;
  /**
   * 지금 입력의 비교값(imageInputSignature). 상품명·소분류·핵심 특징 중 하나라도 비어 요청을 만들 수 없으면 null이다.
   * 직전 완료 생성과 같은지 비교해 다시 만들기를 막는 데 쓴다.
   */
  signature: string | null;
  /** 요청을 만들 수 없는 이유(필수값 비어 있음·AI 서버 입력 상한 초과). signature가 null이면 있다. */
  inputIssue: ImageGenerationInputIssue | null;
  /** "사진 올리기"가 여는 파일 선택창(ProductImageField의 renderGenerator가 넘긴다). */
  openPicker: () => void;
  onGenerate: () => void;
  /** 결과 카드의 "적용". */
  onApply: () => void;
  /** 결과 카드의 "적용" 버튼 id. 대표 이미지가 없을 때 포커스를 옮길 곳이다. */
  applyButtonId: string;
}

function FailureNotice({ failure }: { failure: ImageGenerationFailure }) {
  const { kind, error } = failure;
  const lines = imageGenerationNoticeLines(kind, error);
  const traceId = typeof error.details?.traceId === 'string' ? error.details.traceId : undefined;
  // 실행·요청 ID는 AI 작업이 실패했을 때만 보인다(고객 문의용). 안내성 응답(횟수·입력 같음 등)에는 붙이지 않는다.
  const isFailure = kind === 'failed' || kind === 'unavailable';
  return (
    <Notice
      tone={imageGenerationNoticeTone(kind)}
      {...(isFailure && { requestId: error.requestId, traceId })}
    >
      {lines.map((line) => (
        <span key={line} className="block">
          {line}
        </span>
      ))}
    </Notice>
  );
}

/**
 * 대표 이미지 AI 생성(ROC-306, Figma "SCR-019 … 대표 이미지 AI 생성" 프레임). 대표 이미지 영역 맨 위에 놓인다.
 * - "사진 올리기"·"✧ AI로 만들기" 버튼 두 개와 안내 한 줄은 사진이 있든 없든 그대로다.
 * - 생성 중에는 Agent Row "진행 중"(칩 + 회전 표시, ROC-270)을, 끝나면 결과 카드(이미지·적용·다시 만들기)를 보인다.
 * - 응답의 check·style은 쓰지 않는다. 생성 이미지는 진열 요청 뒤 운영자 심사에서 확인한다.
 * 파일 상자(끌어 놓기·파일 줄)는 ProductImageField가 이 아래에 그린다.
 */
export function ImageGenerationControls({
  state,
  signature,
  inputIssue,
  openPicker,
  onGenerate,
  onApply,
  applyButtonId,
}: ImageGenerationControlsProps) {
  const captionId = useId();
  const unchangedId = useId();
  const { isRunning, candidate, lastCompleted } = state;
  const isInputBlocked = signature === null;
  const isUnchanged = signature !== null && isImageInputUnchanged(state, signature);
  // 같은 입력이라는 안내는 입력을 고치면 사라진다. 그 밖의 오류는 다음 요청까지 남는다.
  const failure = state.failure?.kind === 'unchanged' && !isUnchanged ? undefined : state.failure;
  const isBlocked = failure !== undefined && isImageGenerationBlockedKind(failure.kind);
  const remainingRetries = lastCompleted?.remainingRetries ?? candidate?.remainingRetries ?? 0;
  const isAiDisabled = isInputBlocked || isBlocked || candidate !== undefined;
  const isRetryDisabled = isInputBlocked || isUnchanged || isBlocked || remainingRetries <= 0;
  // 결과 카드 안에 보이는 오류와 카드 밖(파일 상자 위)에 보이는 오류를 나눈다. 같은 입력 안내는 카드에서 버튼 아래 글자로 보인다.
  const isUnchangedFailure = failure?.kind === 'unchanged';
  const cardFailure = candidate && !isUnchangedFailure ? failure : undefined;
  const standaloneFailure = candidate ? undefined : failure;

  return (
    <>
      <div className="flex gap-2 max-xl:[&>*]:flex-1">
        <Button size="sm" onClick={openPicker} disabled={isRunning}>
          {IMAGE_PHOTO_BUTTON_LABEL}
        </Button>
        {/* 진행 중은 설명 초안 버튼처럼 disabled, 그 밖은 포커스를 남겨 이유를 안내와 연결한다. */}
        <Button
          size="sm"
          onClick={onGenerate}
          disabled={isRunning}
          aria-disabled={isAiDisabled || undefined}
          aria-describedby={isAiDisabled ? captionId : undefined}
          aria-busy={isRunning || undefined}
        >
          {isRunning ? (
            <span>{IMAGE_AI_RUNNING_BUTTON_LABEL}</span>
          ) : (
            <span>
              <span aria-hidden="true">✧ </span>
              {IMAGE_AI_BUTTON_LABEL}
            </span>
          )}
        </Button>
      </div>
      <p id={captionId} className="text-caption text-cap">
        {inputIssue ? imageInputIssueText(inputIssue) : IMAGE_GUIDE_TEXT}
      </p>
      {/* 영역은 늘 그려 두고 문구만 바꿔야 화면 읽기 프로그램이 새 문구를 읽는다(WCAG 4.1.3). */}
      <div role="status" className="sr-only">
        {isRunning ? IMAGE_RUNNING_STATUS_TEXT : candidate ? IMAGE_COMPLETED_STATUS_TEXT : ''}
      </div>

      {isRunning ? (
        <ul className="flex flex-col">
          <AgentRow
            name={IMAGE_AGENT_NAME}
            description={IMAGE_AGENT_RUNNING_DESCRIPTION}
            status="running"
          />
        </ul>
      ) : candidate ? (
        <section
          aria-label={IMAGE_RESULT_TITLE}
          className={cx(
            'flex flex-col gap-4 rounded-md p-4',
            // 모바일은 입력 카드 안이라 테두리 없이 바탕만 다르게(Figma 모바일 결과 카드), 데스크톱은 테두리 카드.
            'bg-sunk xl:flex-row xl:border xl:border-line xl:bg-surface',
          )}
        >
          <img
            src={candidate.image.url}
            alt={IMAGE_RESULT_IMAGE_ALT}
            className={cx(
              'aspect-square w-full rounded-sm object-cover xl:size-42 xl:shrink-0',
              PRODUCT_PHOTO_EDGE_CLASS,
            )}
          />
          <div className="flex min-w-0 flex-1 flex-col gap-3">
            <div className="flex flex-col gap-0.5">
              <h3 className="text-body-sm-strong text-fg">{IMAGE_RESULT_TITLE}</h3>
              <p className="text-caption text-cap">{imageAttemptText(candidate.attemptNo)}</p>
            </div>
            <p className="text-caption text-cap">{IMAGE_RESULT_HINT}</p>
            <div className="flex gap-2 max-xl:[&>*]:flex-1">
              <Button id={applyButtonId} size="sm" variant="point" onClick={onApply}>
                {IMAGE_APPLY_LABEL}
              </Button>
              <Button
                size="sm"
                onClick={onGenerate}
                aria-disabled={isRetryDisabled || undefined}
                aria-describedby={isUnchanged ? unchangedId : undefined}
              >
                {imageRetryLabel(remainingRetries)}
              </Button>
            </div>
            {isUnchanged && remainingRetries > 0 && (
              <p id={unchangedId} className="text-caption text-cap">
                {IMAGE_INPUT_UNCHANGED_TEXT}
              </p>
            )}
            {cardFailure && <FailureNotice failure={cardFailure} />}
          </div>
        </section>
      ) : null}
      {standaloneFailure && <FailureNotice failure={standaloneFailure} />}
    </>
  );
}
