import { ApiError, getApiErrorMessage } from '../../api/apiError';
import { COMPANY_ACCOUNT_SUSPENDED_CODE } from '../../api/companyProducts';
import { METRICS_FORBIDDEN_CODE, METRICS_FORBIDDEN_COMPANY_CODE } from '../../api/productMetrics';
import type { LoadError } from '../../components/shop/LoadErrorNotice';

/** 대시보드 상품 목록·지표 조회 실패를 화면 안내로 바꾼 값. */
export interface MetricsLoadError {
  error: LoadError;
  /** 다시 시도 버튼을 둘지. 접근 권한이 없는 상품은 다시 보내도 결과가 같아 두지 않는다. */
  canRetry: boolean;
}

const FORBIDDEN_CODES: ReadonlySet<string> = new Set([
  METRICS_FORBIDDEN_CODE,
  METRICS_FORBIDDEN_COMPANY_CODE,
  COMPANY_ACCOUNT_SUSPENDED_CODE,
]);

/**
 * 상품 목록(ROC-54)·지표 조회 오류 → 안내 문구·requestId·다시 시도 여부(ROC-58).
 * 문구는 서버 message를 그대로 쓰고(404 PRODUCT_NOT_FOUND, 400 INVALID_RANGE·INVALID_INPUT, 403 포함),
 * 연결 실패·서버 오류(5xx)·형식이 다른 응답은 잠시 후 다시 시도 문구다(getApiErrorMessage).
 * 정지 기업의 상품 목록 403 ACCOUNT_SUSPENDED도 다시 보내도 같아 다시 시도를 두지 않는다.
 * 401은 apiClient가 토큰을 갱신해 한 번 다시 보내고, 갱신이 거절되면 세션을 비워 가드가 로그인 화면으로 보낸다.
 */
export function toMetricsLoadError(error: unknown): MetricsLoadError {
  if (!(error instanceof ApiError)) return { error: {}, canRetry: true };
  const isForbidden = error.status === 403 && FORBIDDEN_CODES.has(error.code);
  return {
    error: { message: getApiErrorMessage(error), requestId: error.requestId ?? undefined },
    canRetry: !isForbidden,
  };
}
