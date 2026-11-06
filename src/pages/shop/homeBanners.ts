import { findOpenCategoryByNaverCode } from '../../components/shop/categoryTree';
import { shopCategoryPath } from '../../components/shop/productPaths';
import type { CategoryItem } from '../biz/productCreateTypes';
import type { HomeBanner } from './ConsumerHomePage';

/** 홈 배너 한 장의 고정 내용. 이동할 분류는 id가 아니라 네이버 분류 코드로 정한다(toHomeBanners). */
export interface HomeBannerDefinition extends Omit<HomeBanner, 'to'> {
  /** 배너가 소개하는 중분류의 네이버 분류 코드. GET /categories의 naverCategoryCode와 맞춘다. */
  naverCategoryCode: string;
}

/**
 * 홈 배너 5장(카테고리 소개). 문구는 프론트 고정값이다(API 없음).
 * 분류는 실제 중분류 5개를 GET /categories의 sortOrder 순서(냉동/간편조리식품 → 스낵/과자 → 라면/면류 → 밀키트 → 아이스크림/빙수)로 둔다.
 * id는 환경마다 다를 수 있어(기존 DB는 id를 유지한다, backend 2026-11-06-category-seed) 코드로 분류를 찾는다.
 * 1장(냉동/간편조리식품)만 Figma(96:52) 문구에서 분류 이름만 바꿨고, 2~5장은 같은 형식으로 정한 임시 문구라 기획 확인 뒤 바꾼다.
 */
export const HOME_BANNER_DEFINITIONS: readonly HomeBannerDefinition[] = [
  {
    id: 'banner-frozen-meal',
    naverCategoryCode: '50000026',
    kicker: '오늘의 장보기 · 냉동/간편조리식품',
    title: '간편한 한 끼,\n더 맛있는 일상',
    description: '바쁜 하루에도 든든하게. 냉동/간편조리식품 신상을 먼저 만나 보세요.',
    actionLabel: '냉동/간편조리식품 둘러보기',
    mobileActionLabel: '둘러보기',
  },
  {
    id: 'banner-snack',
    naverCategoryCode: '50022619',
    kicker: '오늘의 장보기 · 스낵/과자',
    title: '출출한 순간,\n바삭한 한입',
    description: '간식이 당길 때 딱. 스낵/과자 신상을 먼저 만나 보세요.',
    actionLabel: '스낵/과자 둘러보기',
    mobileActionLabel: '둘러보기',
  },
  {
    id: 'banner-noodle',
    naverCategoryCode: '50013960',
    kicker: '오늘의 장보기 · 라면/면류',
    title: '후루룩 한 그릇,\n든든한 하루',
    description: '국물부터 비빔까지. 라면/면류 신상을 먼저 만나 보세요.',
    actionLabel: '라면/면류 둘러보기',
    mobileActionLabel: '둘러보기',
  },
  {
    id: 'banner-meal-kit',
    naverCategoryCode: '50014240',
    kicker: '오늘의 장보기 · 밀키트',
    title: '재료 손질 없이,\n근사한 한 상',
    description: '포장만 뜯으면 준비 끝. 밀키트 신상을 먼저 만나 보세요.',
    actionLabel: '밀키트 둘러보기',
    mobileActionLabel: '둘러보기',
  },
  {
    id: 'banner-ice-cream',
    naverCategoryCode: '50023159',
    kicker: '오늘의 장보기 · 아이스크림/빙수',
    title: '달콤하고 시원하게,\n한 입의 여유',
    description: '더위를 식히는 한 스푼. 아이스크림/빙수 신상을 먼저 만나 보세요.',
    actionLabel: '아이스크림/빙수 둘러보기',
    mobileActionLabel: '둘러보기',
  },
];

/**
 * 받은 분류 목록에서 배너마다 코드로 분류를 찾아 이동 주소를 붙인다.
 * 분류를 찾지 못한 배너(코드가 다른 환경, 준비 중 분류)는 뺀다. 빈 링크나 다른 분류로 가는 링크를 만들지 않는다.
 * 분류 목록이 아직 없으면(불러오는 중·실패) 빈 목록이다.
 */
export function toHomeBanners(categories: readonly CategoryItem[]): HomeBanner[] {
  return HOME_BANNER_DEFINITIONS.flatMap(({ naverCategoryCode, ...banner }) => {
    const category = findOpenCategoryByNaverCode(categories, naverCategoryCode);
    return category ? [{ ...banner, to: shopCategoryPath(category.id) }] : [];
  });
}
