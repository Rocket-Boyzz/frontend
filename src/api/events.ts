import { unexpectedResponseError } from './apiError';
import { createUuidV4 } from '../utils/uuid';
import { postJson } from './client';

/*
 * 행동 이벤트 API(백엔드 API 명세 §9, 공통 ADR-015·026, backend BehaviorEventController 기준).
 * 소비자만 보낼 수 있다(기업·운영자는 403 CONSUMER_ONLY). 기업·운영자 화면은 부르지 않는다.
 * 화면은 이 함수를 직접 부르지 않고 src/events/trackEvent(ROC-52: 묶음·재시도·임시 큐)를 쓴다.
 */

export const EVENTS_PATH = '/events';

/**
 * 브라우저가 보내는 이벤트 종류. virtual_purchase는 서버가 가상 주문에서 직접 기록하므로(ADR-028) 보내지 않는다.
 * impression은 목록에 그려진 상품 카드(ROC-76, 장보기에서 보냄. 홈은 ROC-192 뒤), cart_add는 ROC-38이 쓴다.
 */
export type BehaviorEventType = 'impression' | 'product_view' | 'cart_add';

/** 브라우저가 채우는 필드만 둔다. consumerId·ageGroup·gender·categoryId·receivedAt은 서버가 채운다. */
export interface BehaviorEvent {
  /** 브라우저가 만든 uuid v4. 서버는 이 값으로 중복을 거른다. */
  id: string;
  eventType: BehaviorEventType;
  productId: string;
  /** 화면에 보여 준 가격(원 단위 정수). 상세 응답의 price를 그대로 쓴다. */
  presentedPrice: number;
  /** 브라우저 발생 시각. 시간대가 있는 ISO 8601(UTC, Z). */
  occurredAt: string;
}

export interface EventBatchResponse {
  /** 저장한 이벤트 id. */
  saved: string[];
  /** 이미 저장돼 있던 이벤트 id. 다시 보낸 경우로, 성공으로 본다(ADR-026). */
  duplicates: string[];
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

function isStringArray(value: unknown): value is string[] {
  return Array.isArray(value) && value.every((item) => typeof item === 'string');
}

function parseEventBatchResponse(data: unknown, status: number): EventBatchResponse {
  if (!isRecord(data) || !isStringArray(data.saved) || !isStringArray(data.duplicates)) {
    throw unexpectedResponseError(status);
  }
  return { saved: data.saved, duplicates: data.duplicates };
}

/** 지금 일어난 행동 이벤트 하나를 만든다. id와 발생 시각을 브라우저가 채운다. */
export function createBehaviorEvent(
  eventType: BehaviorEventType,
  productId: string,
  presentedPrice: number,
): BehaviorEvent {
  return {
    id: createUuidV4(),
    eventType,
    productId,
    presentedPrice,
    occurredAt: new Date().toISOString(),
  };
}

/** 행동 이벤트를 배열로 보낸다(202 Accepted). 400 INVALID_EVENT, 403 CONSUMER_ONLY. */
export function sendBehaviorEvents(events: readonly BehaviorEvent[]): Promise<EventBatchResponse> {
  return postJson(EVENTS_PATH, { events }, parseEventBatchResponse);
}
