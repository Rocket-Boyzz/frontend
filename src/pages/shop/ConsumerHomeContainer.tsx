import { useState } from 'react';
import { Toast } from '../../components/ui';
import { useImpressionEvents } from '../../events/useImpressionEvents';
import { ConsumerHomePage } from './ConsumerHomePage';
import { toHomeBanners } from './homeBanners';
import { WORLD_CUP_COMING_SOON_MESSAGE } from './homeMessages';
import { useHomeSections } from './useHomeSections';
import { useHomeCategoryWarning } from './useHomeCategoryWarning';
import { useShopCategories } from './useShopCategories';

/** 노출 보낸 기록의 화면 이름(ROC-76). 서버로 보내지 않고 장보기('shop')와 따로 세는 키에만 쓴다. */
const HOME_IMPRESSION_SCREEN = 'home';

/** 홈은 목록 조건이 없다(분류·검색어 고정). 바뀌지 않는 값이라 모듈 상수로 둔다. */
const HOME_IMPRESSION_CONDITION = {};

/** 불러오는 중·오류일 때 넘기는 빈 목록. 참조를 고정해 훅이 다시 돌지 않게 한다. */
const NO_PRODUCTS: readonly never[] = [];

/** 모바일 하단 탭(61px) 위로 띄운다. 데스크톱은 Toast 기본 위치(아래 48px)다. */
const TOAST_PLACEMENT = 'inset-x-4 bottom-20 xl:bottom-12';

/**
 * SCR-005 소비자 홈(ROC-191). 섹션 상품은 GET /products?categoryId=…&size=4로 받는다(useHomeSections, ROC-192).
 * 배너·섹션의 분류는 GET /categories(ROC-36)에서 네이버 분류 코드로 찾는다. 분류 목록을 불러오는 중이면 홈 자리표시, 받지 못하면 홈 오류 안내를 보인다.
 * 일부 섹션만 받지 못해도 섹션은 사라지지 않고 그 자리에 섹션 자리표시를 둔다(useHomeSections).
 * 노출(impression) 이벤트(ROC-192에서 연결, ROC-76 훅): 받아서 그려진 섹션 상품을 useImpressionEvents(screen 'home')로 센다.
 * 같은 상품이 여러 섹션에 있어도 한 화면 키라 1건이고, 불러오는 중·오류·받지 못한 섹션은 products에 없어 보내지 않는다.
 * 모바일은 섹션마다 앞의 2개만 보이지만 나머지 2개도 DOM에 그려져(CSS로만 숨김) 4개 모두 센다(공통 ADR-044 "그려진 카드").
 */
export function ConsumerHomeContainer() {
  const { sections, isLoading, error, retry, products } = useHomeSections();
  // 그려진 카드의 노출. 전체 오류·불러오는 중에는 화면이 카드를 그리지 않지만 products는 받은 섹션의 상품이라,
  // 받은 섹션이 하나라도 있으면 error가 없고 isLoading도 아니므로 products가 곧 그려진 카드다.
  useImpressionEvents({
    screen: HOME_IMPRESSION_SCREEN,
    condition: HOME_IMPRESSION_CONDITION,
    products: isLoading || error ? NO_PRODUCTS : products,
  });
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
