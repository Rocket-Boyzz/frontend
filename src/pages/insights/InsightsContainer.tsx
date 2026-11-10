import { insightHistoryApi, insightJobApi } from '../../api/insights';
import { useProductMetrics } from '../dashboard/useProductMetrics';
import { isInsightVerified } from './insightFormat';
import { insightViewOf } from './insightView';
import { InsightsTab } from './InsightsTab';
import { type InsightHistoryApi, useInsightHistory } from './useInsightHistory';
import { type InsightJobApi, jobKey, useInsightJob } from './useInsightJob';
import { useRetryCooldown } from './useRetryCooldown';

export interface InsightsContainerProps {
  /** 인사이트 접수·작업 조회. 없으면 실제 API(api/insights.ts)를 쓴다. 테스트·미리보기가 목(createMockInsightApi)을 넘긴다. */
  insightApi?: InsightJobApi;
  /** 생성 기록 목록·상세. 없으면 실제 API(api/insights.ts)를 쓴다. 테스트·미리보기가 목(createMockInsightHistoryApi)을 넘긴다. */
  insightHistoryApi?: InsightHistoryApi;
}

/**
 * SCR-023 AI 인사이트 탭 연결(ROC-61, ROC-229, ROC-62). 상품 목록·기간·지표는 대시보드와 같은 조회(useProductMetrics)를 쓰고,
 * 리포트는 고른 상품·기간의 생성 기록(useInsightHistory)에서 최신 결과를 보이며, 새로 만들기는 접수(202 + jobId) → 2초 간격 작업 조회
 * 흐름(useInsightJob)을 실제 API로 돌린다. 검사를 통과해 완료된 결과는 생성 기록 맨 앞에 넣고 고른다.
 * 새로 만들기 버튼 상태는 서버 응답(생성 기록 목록의 canCreateToday)만 따르고(ROC-222), 같은 날 다시 요청해 서버가 결과를 다시 쓰면
 * (접수 202 COMPLETED) 바로 잠근다. 이 탭에는 추이 단위 선택이 없어 지표는 주별로 조회한다.
 * 실패(표본 부족·예산 상한이 아닌 일반 실패: 작업 실패·검사 미통과·요청 단계 실패·폴링 상한)하면 같은 상품·기간의
 * 생성 버튼(다시 시도·지난 리포트 머리의 새로 만들기)을 30초 동안 막는다(ROC-64, useRetryCooldown). 하루 한 번 제한(canCreateToday)과는 둘 중 하나라도 막으면 막는다.
 */
export function InsightsContainer({
  insightApi = insightJobApi,
  insightHistoryApi: historyApi = insightHistoryApi,
}: InsightsContainerProps) {
  const selection = useProductMetrics('week');
  const period = selection.periods.find((item) => item.id === selection.periodId);
  const history = useInsightHistory(historyApi, selection.productId, period);
  const retryCooldown = useRetryCooldown();
  const insight = useInsightJob(
    insightApi,
    selection.productId,
    period,
    (target, job) => {
      const { result } = job;
      // 실패한 생성(검사 미통과 포함)은 저장하지 않으므로 기록에 넣지 않는다.
      if (!result || !isInsightVerified(result)) return;
      // 기록 id는 작업 응답의 insightId다(목록·상세의 id와 같다). 저장되지 않아 insightId가 없으면 작업 id로 대신한다.
      // 이 기록은 서버에 없어 세션 동안(목록을 다시 불러와도) 유지되지만, 새로고침하면 사라진다.
      // generatedAt은 서버가 완료 응답에 늘 주므로 클라이언트 시계 폴백은 거의 쓰이지 않는다.
      // 서버가 준 값이 아니라 이 브라우저가 지어낸 시각이라, 서버 값이 없을 때만 임시로 쓴다.
      const generatedAt = job.generatedAt ?? result.generatedAt ?? new Date().toISOString();
      const traceId = job.traceId ?? result.traceId;
      history.add(
        target,
        { id: job.insightId ?? job.jobId, generatedAt, ...(traceId !== undefined && { traceId }) },
        result,
      );
      // 완료한 인사이트는 오늘 만든 것으로 서버가 기록한다. 바로 잠그고 목록을 다시 불러와 서버가 판단하게 한다.
      history.markCreatedToday(target, job.regenerableAt);
    },
    (target, accepted) => {
      // 같은 날 이미 만든 결과가 있으면 서버가 새로 만들지 않고 COMPLETED로 다시 쓴다(409·429 같은 오류가 아니다).
      // 작업 조회 결과를 기다리지 않고 바로 잠근다.
      if (accepted.status === 'COMPLETED') history.markCreatedToday(target, accepted.regenerableAt);
    },
    (target, state) => {
      // 일반 실패만 기다리게 한다. 표본 부족(NO_DATA)·예산 상한·완료는 다시 시도 대상이 아니다. 수집된 반응 여부는 실패 분류에 쓰이지 않는다.
      if (insightViewOf(state, true).kind === 'failed') {
        retryCooldown.start(jobKey(target.productId, target.period));
      }
    },
  );
  const isRetryWaiting =
    selection.productId !== undefined &&
    period !== undefined &&
    retryCooldown.isWaiting(jobKey(selection.productId, period));

  return (
    <InsightsTab
      products={selection.products}
      selectedProductId={selection.productId}
      onProductChange={selection.changeProduct}
      periods={selection.periods}
      selectedPeriodId={selection.periodId}
      onPeriodChange={selection.changePeriod}
      metrics={selection.metrics}
      isLoading={selection.isLoading}
      isMetricsLoading={selection.isMetricsLoading}
      error={selection.error}
      onRetry={selection.retry}
      insight={insight.state}
      onCreateInsight={() => void insight.start()}
      onRetryInsight={() => void insight.start()}
      isRetryWaiting={isRetryWaiting}
      history={history}
    />
  );
}
