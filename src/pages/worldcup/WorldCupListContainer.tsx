import { WorldCupListPage } from './WorldCupListPage';
import { useFlushWorldCupResults } from './useFlushWorldCupResults';
import { useWorldCups } from './useWorldCups';

/** 상품 월드컵 목록(ROC-271). 목록은 worldCupApi(/api/v1)에서 받는다. 들어올 때 임시 큐에 남은 우승 결과를 다시 보낸다. */
export function WorldCupListContainer() {
  const { worldCups, isLoading, error, retry } = useWorldCups();
  useFlushWorldCupResults();
  return (
    <WorldCupListPage worldCups={worldCups} isLoading={isLoading} error={error} onRetry={retry} />
  );
}
