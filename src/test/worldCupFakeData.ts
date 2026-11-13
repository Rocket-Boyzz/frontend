import type { WorldCupCandidate, WorldCupCoverProduct, WorldCupSummary } from '../api/worldCups';

/*
 * 상품 월드컵 가짜 데이터(ADR 2026-11-10-worldcup-mock-first, ROC-291에서 src/test로 옮김). worldCupFake.ts만 쓴다.
 * 후보 상품 id는 목 값이라 실제 백엔드 상품 id와 다를 수 있다. 실제 앱은 서버가 주는 상품 id를 쓴다.
 * 후보 이미지는 Figma에서 이미지 자리라 비워 둔다. 목록 카드의 대표 상품(coverProducts)만 화면 테스트가 이미지를 볼 수 있게 예시 주소를 둔다(ROC-324).
 */

/** 목 월드컵의 후보 수. */
export const FAKE_WORLD_CUP_SIZE = 8;

function candidate(id: string, name: string, unitLabel: string, price: number): WorldCupCandidate {
  return { id, name, price, unitLabel, imageUrl: '' };
}

/** 후보로 쓰는 상품 11개. 월드컵마다 이 중 다른 8개를 고른다. */
export const FAKE_CANDIDATES: readonly WorldCupCandidate[] = [
  candidate('0b5f9a52-1d6e-4c1a-9a51-5f0d2f3c7a06', '떡갈비 냉동 김밥', '230g', 3900),
  candidate('0b5f9a52-1d6e-4c1a-9a51-5f0d2f3c7a11', '참치마요 컵밥', '250g', 3300),
  candidate('0b5f9a52-1d6e-4c1a-9a51-5f0d2f3c7a12', '치즈 불닭 볶음밥', '210g×2', 5900),
  candidate('0b5f9a52-1d6e-4c1a-9a51-5f0d2f3c7a13', '새우 야채죽', '280g', 3500),
  candidate('0b5f9a52-1d6e-4c1a-9a51-5f0d2f3c7a02', '불향 마라 비빔면', '130g×4', 4900),
  candidate('0b5f9a52-1d6e-4c1a-9a51-5f0d2f3c7a03', '얼큰라면 멀티팩', '120g×5', 4480),
  candidate('0b5f9a52-1d6e-4c1a-9a51-5f0d2f3c7a07', '짜장 비빔면', '140g×4', 5280),
  candidate('0b5f9a52-1d6e-4c1a-9a51-5f0d2f3c7a09', '진한 사골곰탕면', '110g×4', 4980),
  candidate('0b5f9a52-1d6e-4c1a-9a51-5f0d2f3c7a01', '버터풍미 오징어채', '200g', 4900),
  candidate('0b5f9a52-1d6e-4c1a-9a51-5f0d2f3c7a05', '버터꿀 감자칩', '60g', 1700),
  candidate('0b5f9a52-1d6e-4c1a-9a51-5f0d2f3c7a04', '콜라향 제로 탄산수', '500ml', 1500),
];

/** 목록 카드 대표 상품. 후보 상품 중 하나의 id·이름에 예시 이미지 주소를 붙인다(실제 서버는 월드컵 id로 고른 2개를 같은 순서로 준다). */
function coverProduct(index: number): WorldCupCoverProduct {
  const { id, name } = FAKE_CANDIDATES[index];
  return { id, name, imageUrl: `https://cdn.test/product-images/${id}.png` };
}

export interface FakeWorldCup {
  summary: WorldCupSummary;
  /** 목록 응답 항목의 대표 상품. 순서가 곧 카드의 왼쪽·오른쪽이다. 대진 조회 응답에는 없다. */
  coverProducts: readonly WorldCupCoverProduct[];
  /** FAKE_CANDIDATES에서 고른 후보의 위치. */
  candidateIndexes: readonly number[];
  /** 처음부터 쌓여 있는 우승 횟수. candidateIndexes와 같은 순서이고, 합이 완료된 판 수다. */
  seedWinCounts: readonly number[];
}

export const FAKE_WORLD_CUPS: readonly FakeWorldCup[] = [
  {
    summary: {
      id: 'a2f4c7d0-3b1e-4f6a-9c85-7e0d1b2c3a01',
      title: '상품 월드컵 8강',
      description: '여러 상품이 둘씩 맞붙어요.',
      roundSize: FAKE_WORLD_CUP_SIZE,
    },
    coverProducts: [coverProduct(0), coverProduct(4)],
    candidateIndexes: [0, 4, 8, 10, 1, 5, 9, 6],
    // 24판. Figma 상품 월드컵 · 결과 (우승 · 랭킹) 719:4017의 예시 값이다.
    seedWinCounts: [5, 4, 0, 7, 0, 3, 2, 3],
  },
  {
    summary: {
      id: 'a2f4c7d0-3b1e-4f6a-9c85-7e0d1b2c3a02',
      title: '겨울 간식 8강',
      description: '따끈한 간식 상품이 둘씩 맞붙어요.',
      roundSize: FAKE_WORLD_CUP_SIZE,
    },
    coverProducts: [coverProduct(3), coverProduct(7)],
    candidateIndexes: [3, 7, 2, 9, 5, 1, 0, 8],
    seedWinCounts: [6, 4, 3, 2, 2, 1, 1, 0],
  },
  {
    summary: {
      id: 'a2f4c7d0-3b1e-4f6a-9c85-7e0d1b2c3a03',
      title: '면 요리 8강',
      description: '면 요리 상품이 둘씩 맞붙어요.',
      roundSize: FAKE_WORLD_CUP_SIZE,
    },
    coverProducts: [coverProduct(4), coverProduct(5)],
    candidateIndexes: [4, 5, 6, 7, 2, 1, 3, 0],
    // 아직 한 판도 끝나지 않은 월드컵. 랭킹은 후보 8개를 0회로 모두 보인다.
    seedWinCounts: [0, 0, 0, 0, 0, 0, 0, 0],
  },
];
