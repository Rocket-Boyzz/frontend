import { renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { CategoryItem } from '../biz/productCreateTypes';
import { SHOP_CATEGORY_MOCKS } from './categoryMocks';
import { findUnresolvedHomeCategories, useHomeCategoryWarning } from './useHomeCategoryWarning';

/*
 * TC 시나리오 없음: ROC-36 — 홈 배너·섹션이 분류 코드를 찾지 못해 빠질 때 개발 중 원인을 console.warn으로 알린다(화면은 조용히 생략).
 */

const ITEMS = SHOP_CATEGORY_MOCKS.items;
const WITHOUT_RAMEN = ITEMS.filter((item) => item.naverCategoryCode !== '50013960');

let warn: ReturnType<typeof vi.spyOn>;

beforeEach(() => {
  warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
});

afterEach(() => {
  warn.mockRestore();
});

describe('findUnresolvedHomeCategories (ROC-36)', () => {
  it('ROC-36: 모두 찾으면 빈 목록이다', () => {
    expect(findUnresolvedHomeCategories(ITEMS)).toEqual([]);
  });

  it('ROC-36: 못 찾은 배너·섹션의 종류·id(섹션은 제목)·naverCategoryCode를 돌려준다', () => {
    expect(findUnresolvedHomeCategories(WITHOUT_RAMEN)).toEqual([
      { kind: 'banner', id: 'banner-noodle', naverCategoryCode: '50013960' },
      { kind: 'section', id: '라면/면류', naverCategoryCode: '50013960' },
    ]);
  });

  it('ROC-36: 분류 목록이 비어 있으면 배너 5장·섹션 후보 5개가 모두 못 찾은 것이다', () => {
    expect(findUnresolvedHomeCategories([])).toHaveLength(10);
  });
});

describe('useHomeCategoryWarning (ROC-36)', () => {
  it('ROC-36: 못 찾은 코드가 있으면 배너·섹션 id와 naverCategoryCode를 담아 한 번 경고한다', () => {
    renderHook(() => useHomeCategoryWarning(WITHOUT_RAMEN, true));

    expect(warn).toHaveBeenCalledTimes(1);
    const message = String(warn.mock.calls[0][0]);
    expect(message).toContain('[home]');
    expect(message).toContain('banner-noodle(50013960)');
    expect(message).toContain('라면/면류(50013960)');
    expect(message).not.toContain('50000026');
  });

  it('ROC-36: 같은 분류 목록으로 다시 그려도 반복해서 경고하지 않는다(StrictMode 두 번 실행 포함)', () => {
    const { rerender } = renderHook(({ categories }) => useHomeCategoryWarning(categories, true), {
      initialProps: { categories: WITHOUT_RAMEN },
    });
    rerender({ categories: WITHOUT_RAMEN });
    rerender({ categories: WITHOUT_RAMEN });

    expect(warn).toHaveBeenCalledTimes(1);
  });

  it('ROC-36: 분류 목록이 바뀌면 다시 한 번 경고한다', () => {
    const changed: CategoryItem[] = WITHOUT_RAMEN.filter(
      (item) => item.naverCategoryCode !== '50022619',
    );
    const { rerender } = renderHook(({ categories }) => useHomeCategoryWarning(categories, true), {
      initialProps: { categories: WITHOUT_RAMEN },
    });

    rerender({ categories: changed });

    expect(warn).toHaveBeenCalledTimes(2);
    expect(String(warn.mock.calls[1][0])).toContain('banner-snack(50022619)');
  });

  it('ROC-36: 모두 찾았거나 분류를 아직 받지 못했으면(불러오는 중·오류) 경고하지 않는다', () => {
    renderHook(() => useHomeCategoryWarning(ITEMS, true));
    renderHook(() => useHomeCategoryWarning([], false));

    expect(warn).not.toHaveBeenCalled();
  });
});
