import { useState } from 'react';
import type { CompanyWorldCup, CompanyWorldCupCandidate } from '../../api/companyWorldCups';
import type { LoadError } from '../../components/shop/LoadErrorNotice';
import { Toast } from '../../components/ui';
import { ROUTES } from '../../routes/paths';
import { CompanyWorldCupCreatePanel } from './CompanyWorldCupCreatePanel';
import { CompanyWorldCupListPanel } from './CompanyWorldCupListPanel';
import { quoteTitleWithObjectParticle } from './companyWorldCupForm';
import type { CloseWorldCup, CreateWorldCup, ExistingCandidatesView } from './companyWorldCupTypes';

/** 등록 알림은 모바일 하단 탭(높이 60)에 가리지 않게 그 위로 띄운다. 데스크톱은 기본 위치(아래 48)다. */
const TOAST_PLACEMENT = 'inset-x-4 bottom-20 xl:bottom-12';

export interface CompanyWorldCupPageProps {
  /** 우리 회사 진열 중 테스트 상품 후보(전체). */
  ownCandidates?: readonly CompanyWorldCupCandidate[];
  isCandidatesLoading?: boolean;
  candidatesError?: LoadError;
  onRetryCandidates?: () => void;
  /** 기존 상품 후보(검색·분류·더 보기). 없으면 기존 상품 영역에 후보가 없는 상태로 그린다. */
  existingCandidates?: ExistingCandidatesView;
  worldCups?: readonly CompanyWorldCup[];
  isWorldCupsLoading?: boolean;
  worldCupsError?: LoadError;
  onRetryWorldCups?: () => void;
  /** 월드컵 등록. 성공하면 만들기 폼이 비워진다. */
  onCreate: CreateWorldCup;
  /** 월드컵 내리기. 확인 창에서 내리기를 눌렀을 때 부른다. */
  onClose: CloseWorldCup;
}

/**
 * 기업 상품 월드컵 만들기(FR-044, Figma 상품 월드컵 만들기 (기업) · 기본 174:4933). 왼쪽 만들기 폼, 오른쪽 등록한 월드컵 목록.
 * 데스크톱(1280 이상)은 두 패널을 나란히(왼쪽 600), 그보다 좁으면 위아래로 쌓는다. 모바일 Figma 프레임이 없어
 * 다른 기업 화면(BizAdminPage)의 모바일 여백·제목 크기·안내 숨김 방식을 따랐다.
 * 설명 문구가 "등록하면 소비자 '상품 월드컵' 목록에 보여요"인데, 등록한 월드컵은 서버가 소비자 목록에 내보낸다(ROC-291, 진행 중인 동안).
 */
export function CompanyWorldCupPage({
  ownCandidates = [],
  isCandidatesLoading = false,
  candidatesError,
  onRetryCandidates,
  existingCandidates,
  worldCups = [],
  isWorldCupsLoading = false,
  worldCupsError,
  onRetryWorldCups,
  onCreate,
  onClose,
}: CompanyWorldCupPageProps) {
  const [createdTitle, setCreatedTitle] = useState<string | undefined>();

  const handleCreate: CreateWorldCup = async (input) => {
    const outcome = await onCreate(input);
    if (outcome.status === 'created') setCreatedTitle(outcome.worldCup.title);
    return outcome;
  };

  return (
    <main
      data-screen-id={ROUTES.bizWorldCup.screenId}
      className="mx-auto flex w-full max-w-360 flex-col gap-3.5 px-4 pt-4 pb-6 xl:gap-5 xl:px-36 xl:pt-8 xl:pb-16"
    >
      <div className="flex flex-col gap-1">
        <h1 className="text-h2 text-fg xl:text-h1">{ROUTES.bizWorldCup.screenName}</h1>
        <p className="text-body-sm text-sub max-xl:hidden">
          우리 회사 상품을 넣은 월드컵을 만들어 소비자 선호를 확인해요. 등록하면 소비자 ‘상품
          월드컵’ 목록에 보여요.
        </p>
      </div>
      <div className="flex flex-col gap-3.5 xl:flex-row xl:items-start xl:gap-4">
        <CompanyWorldCupCreatePanel
          ownCandidates={ownCandidates}
          existingCandidates={existingCandidates}
          isLoading={isCandidatesLoading}
          error={candidatesError}
          onRetry={onRetryCandidates}
          onCreate={handleCreate}
        />
        <CompanyWorldCupListPanel
          worldCups={worldCups}
          isLoading={isWorldCupsLoading}
          error={worldCupsError}
          onRetry={onRetryWorldCups}
          onClose={onClose}
        />
      </div>
      <Toast
        open={createdTitle !== undefined}
        message={`${quoteTitleWithObjectParticle(createdTitle ?? '')} 등록했어요.`}
        placementClassName={TOAST_PLACEMENT}
        onClose={() => setCreatedTitle(undefined)}
      />
    </main>
  );
}
