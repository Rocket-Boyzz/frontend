import { generatePath } from 'react-router';
import { ROUTES } from '../../routes/paths';

/** SCR-026 진열 요청 상세 주소. requestId는 API의 productReviewId다. */
export function adminRequestPath(productReviewId: string): string {
  return generatePath(ROUTES.adminRequest.path, { requestId: productReviewId });
}
