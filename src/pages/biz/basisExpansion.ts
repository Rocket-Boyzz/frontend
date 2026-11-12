import { useCallback, useMemo, useState } from 'react';
import type { IdeaTrend } from './ideaAnalysisTypes';
import { basisChips } from './ideaAnalysisView';

/*
 * SCR-018 해석 영역의 출처(근거 칩 목록) 접기·펼치기 상태(ROC-320).
 * 종합 해석 카드와 강점·약점·해 볼 것은 다른 컴포넌트지만 머리의 일괄 버튼 하나로 함께 펴고 접으므로,
 * 상태는 둘의 부모(IdeaResultPage)가 이 훅으로 한 번만 만들어 내려 준다. 처음에는 모두 접혀 있다.
 */

export type BasisSection = 'insight' | 'strength' | 'weakness' | 'action';

/** 항목 하나를 가리키는 키. 구역 안에서 문장이 곧 식별자다(목록 key와 같다). */
export function basisKey(section: BasisSection, text: string): string {
  return `${section}:${text}`;
}

/** 근거 칩이 있어 토글을 보이는 항목의 키 목록. 근거가 없는 항목은 접을 것이 없어 뺀다. */
export function basisToggleKeys(trend: IdeaTrend | undefined): string[] {
  if (!trend) return [];
  const { insights, strengths, weaknesses, actions } = trend.interpretation;
  const sections: Array<[BasisSection, ReadonlyArray<{ text: string; basis: readonly string[] }>]> =
    [
      ['insight', insights.map((item) => ({ text: item.title, basis: item.basis }))],
      ['strength', strengths],
      ['weakness', weaknesses],
      ['action', actions],
    ];
  return sections.flatMap(([section, items]) =>
    items
      .filter((item) => basisChips(item.basis, trend.facts).length > 0)
      .map((item) => basisKey(section, item.text)),
  );
}

export interface BasisExpansion {
  isOpen: (key: string) => boolean;
  toggle: (key: string) => void;
  /** 토글이 하나 이상 있고 모두 펴져 있다. 일괄 버튼이 접기가 되는 조건이다. */
  isAllOpen: boolean;
  /** 일괄 버튼을 보일지(토글이 하나라도 있는지). */
  hasToggles: boolean;
  toggleAll: () => void;
}

export function useBasisExpansion(trend: IdeaTrend | undefined): BasisExpansion {
  const keys = useMemo(() => basisToggleKeys(trend), [trend]);
  const [openKeys, setOpenKeys] = useState<ReadonlySet<string>>(() => new Set());

  const isOpen = useCallback((key: string) => openKeys.has(key), [openKeys]);
  const toggle = useCallback((key: string) => {
    setOpenKeys((previous) => {
      const next = new Set(previous);
      if (!next.delete(key)) next.add(key);
      return next;
    });
  }, []);

  // 펼침 여부는 현재 키 목록에서 계산한다(별도 상태로 두면 개별 토글과 어긋난다).
  const isAllOpen = keys.length > 0 && keys.every((key) => openKeys.has(key));
  const toggleAll = useCallback(() => {
    setOpenKeys(isAllOpen ? new Set() : new Set(keys));
  }, [isAllOpen, keys]);

  return { isOpen, toggle, isAllOpen, hasToggles: keys.length > 0, toggleAll };
}
