import type { BehaviorEventType } from '../api/events';
import { getSession, sessionAuthSource } from '../auth/session';
import type { AuthSource } from '../auth/types';
import { createEventQueueStore } from './eventQueueStore';
import { createEventTracker } from './eventTracker';

/**
 * 큐 주인은 요청에 실제로 붙는 토큰의 계정이어야 한다. apiClient가 세션(session.ts)의 accessToken을 붙이므로
 * 화면용 인증 상태(AuthState, 계정 id 없음)가 아니라 같은 세션에서 소비자 id를 읽는다.
 */
function getSessionConsumerId(): string | null {
  const session = getSession();
  return session?.role === 'consumer' ? session.consumer.id : null;
}

const tracker = createEventTracker({
  getConsumerId: getSessionConsumerId,
  store: createEventQueueStore(),
});

/**
 * 행동 이벤트를 하나 기록한다(ROC-52). 화면은 이 함수만 부른다.
 * - 바로 끝나고 예외를 던지지 않는다. 기다릴 Promise도 없다.
 * - 로그인한 소비자가 아니면(비로그인·기업·운영자) 아무것도 하지 않는다.
 * - 1초 안의 이벤트를 묶어 보내고, 연결 실패·5xx·429는 최대 3회 다시 보낸 뒤 그 소비자의 임시 큐에 둔다.
 *
 * 예: trackEvent('product_view', product.id, product.price), trackEvent('cart_add', productId, price)
 */
export function trackEvent(
  eventType: BehaviorEventType,
  productId: string,
  presentedPrice: number,
): void {
  tracker.track(eventType, productId, presentedPrice);
}

function isConsumerSignedIn(source: AuthSource): boolean {
  const state = source.getSnapshot();
  return state.status === 'authenticated' && state.role === 'consumer' && !state.isSignupPending;
}

/**
 * 임시 큐를 다시 보낼 계기를 연결한다(main.tsx가 앱 시작 때 한 번 부른다). 해제 함수를 돌려준다.
 * - 소비자가 로그인 상태가 될 때(새로고침 복원·로그인): 그 소비자의 큐만 보낸다. 다른 계정 큐는 그 계정이 로그인할 때까지 둔다.
 * - 연결이 돌아올 때(online).
 * - 탭이 가려지거나 닫힐 때(visibilitychange hidden·pagehide): 묶음 대기를 건너뛰고 바로 보낸다.
 *   이벤트는 만들 때 이미 큐에 저장했으므로 응답 전에 탭이 닫혀도 잃지 않는다.
 *   navigator.sendBeacon은 Authorization 헤더를 붙일 수 없어(서버는 Bearer 토큰으로 소비자를 정함) 쓰지 않는다.
 * 새 이벤트를 보낼 때도 큐 앞쪽부터 함께 보낸다(eventTracker).
 */
export function startEventTracker(
  source: AuthSource = sessionAuthSource,
  target: Window = window,
): () => void {
  const flush = () => {
    void tracker.flush();
  };
  const handleVisibilityChange = () => {
    if (target.document.visibilityState === 'hidden') flush();
  };

  const unsubscribe = source.subscribe(() => {
    if (isConsumerSignedIn(source)) flush();
  });
  target.addEventListener('online', flush);
  target.addEventListener('pagehide', flush);
  target.document.addEventListener('visibilitychange', handleVisibilityChange);
  if (isConsumerSignedIn(source)) flush();

  return () => {
    unsubscribe();
    target.removeEventListener('online', flush);
    target.removeEventListener('pagehide', flush);
    target.document.removeEventListener('visibilitychange', handleVisibilityChange);
  };
}

/** 테스트용. 앱 전체에 하나인 전송기의 묶음 타이머·쉬는 시간·진행 중 재시도를 정리해 다음 테스트로 넘어가지 않게 한다. */
export function resetEventTrackerForTest(): void {
  tracker.reset();
}
