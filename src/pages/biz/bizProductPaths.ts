import { generatePath } from 'react-router';
import { ROUTES } from '../../routes/paths';

/** SCR-022 반려 상품 재요청 주소. productDraftId는 등록 건 id다(반려된 등록 건은 productId가 없다). */
export function bizProductEditPath(productDraftId: string): string {
  return generatePath(ROUTES.bizProductEdit.path, { productDraftId });
}
