import { unexpectedResponseError } from './apiError';
import { getJson } from './client';
import { isCount, isRecord } from './metricsGuards';
import { VIRTUAL_ORDERS_PATH, VIRTUAL_ORDERS_QUERY_KEY } from './virtualOrders';

/*
 * 마이페이지 "지킨 돈(가상 결제 누적)" 합계(공통 ADR-077 제안, Jira ROC-339·backend ROC-338).
 * 서버가 본인 가상 주문 전체의 합계를 계산해 준다. 화면은 GET /virtual-orders 목록을 더하지 않는다(목록은 20건씩 끊어 받는다).
 *
 * 계약은 아직 정해지지 않았다(backend ROC-338 시작 전). 아래는 잠정 계약이고, 정해지면 이 파일의 경로·타입·검증만 고친다.
 *   GET /virtual-orders/summary → 200 { totalAmount, orderCount }  (정수, 0 이상. 주문이 없으면 0·0)
 * 소비자만 부를 수 있다(기업·운영자 403 CONSUMER_ONLY). 상품 수는 받지도 보이지도 않는다.
 *
 * 목업(ROC-339): backend가 나오기 전 개발 서버(npm run dev)에서는 예시 값을 돌려준다(상품 월드컵·상품 등록처럼 "목업 먼저, 계약이 정해지면 구현만 바꾼다").
 * 운영 빌드와 테스트는 항상 실제 요청이다. 운영에 가짜 금액이 보이면 안 되기 때문이다(실제 요청이 실패하면 카드 안에만 오류가 보인다).
 * backend가 나오면 목업 스위치와 목업 값을 지우고 경로·타입을 계약에 맞춘다.
 */

/** 잠정 경로. 계약이 바뀌면 여기만 고친다. */
export const VIRTUAL_ORDER_SUMMARY_PATH = `${VIRTUAL_ORDERS_PATH}/summary`;

export interface VirtualOrderSummary {
  /** 본인 가상 주문 합계(원). 주문이 없으면 0. */
  totalAmount: number;
  /** 본인 가상 주문 건수. 주문이 없으면 0. */
  orderCount: number;
}

/**
 * 합계 쿼리 키. 주문 쿼리 뿌리(VIRTUAL_ORDERS_QUERY_KEY) 아래에 둬서, 가상 주문이 완료되며 뿌리를 무효화할 때
 * (바로 구매·장바구니 결제) 합계도 함께 다시 조회된다. 로그아웃하면 캐시와 함께 비운다.
 */
export const VIRTUAL_ORDER_SUMMARY_QUERY_KEY = [...VIRTUAL_ORDERS_QUERY_KEY, 'summary'] as const;

function parseVirtualOrderSummary(data: unknown, status: number): VirtualOrderSummary {
  if (!isRecord(data) || !isCount(data.totalAmount) || !isCount(data.orderCount)) {
    throw unexpectedResponseError(status);
  }
  // 서버가 더 보낸 필드는 화면이 쓰지 않으므로 버린다.
  return { totalAmount: data.totalAmount, orderCount: data.orderCount };
}

/** 실제 요청. 실패하면 ApiError를 던진다. */
function requestVirtualOrderSummary(): Promise<VirtualOrderSummary> {
  return getJson(VIRTUAL_ORDER_SUMMARY_PATH, parseVirtualOrderSummary);
}

/**
 * backend(ROC-338) 전까지 개발 서버에서만 켜는 목업 스위치. 개발 서버(__DEV_UI_PREVIEW_ENABLED__)에서만 true이고
 * 빌드에서는 항상 false다. 테스트(mode test)는 실제 요청 경로를 검증하려고 끈다.
 */
const VIRTUAL_ORDER_SUMMARY_MOCK_ENABLED =
  __DEV_UI_PREVIEW_ENABLED__ && import.meta.env.MODE !== 'test';

/** 목업 값. Figma 마이페이지 기본 프레임(933:8254)의 예시(16,900원·2건)와 같다. */
const MOCK_VIRTUAL_ORDER_SUMMARY: VirtualOrderSummary = { totalAmount: 16900, orderCount: 2 };

/** 마이페이지 지킨 돈 합계. 화면·훅은 이 함수만 안다. */
export function fetchVirtualOrderSummary(): Promise<VirtualOrderSummary> {
  if (VIRTUAL_ORDER_SUMMARY_MOCK_ENABLED) return Promise.resolve(MOCK_VIRTUAL_ORDER_SUMMARY);
  return requestVirtualOrderSummary();
}
