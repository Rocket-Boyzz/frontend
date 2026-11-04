import { toApiError } from './apiError';
import { createIdempotencyKey, isResponseLost } from './idempotency';
import { type SubmittedProductReview, submitProductDraft } from './productDrafts';

const SUBMIT_KEY_PREFIX = 'submit';

export interface SubmitAttempts {
  /**
   * 진열 요청을 보낸다. 등록 건마다 시도 중인 키를 기억해 아래 규칙으로 고른다.
   * - 새 시도(처음, 성공 뒤, 업무 오류 뒤)는 새 키를 만든다.
   * - 응답을 받지 못해 결과를 모를 때(연결 실패·시간 초과·502·503·504)만 같은 키를 남겨,
   *   다시 보내면 서버가 처음 요청의 결과를 돌려준다(중복 심사를 만들지 않는다).
   * 반려 뒤 재요청도 이 함수를 쓴다. 반려된 수정본을 고쳐 새로 저장한 뒤 보내야 하고, 그대로면 409 CONFLICT다.
   * 이전 요청이 성공했으면 키를 버리므로 재요청은 언제나 새 키다(반려된 첫 요청의 키를 쓰면 처음 응답만 재생된다).
   */
  submit(productDraftId: string): Promise<SubmittedProductReview>;
  /**
   * 그 등록 건의 키를 버린다. 새 수정본을 저장했을 때 부른다.
   * 응답을 못 받은 키를 남겨 두면, 그 사이 고친 내용이 아니라 처음 요청의 결과가 재생될 수 있다.
   */
  reset(productDraftId: string): void;
}

/** 진열 요청 Idempotency-Key를 등록 건별로 관리한다. 키는 메모리에만 둔다(새로고침하면 새 시도다). */
export function createSubmitAttempts(): SubmitAttempts {
  const pendingKeys = new Map<string, string>();

  return {
    async submit(productDraftId) {
      const key = pendingKeys.get(productDraftId) ?? createIdempotencyKey(SUBMIT_KEY_PREFIX);
      try {
        const submitted = await submitProductDraft(productDraftId, key);
        pendingKeys.delete(productDraftId);
        return submitted;
      } catch (error) {
        if (isResponseLost(toApiError(error))) pendingKeys.set(productDraftId, key);
        else pendingKeys.delete(productDraftId);
        throw error;
      }
    },
    reset(productDraftId) {
      pendingKeys.delete(productDraftId);
    },
  };
}
