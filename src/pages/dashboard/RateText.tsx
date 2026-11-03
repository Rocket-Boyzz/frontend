import { EMPTY_RATE_LABEL, EMPTY_VALUE, formatRate } from './dashboardFormat';
import type { Ratio } from './dashboardTypes';

/**
 * 전환율 글자. 분모(고유 조회자)가 0이라 값이 없으면 "-"를 보이고,
 * 뜻("조회자 없음")은 툴팁과 화면 읽기 프로그램으로 알린다(지표 정의 2.2). 0.0%와 구분된다.
 */
export function RateText({ rate }: { rate: Ratio | null | undefined }) {
  if (rate === null || rate === undefined) {
    return (
      <span title={EMPTY_RATE_LABEL}>
        <span aria-hidden="true">{EMPTY_VALUE}</span>
        <span className="sr-only">{EMPTY_RATE_LABEL}</span>
      </span>
    );
  }
  return <>{formatRate(rate)}</>;
}
