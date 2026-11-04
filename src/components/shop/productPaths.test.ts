import { describe, expect, it } from 'vitest';
import {
  MAX_KEYWORD_LENGTH,
  parseShopSearch,
  productDetailPath,
  shopCategoryPath,
  shopSearchPath,
} from './productPaths';

describe('productPaths (ROC-191)', () => {
  it('ROC-191: 분류로 좁힌 장보기 주소는 GET /products와 같은 categoryId 쿼리를 쓴다', () => {
    expect(shopCategoryPath(4)).toBe('/shop?categoryId=4');
  });

  it('상품 상세 주소는 상품 id를 경로에 넣는다', () => {
    expect(productDetailPath('abc')).toBe('/shop/products/abc');
  });
});

describe('장보기 검색 조건 주소 (ROC-35)', () => {
  it('ROC-35: 조건이 없으면 쿼리 없는 장보기 주소다', () => {
    expect(shopSearchPath({})).toBe('/shop');
    expect(shopSearchPath({ categoryId: null, keyword: '' })).toBe('/shop');
  });

  it('ROC-35: 분류와 검색어를 GET /products와 같은 categoryId·keyword 쿼리로 만든다', () => {
    expect(shopSearchPath({ keyword: '비빔면' })).toBe(
      `/shop?keyword=${encodeURIComponent('비빔면')}`,
    );
    expect(shopSearchPath({ categoryId: 1, keyword: '마라 비빔면' })).toBe(
      `/shop?categoryId=1&keyword=${encodeURIComponent('마라')}+${encodeURIComponent('비빔면')}`,
    );
  });

  it('ROC-35: 검색어의 앞뒤 공백은 지우고 공백만 있으면 쿼리에 넣지 않는다', () => {
    expect(shopSearchPath({ keyword: '  라면 ' })).toBe(
      `/shop?keyword=${encodeURIComponent('라면')}`,
    );
    expect(shopSearchPath({ keyword: '   ' })).toBe('/shop');
  });

  it('ROC-35: 주소의 쿼리를 분류 id와 검색어로 읽는다', () => {
    const search = parseShopSearch(new URLSearchParams('categoryId=2&keyword=%EB%9D%BC%EB%A9%B4'));
    expect(search).toEqual({ categoryId: 2, keyword: '라면' });
  });

  it('ROC-35: 쿼리가 없거나 잘못되면 전체·검색어 없음으로 읽는다', () => {
    expect(parseShopSearch(new URLSearchParams(''))).toEqual({ categoryId: null, keyword: '' });
    expect(parseShopSearch(new URLSearchParams('categoryId=abc&keyword=%20%20'))).toEqual({
      categoryId: null,
      keyword: '',
    });
    expect(parseShopSearch(new URLSearchParams('categoryId=0'))).toEqual({
      categoryId: null,
      keyword: '',
    });
    expect(parseShopSearch(new URLSearchParams('categoryId=1.5'))).toEqual({
      categoryId: null,
      keyword: '',
    });
  });

  it('ROC-35: 만든 주소를 다시 읽으면 같은 조건이다', () => {
    const path = shopSearchPath({ categoryId: 7, keyword: 'a&b=c' });
    const search = parseShopSearch(new URL(path, 'http://x').searchParams);
    expect(search).toEqual({ categoryId: 7, keyword: 'a&b=c' });
  });

  it('ROC-35: 검색어는 서버 한도(50자)까지만 읽는다. 주소로 들어온 더 긴 값은 앞 50자로 자른다', () => {
    expect(MAX_KEYWORD_LENGTH).toBe(50);
    const exact = 'a'.repeat(50);
    expect(parseShopSearch(new URLSearchParams({ keyword: exact })).keyword).toBe(exact);
    expect(parseShopSearch(new URLSearchParams({ keyword: `  ${'b'.repeat(80)} ` })).keyword).toBe(
      'b'.repeat(50),
    );
  });

  it('ROC-35: 50자는 서버처럼 글자(코드 포인트) 수로 세어 이모지 한 글자를 반으로 자르지 않는다', () => {
    const keyword = '😀'.repeat(60);

    expect(parseShopSearch(new URLSearchParams({ keyword })).keyword).toBe('😀'.repeat(50));
  });

  it('ROC-35: 자른 뒤 끝에 남은 공백은 지운다', () => {
    const keyword = `${'a'.repeat(49)} bbbb`;

    expect(parseShopSearch(new URLSearchParams({ keyword })).keyword).toBe('a'.repeat(49));
  });

  it('ROC-35: 주소를 만들 때도 50자를 넘는 검색어는 자른다', () => {
    expect(shopSearchPath({ keyword: 'c'.repeat(70) })).toBe(`/shop?keyword=${'c'.repeat(50)}`);
  });
});
