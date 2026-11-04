import { useState } from 'react';
import { Toast } from '../../components/ui';
import { ConsumerHomePage } from './ConsumerHomePage';
import { HOME_BANNERS } from './homeBanners';
import { WORLD_CUP_COMING_SOON_MESSAGE } from './homeMessages';
import { useHomeSections } from './useHomeSections';

/** 모바일 하단 탭(61px) 위로 띄운다. 데스크톱은 Toast 기본 위치(아래 48px)다. */
const TOAST_PLACEMENT = 'inset-x-4 bottom-20 xl:bottom-12';

/**
 * SCR-005 소비자 홈(ROC-191). 상품은 목 데이터로 채운다(useHomeSections, API 연동은 ROC-192).
 * 노출(impression) 이벤트는 ROC-76에서 붙인다. 이 화면은 이벤트를 보내지 않는다.
 */
export function ConsumerHomeContainer() {
  const { sections, isLoading, error, retry } = useHomeSections();
  const [isWorldCupNoticeOpen, setIsWorldCupNoticeOpen] = useState(false);

  return (
    <>
      <ConsumerHomePage
        banners={HOME_BANNERS}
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
