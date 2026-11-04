import type { ProductDraftRevision } from './companyProductTypes';
import type { ProductCreateValues } from './productCreateForm';
import type { CategoryItem } from './productCreateTypes';

/**
 * 반려된 등록 건의 최신 수정본(GET /product-drafts/{id} latestRevision)을 작성 화면 입력칸 값으로 바꾼다(SCR-022).
 * 소분류 id에서 중분류를 찾는다. 분류 목록에 없으면(닫힌 분류 등) 두 분류 칸을 비워 다시 고르게 한다.
 * 전체 중량이 없는 수정본(단위가 생기기 전)은 칸을 비운다. 서버가 전체 중량을 필수로 받으므로 다시 입력해야 한다(backend ADR product-total-amount).
 */
export function toResubmitValues(
  revision: ProductDraftRevision,
  categories: readonly CategoryItem[],
): ProductCreateValues {
  const sub = categories.find((item) => item.depth === 3 && item.id === revision.categoryId);
  const mid =
    sub && categories.find((item) => item.depth === 2 && item.id === sub.parentCategoryId);
  return {
    name: revision.name,
    midCategoryId: sub && mid ? String(mid.id) : '',
    subCategoryId: sub && mid ? String(sub.id) : '',
    price: String(revision.price),
    keywords: revision.keywords.join(', '),
    unitLabel: revision.unitLabel,
    totalAmount: revision.totalAmount === null ? '' : String(revision.totalAmount),
    keyFeatures: revision.keyFeatures,
    description: revision.description,
  };
}
