import { type ReactNode, useState } from 'react';
import { mockHistoryResult } from '../insights/insightMocks';
import type { InsightsTabProps } from '../insights/InsightsTab';
import type { InsightHistoryItem } from '../insights/insightTypes';

/**
 * 생성 기록이 있는 AI 인사이트 미리보기(ROC-229). 기록 고르기가 실제로 바뀌도록 고른 기록만 미리보기 안에서 들고 있는다.
 * 결과는 목 상세(mockHistoryResult)를 바로 쓰고, 다시 불러오기는 아무 일도 하지 않는다.
 */
export function InsightsHistoryPreview({
  items,
  render,
}: {
  items: readonly InsightHistoryItem[];
  render: (history: NonNullable<InsightsTabProps['history']>) => ReactNode;
}) {
  const [selectedId, setSelectedId] = useState(items[0]?.id);
  const item = items.find((record) => record.id === selectedId);
  return render({
    status: 'ready',
    items,
    selectedId,
    selected: item && { status: 'ready', result: mockHistoryResult(item) },
    select: setSelectedId,
    reload: () => {},
    retrySelected: () => {},
  });
}
