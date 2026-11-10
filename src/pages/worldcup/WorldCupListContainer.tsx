import { WorldCupListPage } from './WorldCupListPage';
import { useWorldCups } from './useWorldCups';

/** 상품 월드컵 목록(ROC-271). 목록은 worldCupApi(지금은 목업)에서 받는다. */
export function WorldCupListContainer() {
  const { worldCups, isLoading, error, retry } = useWorldCups();
  return (
    <WorldCupListPage worldCups={worldCups} isLoading={isLoading} error={error} onRetry={retry} />
  );
}
