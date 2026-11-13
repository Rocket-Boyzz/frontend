/** 모달이 열릴 때 가장 먼저 포커스를 받을 요소에 붙이는 속성 이름. */
export const MODAL_INITIAL_FOCUS_ATTRIBUTE = 'data-modal-initial-focus';

/**
 * 모달 안 요소에 펼쳐 붙인다. 예: <Button {...MODAL_INITIAL_FOCUS_PROPS}>취소</Button>
 * 되돌리기 어려운 동작(진열 중단·승인)의 확인 모달은 첫 포커스를 닫기(X)가 아니라 취소 버튼에 둔다.
 */
export const MODAL_INITIAL_FOCUS_PROPS = { [MODAL_INITIAL_FOCUS_ATTRIBUTE]: '' } as const;
