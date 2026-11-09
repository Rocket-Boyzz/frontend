import { useEffect, useRef } from 'react';
import type { CategoryItem } from '../biz/productCreateTypes';
import { HOME_BANNER_DEFINITIONS } from './homeBanners';
import { findHomeCategory } from './homeCategoryLookup';
import { HOME_SECTION_DEFINITIONS } from './homeSections';

/** 분류 목록에서 코드로 찾지 못해 홈에서 빠지는 배너·섹션 하나. */
export interface UnresolvedHomeCategory {
  kind: 'banner' | 'section';
  /** 배너는 정의의 id, 섹션은 정의에 id가 없어 제목이다. */
  id: string;
  naverCategoryCode: string;
}

/** 받은 분류 목록에서 찾지 못하는(없거나 준비 중이거나 중분류가 아닌) 배너·섹션을 모은다. */
export function findUnresolvedHomeCategories(
  categories: readonly CategoryItem[],
): UnresolvedHomeCategory[] {
  const banners = HOME_BANNER_DEFINITIONS.map(({ id, naverCategoryCode }) => ({
    kind: 'banner' as const,
    id,
    naverCategoryCode,
  }));
  const sections = HOME_SECTION_DEFINITIONS.map(({ title, naverCategoryCode }) => ({
    kind: 'section' as const,
    id: title,
    naverCategoryCode,
  }));
  return [...banners, ...sections].filter(
    ({ naverCategoryCode }) => !findHomeCategory(categories, naverCategoryCode),
  );
}

const KIND_LABEL: Record<UnresolvedHomeCategory['kind'], string> = {
  banner: '배너',
  section: '섹션',
};

/**
 * 홈 배너·섹션이 분류 코드를 찾지 못해 빠질 때 개발 중 원인을 알 수 있게 console.warn 한 줄을 남긴다(사용자 화면은 조용히 생략한다).
 * 분류 목록을 받은 뒤(isSettled) 목록이 바뀔 때 한 번만 남긴다. 같은 목록으로 다시 그려도, StrictMode가 effect를 두 번 실행해도 반복하지 않는다.
 */
export function useHomeCategoryWarning(
  categories: readonly CategoryItem[],
  isSettled: boolean,
): void {
  const warnedFor = useRef<readonly CategoryItem[] | null>(null);

  useEffect(() => {
    if (!isSettled || warnedFor.current === categories) return;
    warnedFor.current = categories;
    const unresolved = findUnresolvedHomeCategories(categories);
    if (unresolved.length === 0) return;
    const list = unresolved
      .map(({ kind, id, naverCategoryCode }) => `${KIND_LABEL[kind]} ${id}(${naverCategoryCode})`)
      .join(', ');
    console.warn(
      `[home] 분류 목록에서 찾지 못해 홈에서 뺀 항목: ${list}. 없거나 준비 중이거나 중분류가 아닌 분류입니다. 정의의 naverCategoryCode와 GET /categories를 확인하세요.`,
    );
  }, [categories, isSettled]);
}
