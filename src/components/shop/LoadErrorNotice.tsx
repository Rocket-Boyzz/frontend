import { Button, Notice } from '../ui';

/** 서버 오류 message가 없을 때 보여 줄 문구. */
export const DEFAULT_LOAD_ERROR_MESSAGE = '상품을 불러오지 못했어요. 잠시 후 다시 시도해 주세요.';

/** 제목이 있는데 서버 message가 없을 때 제목 아래에 보여 줄 문구(기본 문구는 상품 조회용이라 쓰지 않는다). */
export const DEFAULT_TITLED_LOAD_ERROR_MESSAGE = '잠시 후 다시 시도해 주세요.';

/**
 * 조회 실패. 화면은 이 값이 있는지로 오류 상태를 판단한다(message가 없어도 오류다).
 * 값은 공통 오류 형식(api-convention)의 error.message·error.requestId를 그대로 옮긴다.
 */
export interface LoadError {
  /**
   * 무엇을 불러오지 못했는지 구분하는 제목(예: 분류 조회 실패 "카테고리를 불러오지 못했어요"). 있으면 message 윗줄에 보이고,
   * 같은 화면에 상품 목록 오류가 함께 떠도 서로 구분된다. 문구는 Figma에 없다.
   */
  title?: string;
  /** 서버 오류 응답의 message. 없거나 빈 문자열이면 기본 문구를 쓴다. */
  message?: string;
  /** 서버 오류 응답의 requestId. 있으면 "요청 ID"로 보여 준다. */
  requestId?: string;
}

export interface LoadErrorNoticeProps {
  error: LoadError;
  /** 다시 불러오기. 없으면 버튼을 두지 않는다. */
  onRetry?: () => void;
  className?: string;
}

/**
 * 조회 실패 안내. Figma에 장보기·상품 상세의 오류 프레임이 없어 공통 Notice(error)와 Button(default, S)으로 만들었다.
 */
export function LoadErrorNotice({ error, onRetry, className }: LoadErrorNoticeProps) {
  return (
    <Notice
      tone="error"
      requestId={error.requestId}
      className={className}
      actions={
        onRetry && (
          <Button size="sm" onClick={onRetry}>
            다시 시도
          </Button>
        )
      }
    >
      {error.title ? (
        <>
          <span className="block">{error.title}</span>{' '}
          <span className="block">{error.message || DEFAULT_TITLED_LOAD_ERROR_MESSAGE}</span>
        </>
      ) : (
        error.message || DEFAULT_LOAD_ERROR_MESSAGE
      )}
    </Notice>
  );
}
