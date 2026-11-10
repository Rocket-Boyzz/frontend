import type { ProductSummary } from '../components/shop/productTypes';
import { createMockWorldCupApi } from './worldCupMock';

/*
 * 상품 월드컵(FR-043) 데이터 접근. 백엔드 API 명세에 월드컵이 없어(범위 밖) 경로·필드는 아직 정해지지 않았다.
 * ADR 2026-11-10-worldcup-mock-first: 화면은 아래 WorldCupApi 인터페이스만 알고, 지금은 목업 구현(worldCupMock)을 연결한다.
 * 계약이 정해지면 이 파일의 worldCupApi를 실제 /api/v1 호출 구현으로 바꾸고 화면·훅은 고치지 않는다.
 * 월드컵 선택 이벤트는 계약이 정해질 때까지 POST /events로 보내지 않는다.
 */

/** 월드컵을 연 쪽. 목록 탭(운영진 제작·기업 등록)을 가른다. */
export type WorldCupOrganizer = 'operator' | 'company';

/** 목록 카드에 쓰는 월드컵 요약. */
export interface WorldCupSummary {
  id: string;
  title: string;
  /** 카드 설명 한 줄. */
  description: string;
  organizer: WorldCupOrganizer;
  /** 후보 수이자 첫 라운드 이름("8강"의 8). 2의 거듭제곱이다. */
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

/** 한 경기에서 고른 결과. 화면이 고를 때마다 한 번 제출한다. */
export interface WorldCupPick {
  worldCupId: string;
  /** 지금 라운드의 후보 수(8강이면 8, 결승이면 2). */
  roundSize: number;
  /** 라운드 안의 경기 번호(1부터). */
  matchNumber: number;
  winnerProductId: string;
  loserProductId: string;
}

export interface WorldCupApi {
  /** 지금 참여할 수 있는 월드컵. 없으면 빈 배열. */
  getWorldCups: (signal?: AbortSignal) => Promise<WorldCupSummary[]>;
  /** 월드컵 하나와 이번 판의 후보 대진. 없는 월드컵은 404 ApiError. */
  getWorldCup: (worldCupId: string, signal?: AbortSignal) => Promise<WorldCupDetail>;
  /** 한 경기의 선택 제출. 실패해도 화면 진행은 멈추지 않는다. */
  submitPick: (pick: WorldCupPick) => Promise<void>;
}

/** 지금 화면이 쓰는 구현. 실제 API로 바꿀 때 이 한 줄만 바꾼다. */
export const worldCupApi: WorldCupApi = createMockWorldCupApi();
