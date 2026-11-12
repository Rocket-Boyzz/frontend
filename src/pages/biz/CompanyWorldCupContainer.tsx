import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  companyWorldCupApi,
  type CompanyWorldCup,
  type CompanyWorldCupCandidate,
} from '../../api/companyWorldCups';
import { toLoadError } from '../../components/shop/loadError';
import { CompanyWorldCupPage } from './CompanyWorldCupPage';
import {
  COMPANY_WORLD_CUP_OWN_CANDIDATES_QUERY_KEY,
  COMPANY_WORLD_CUPS_QUERY_KEY,
} from './companyWorldCupQueries';
import type { CloseWorldCup, CreateWorldCup } from './companyWorldCupTypes';
import { useExistingWorldCupCandidates } from './useExistingWorldCupCandidates';

const NO_CANDIDATES: readonly CompanyWorldCupCandidate[] = [];
const NO_WORLD_CUPS: readonly CompanyWorldCup[] = [];

/**
 * 기업 상품 월드컵 만들기(FR-044, ROC-285) 연결. 후보·내 월드컵 조회와 등록·내리기는 companyWorldCupApi(/api/v1 기업 월드컵 API)로 한다.
 * - 우리 회사 상품 후보·기존 상품 후보(검색·분류·더 보기)·내 월드컵 목록은 따로 받아 한쪽이 실패해도 다른 쪽은 쓸 수 있다.
 * - 등록·내리기에 성공하면 목록을 다시 받는다. 실패는 폼·확인 창 안에 보일 안내로 돌려준다.
 * - 이미 받은 목록이 있으면 다시 받는 데 실패해도 오류 화면으로 바꾸지 않는다.
 */
export function CompanyWorldCupContainer() {
  const queryClient = useQueryClient();
  const candidatesQuery = useQuery({
    queryKey: COMPANY_WORLD_CUP_OWN_CANDIDATES_QUERY_KEY,
    queryFn: ({ signal }) => companyWorldCupApi.getOwnCandidates(signal),
  });
  const existingCandidates = useExistingWorldCupCandidates();
  const worldCupsQuery = useQuery({
    queryKey: COMPANY_WORLD_CUPS_QUERY_KEY,
    queryFn: ({ signal }) => companyWorldCupApi.getMyWorldCups(signal),
  });

  const handleCreate: CreateWorldCup = async (input) => {
    try {
      const worldCup = await companyWorldCupApi.createWorldCup(input);
      await queryClient.invalidateQueries({ queryKey: COMPANY_WORLD_CUPS_QUERY_KEY });
      return { status: 'created', worldCup };
    } catch (error) {
      return { status: 'failed', error: toLoadError(error) ?? {} };
    }
  };

  const handleClose: CloseWorldCup = async (worldCupId) => {
    try {
      await companyWorldCupApi.closeWorldCup(worldCupId);
      await queryClient.invalidateQueries({ queryKey: COMPANY_WORLD_CUPS_QUERY_KEY });
      return { status: 'closed' };
    } catch (error) {
      return { status: 'failed', error: toLoadError(error) ?? {} };
    }
  };

  return (
    <CompanyWorldCupPage
      ownCandidates={candidatesQuery.data ?? NO_CANDIDATES}
      isCandidatesLoading={candidatesQuery.isPending}
      candidatesError={candidatesQuery.data ? undefined : toLoadError(candidatesQuery.error)}
      onRetryCandidates={() => void candidatesQuery.refetch()}
      existingCandidates={existingCandidates}
      worldCups={worldCupsQuery.data ?? NO_WORLD_CUPS}
      isWorldCupsLoading={worldCupsQuery.isPending}
      worldCupsError={worldCupsQuery.data ? undefined : toLoadError(worldCupsQuery.error)}
      onRetryWorldCups={() => void worldCupsQuery.refetch()}
      onCreate={handleCreate}
      onClose={handleClose}
    />
  );
}
