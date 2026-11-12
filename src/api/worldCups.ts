import type { ProductSummary } from '../components/shop/productTypes';
import { createMockWorldCupApi } from './worldCupMock';

/*
 * 상품 월드컵 소비자 데이터 접근. 공통 ADR-070(제안)이 API 계약을 정했지만 백엔드가 아직 없어(ROC-286~291),
 * ADR 2026-11-10-worldcup-mock-first대로 화면은 아래 WorldCupApi 인터페이스만 알고 지금은 목업 구현(worldCupMock)을 연결한다.
 * 실제 API로 바꿀 때 이 파일의 worldCupApi를 /api/v1 호출 구현으로 바꾸고 화면·훅은 고치지 않는다.
 *
 * 실제 API와의 대응(ADR-070):
 *   getWorldCups   GET  /world-cups
 *   getWorldCup    GET  /world-cups/{worldCupId}
 *   submitResult   POST /world-cups/{worldCupId}/results   (202 {saved, duplicates})
 *   getRanking     GET  /world-cups/{worldCupId}/ranking
 * 월드컵 화면에서는 impression을 보내지 않고, 월드컵 결과는 POST /events로 보내지 않는다.
 * 월드컵은 기업만 만들어서 소비자 응답에는 만든 쪽(organizer)이 없다.
 */

/** 목록 카드에 쓰는 월드컵 요약. */
export interface WorldCupSummary {
  id: string;
  title: string;
  /** 카드 설명. 소개를 쓰지 않았으면 빈 문자열이다. 소비자 목록 카드는 2줄 말줄임을 건다. */
  description: string;
  /** 후보 수이자 첫 라운드 이름("8강"의 8). 8강 고정이다. */
  roundSize: number;
}

/** 대결에 올라오는 후보 상품. 브랜드·회사명은 받지도 보이지도 않는다(BR-003). 상품 유형(테스트·기존) 구분도 하지 않는다. */
export type WorldCupCandidate = Pick<
  ProductSummary,
  'id' | 'name' | 'price' | 'unitLabel' | 'imageUrl'
>;

/** 진행할 월드컵. candidates는 대진 순서대로이고 앞의 두 개가 첫 경기다. 순서는 요청할 때마다 새로 섞인다. */
export interface WorldCupDetail extends WorldCupSummary {
  candidates: WorldCupCandidate[];
}

/**
 * 한 판을 결승까지 마친 결과. 우승 상품 1건만 보낸다. 대결마다 보내지 않고, 중간에 그만둔 판은 보내지 않는다.
 * id는 브라우저가 만든 uuid로, 같은 id는 서버가 한 번만 저장한다.
 */
export interface WorldCupResult {
  id: string;
  winnerProductId: string;
  /** 판을 마친 시각. ISO 8601 UTC */
  occurredAt: string;
}

/** 결과 제출 응답(202). duplicates도 이미 저장됐다는 뜻이라 성공이다. */
export interface WorldCupResultReceipt {
  saved: string[];
  duplicates: string[];
}

/** 랭킹의 한 줄. 상품에는 브랜드·회사명·상품 유형이 없다(BR-003). */
export interface WorldCupRankingItem {
  rank: number;
  product: Pick<WorldCupCandidate, 'id' | 'name' | 'imageUrl'>;
  winCount: number;
  /** 우승 횟수 / 완료된 판 수를 %로 쓴 값. 소수 첫째 자리까지다. */
  winRate: number;
}

/** 월드컵 하나의 우승 랭킹. items는 후보 8개를 모두 담는다(0회 포함). 우승 횟수 내림차순, 같으면 상품 이름 순이다. */
export interface WorldCupRanking {
  /** 완료된 판 수(우승 결과가 기록된 수). */
  completedCount: number;
  items: WorldCupRankingItem[];
}

export interface WorldCupApi {
  /** 지금 참여할 수 있는(진행 중인) 월드컵. 없으면 빈 배열. */
  getWorldCups: (signal?: AbortSignal) => Promise<WorldCupSummary[]>;
  /** 월드컵 하나와 이번 판의 후보 대진. 없거나 내린 월드컵은 404 WORLD_CUP_NOT_FOUND ApiError. */
  getWorldCup: (worldCupId: string, signal?: AbortSignal) => Promise<WorldCupDetail>;
  /** 한 판의 우승 결과 제출. 실패해도 화면 진행은 멈추지 않는다(재시도·임시 큐는 worldCupResultDelivery). */
  submitResult: (worldCupId: string, result: WorldCupResult) => Promise<WorldCupResultReceipt>;
  /** 월드컵의 우승 랭킹. 없는 월드컵은 404 WORLD_CUP_NOT_FOUND ApiError. */
  getRanking: (worldCupId: string, signal?: AbortSignal) => Promise<WorldCupRanking>;
}

/** 지금 화면이 쓰는 구현. 실제 API로 바꿀 때 이 한 줄만 바꾼다. */
export const worldCupApi: WorldCupApi = createMockWorldCupApi();
