import { Button, Notice } from '../ui';

/** 서버 오류 message가 없을 때 보여 줄 문구. */
export const DEFAULT_LOAD_ERROR_MESSAGE = '상품을 불러오지 못했어요. 잠시 후 다시 시도해 주세요.';

export interface LoadErrorNoticeProps {
  /** 서버 오류 응답의 message. 없으면 기본 문구를 쓴다. */
  message?: string;
  /** 서버 오류 응답의 requestId. */
  requestId?: string;
  /** 다시 불러오기. 없으면 버튼을 두지 않는다. */
  onRetry?: () => void;
  className?: string;
}

/**
 * 조회 실패 안내. Figma에 장보기·상품 상세의 오류 프레임이 없어 공통 Notice(error)와 Button(default, S)으로 만들었다.
 */
export function LoadErrorNotice({ message, requestId, onRetry, className }: LoadErrorNoticeProps) {
  return (
    <Notice
      tone="error"
      requestId={requestId}
      className={className}
      actions={
        onRetry && (
          <Button size="sm" onClick={onRetry}>
            다시 시도
          </Button>
        )
      }
    >
      {message ?? DEFAULT_LOAD_ERROR_MESSAGE}
    </Notice>
  );
}
