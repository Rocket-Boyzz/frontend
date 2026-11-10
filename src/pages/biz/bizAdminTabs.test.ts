import { describe, expect, it } from 'vitest';
import { bizAdminSelectionOf, bizAdminTabPath } from './bizAdminTabs';

describe('ROC-64 기업 관리자 탭 주소(상품·기간 유지)', () => {
  it('선택이 없으면 기존 탭 주소 그대로다', () => {
    expect(bizAdminTabPath('products')).toBe('/biz/admin');
    expect(bizAdminTabPath('dashboard')).toBe('/biz/admin?tab=dashboard');
    expect(bizAdminTabPath('insights')).toBe('/biz/admin?tab=insights');
  });

  it('상품·기간을 주소에 싣는다. 하나만 있어도 된다', () => {
    expect(bizAdminTabPath('dashboard', { productId: 'p-1', periodId: 'last-week' })).toBe(
      '/biz/admin?tab=dashboard&product=p-1&period=last-week',
    );
    expect(bizAdminTabPath('dashboard', { productId: 'p-1' })).toBe(
      '/biz/admin?tab=dashboard&product=p-1',
    );
    expect(bizAdminTabPath('dashboard', { periodId: 'all' })).toBe(
      '/biz/admin?tab=dashboard&period=all',
    );
  });

  it('상품 탭에는 선택을 싣지 않는다(상품 탭은 상품·기간을 쓰지 않는다)', () => {
    expect(bizAdminTabPath('products', { productId: 'p-1', periodId: 'all' })).toBe('/biz/admin');
  });

  it('주소의 특수문자는 인코딩한다', () => {
    expect(bizAdminTabPath('dashboard', { productId: 'a b&c' })).toBe(
      '/biz/admin?tab=dashboard&product=a+b%26c',
    );
  });

  it('주소 검색어에서 상품·기간을 읽는다. 없거나 빈 값이면 비운다', () => {
    expect(
      bizAdminSelectionOf(new URLSearchParams('tab=insights&product=p-1&period=last-week')),
    ).toEqual({ productId: 'p-1', periodId: 'last-week' });
    expect(bizAdminSelectionOf(new URLSearchParams('tab=insights&product=&period='))).toEqual({});
    expect(bizAdminSelectionOf(new URLSearchParams('tab=insights'))).toEqual({});
  });
});
