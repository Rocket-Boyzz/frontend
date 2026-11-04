import { shopCategoryPath } from '../../components/shop/productPaths';
import type { HomeBanner } from './ConsumerHomePage';

/**
 * 홈 배너 5장(카테고리 소개). 문구는 프론트 고정값이다(API 없음).
 * 1장(간편조리식품)만 Figma(96:52)에 있고, 2~5장은 같은 형식으로 정한 임시 문구라 기획 확인 뒤 바꾼다.
 * categoryId는 장보기 분류 칩 예시 데이터(shopFixtures DEV_CATEGORIES)의 id이며, 실제 GET /categories의 id와 맞춰야 한다.
 */
export const HOME_BANNERS: readonly HomeBanner[] = [
  {
    id: 'banner-ready-meal',
    kicker: '오늘의 장보기 · 간편조리식품',
    title: '간편한 한 끼,\n더 맛있는 일상',
    description: '바쁜 하루에도 든든하게. 간편조리식품 신상을 먼저 만나 보세요.',
    actionLabel: '간편조리식품 둘러보기',
    mobileActionLabel: '둘러보기',
    to: shopCategoryPath(4),
  },
  {
    id: 'banner-noodle',
    kicker: '오늘의 장보기 · 라면/면류',
    title: '후루룩 한 그릇,\n든든한 하루',
    description: '국물부터 비빔까지. 라면/면류 신상을 먼저 만나 보세요.',
    actionLabel: '라면/면류 둘러보기',
    mobileActionLabel: '둘러보기',
    to: shopCategoryPath(1),
  },
  {
    id: 'banner-snack',
    kicker: '오늘의 장보기 · 과자/떡/베이커리',
    title: '출출한 순간,\n달콤한 한입',
    description: '간식이 당길 때 딱. 과자/떡/베이커리 신상을 먼저 만나 보세요.',
    actionLabel: '과자/떡/베이커리 둘러보기',
    mobileActionLabel: '둘러보기',
    to: shopCategoryPath(2),
  },
  {
    id: 'banner-drink',
    kicker: '오늘의 장보기 · 음료',
    title: '시원하게 한 모금,\n상쾌한 하루',
    description: '목마른 순간에도 가볍게. 음료 신상을 먼저 만나 보세요.',
    actionLabel: '음료 둘러보기',
    mobileActionLabel: '둘러보기',
    to: shopCategoryPath(3),
  },
  {
    id: 'banner-sauce',
    kicker: '오늘의 장보기 · 소스/드레싱',
    title: '한 방울의 차이,\n식탁의 완성',
    description: '요리의 마무리는 소스로. 소스/드레싱 신상을 먼저 만나 보세요.',
    actionLabel: '소스/드레싱 둘러보기',
    mobileActionLabel: '둘러보기',
    to: shopCategoryPath(5),
  },
];
