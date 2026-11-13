import type {
  CompanyWorldCup,
  CompanyWorldCupCandidate,
  CreateCompanyWorldCupInput,
} from '../../api/companyWorldCups';
import type { LoadError } from '../../components/shop/LoadErrorNotice';
import type { ProductCategory } from '../../components/shop/productTypes';

/** 월드컵 등록 결과. 실패는 폼 안에 보일 안내로 돌려준다. */
export type CreateWorldCupOutcome =
  { status: 'created'; worldCup: CompanyWorldCup } | { status: 'failed'; error: LoadError };

/** 월드컵 내리기 결과. 실패는 확인 창 안에 보일 안내로 돌려준다. */
export type CloseWorldCupOutcome = { status: 'closed' } | { status: 'failed'; error: LoadError };

export type CreateWorldCup = (input: CreateCompanyWorldCupInput) => Promise<CreateWorldCupOutcome>;
export type CloseWorldCup = (worldCupId: string) => Promise<CloseWorldCupOutcome>;

/**
 * 기존 상품 후보 영역(검색·분류·결과)이 받는 값. 처음에는 한 쪽(20개)만 받고 "더 보기"로 이어 받는다.
 * 고른 상품은 이 목록과 따로 폼이 들고 있어, 검색·분류를 바꿔 목록이 달라져도 선택은 그대로다.
 */
export interface ExistingCandidatesView {
  /** 지금 조건으로 받은 후보(받은 쪽까지). 불러오는 중이거나 처음 쪽 조회가 실패했으면 비어 있다. */
  candidates: readonly CompanyWorldCupCandidate[];
  /** 지금 조건의 처음 쪽을 받는 중(검색·분류를 바꿔 다시 받는 때 포함). */
  isLoading: boolean;
  /** 처음 쪽 조회 실패. 있으면 결과 자리에 오류와 다시 시도를 보인다. */
  error?: LoadError;
  onRetry: () => void;
  /** 다음 쪽이 있으면 true. "더 보기"를 둔다. */
  hasMore: boolean;
  isLoadingMore: boolean;
  /** 다음 쪽 조회 실패. 받은 후보는 그대로 두고 더 보기 위에 오류를 보인다. */
  loadMoreError?: LoadError;
  onLoadMore: () => void;
  /** 검색창에 입력 중인 값(입력 지연 전). */
  keyword: string;
  onKeywordChange: (keyword: string) => void;
  /** 분류 칩(장보기와 같은 중분류). 불러오는 중이거나 실패했으면 비어 있고, 그러면 칩 줄을 두지 않는다. */
  categories: readonly ProductCategory[];
  /** 고른 분류. 전체면 null. */
  categoryId: number | null;
  onCategoryChange: (categoryId: number | null) => void;
}
