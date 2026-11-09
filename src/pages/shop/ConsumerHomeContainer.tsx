import { useState } from 'react';
import { Toast } from '../../components/ui';
import { ConsumerHomePage } from './ConsumerHomePage';
import { toHomeBanners } from './homeBanners';
import { WORLD_CUP_COMING_SOON_MESSAGE } from './homeMessages';
import { useHomeSections } from './useHomeSections';
import { useHomeCategoryWarning } from './useHomeCategoryWarning';
import { useShopCategories } from './useShopCategories';

/** 모바일 하단 탭(61px) 위로 띄운다. 데스크톱은 Toast 기본 위치(아래 48px)다. */
const TOAST_PLACEMENT = 'inset-x-4 bottom-20 xl:bottom-12';

/**
 * SCR-005 소비자 홈(ROC-191). 상품은 목 데이터로 채운다(useHomeSections, API 연동은 ROC-192).
 * 배너·섹션의 분류는 GET /categories(ROC-36)에서 네이버 분류 코드로 찾는다. 분류 목록을 불러오는 중이면 홈 자리표시, 받지 못하면 홈 오류 안내를 보인다.
 * 노출(impression) 이벤트는 아직 보내지 않는다. 상품이 목 데이터라 가짜 상품 id로 이벤트가 나가면 안 되므로,
 * ROC-192에서 실제 상품으로 바꾼 뒤 이 훅(useImpressionEvents, screen 'home')을 붙인다(ROC-76).
 */
export function ConsumerHomeContainer() {
  const { sections, isLoading, error, retry } = useHomeSections();
  // 같은 조회(분류 목록 캐시)를 쓴다. 불러오는 중·오류는 useHomeSections가 함께 알려 주므로 목록만 받는다.
  const {
    categories,
    isLoading: isCategoriesLoading,
    error: categoriesError,
  } = useShopCategories();
  useHomeCategoryWarning(categories, !isCategoriesLoading && !categoriesError);
  const [isWorldCupNoticeOpen, setIsWorldCupNoticeOpen] = useState(false);

  return (
    <>
      <ConsumerHomePage
        banners={toHomeBanners(categories)}
        sections={sections}
        isLoading={isLoading}
        error={error}
        onRetry={retry}
        onJoinWorldCup={() => setIsWorldCupNoticeOpen(true)}
      />
      <Toast
        open={isWorldCupNoticeOpen}
        message={WORLD_CUP_COMING_SOON_MESSAGE}
        showIcon={false}
        placementClassName={TOAST_PLACEMENT}
        onClose={() => setIsWorldCupNoticeOpen(false)}
      />
    </>
  );
}
