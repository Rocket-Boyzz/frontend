import { type ReactNode, useState } from 'react';
import { hasRecordOfToday, MOCK_INSIGHT_NOW, mockHistoryResult } from '../insights/insightMocks';
import type { InsightsTabProps } from '../insights/InsightsTab';
import type { InsightHistoryItem } from '../insights/insightTypes';

/**
 * 생성 기록이 있는 AI 인사이트 미리보기(ROC-229). 기록 고르기가 실제로 바뀌도록 고른 기록만 미리보기 안에서 들고 있는다.
 * 결과는 목 상세(mockHistoryResult)를 바로 쓰고, 다시 불러오기는 아무 일도 하지 않는다.
 * 오늘 생성 가능 여부는 서버처럼 "지금"(MOCK_INSIGHT_NOW) 기준으로 오늘 만든 기록이 있는지로 정한다(ROC-222).
 * 기록 없이 서버만 false라고 하는 상태처럼 따로 보이고 싶으면 canCreateToday로 정한다.
 */
export function InsightsHistoryPreview({
  items,
  canCreateToday,
  render,
}: {
  items: readonly InsightHistoryItem[];
  /** 정하면 기록으로 계산한 값 대신 이 값을 쓴다. */
  canCreateToday?: boolean;
  render: (history: NonNullable<InsightsTabProps['history']>) => ReactNode;
}) {
  const [selectedId, setSelectedId] = useState(items[0]?.id);
  const item = items.find((record) => record.id === selectedId);
  return render({
    status: 'ready',
    items,
    canCreateToday: canCreateToday ?? !hasRecordOfToday(items, new Date(MOCK_INSIGHT_NOW)),
    selectedId,
    selected: item && { status: 'ready', result: mockHistoryResult(item) },
    select: setSelectedId,
    reload: () => {},
    retrySelected: () => {},
  });
}
