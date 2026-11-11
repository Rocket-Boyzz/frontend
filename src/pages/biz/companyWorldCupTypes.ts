import type { CompanyWorldCup, CreateCompanyWorldCupInput } from '../../api/companyWorldCups';
import type { LoadError } from '../../components/shop/LoadErrorNotice';

/** 월드컵 등록 결과. 실패는 폼 안에 보일 안내로 돌려준다. */
export type CreateWorldCupOutcome =
  { status: 'created'; worldCup: CompanyWorldCup } | { status: 'failed'; error: LoadError };

/** 월드컵 내리기 결과. 실패는 확인 창 안에 보일 안내로 돌려준다. */
export type CloseWorldCupOutcome = { status: 'closed' } | { status: 'failed'; error: LoadError };

export type CreateWorldCup = (input: CreateCompanyWorldCupInput) => Promise<CreateWorldCupOutcome>;
export type CloseWorldCup = (worldCupId: string) => Promise<CloseWorldCupOutcome>;
