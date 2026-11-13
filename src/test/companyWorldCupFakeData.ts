import type { CompanyWorldCup, CompanyWorldCupCandidate } from '../api/companyWorldCups';

/*
 * 기업 상품 월드컵 가짜 데이터(ADR 2026-11-10-worldcup-mock-first, ROC-291에서 src/test로 옮김). companyWorldCupFake.ts만 쓴다.
 * 상품 이름·월드컵 항목은 Figma 상품 월드컵 만들기(기업) 174:4933·랭킹 보기 721:5736의 예시 값이다.
 * 상품 id는 목 값이라 실제 백엔드 상품 id와 다를 수 있다.
 */

/** 우리 회사(가짜 기업) 진열 중 테스트 상품. */
export const FAKE_OWN_CANDIDATES: readonly CompanyWorldCupCandidate[] = [
  { id: 'c3000000-0000-4000-8000-000000000001', name: '불향 마라 비빔면', kind: 'own' },
  { id: 'c3000000-0000-4000-8000-000000000002', name: '마라 두부면 볶음', kind: 'own' },
  { id: 'c3000000-0000-4000-8000-000000000003', name: '들깨 칼국수 컵', kind: 'own' },
  { id: 'c3000000-0000-4000-8000-000000000004', name: '버섯 크림 리조또', kind: 'own' },
];

/** 진열 중 기존 상품(우리 회사 상품을 뺀 장보기 상품). */
export const FAKE_EXISTING_CANDIDATES: readonly CompanyWorldCupCandidate[] = [
  { id: 'c3000000-0000-4000-8000-000000000011', name: '얼큰라면 멀티팩', kind: 'existing' },
  { id: 'c3000000-0000-4000-8000-000000000012', name: '버터꿀 감자칩', kind: 'existing' },
  { id: 'c3000000-0000-4000-8000-000000000013', name: '짜장 비빔면', kind: 'existing' },
  { id: 'c3000000-0000-4000-8000-000000000014', name: '진한 사골곰탕면', kind: 'existing' },
  { id: 'c3000000-0000-4000-8000-000000000015', name: '해물 짬뽕면', kind: 'existing' },
  { id: 'c3000000-0000-4000-8000-000000000016', name: '매콤 우동 컵', kind: 'existing' },
  { id: 'c3000000-0000-4000-8000-000000000017', name: '떡갈비 냉동 김밥', kind: 'existing' },
  { id: 'c3000000-0000-4000-8000-000000000018', name: '참치마요 컵밥', kind: 'existing' },
  { id: 'c3000000-0000-4000-8000-000000000019', name: '치즈 불닭 볶음밥', kind: 'existing' },
  { id: 'c3000000-0000-4000-8000-000000000020', name: '새우 야채죽', kind: 'existing' },
  { id: 'c3000000-0000-4000-8000-000000000021', name: '버터풍미 오징어채', kind: 'existing' },
  { id: 'c3000000-0000-4000-8000-000000000022', name: '콜라향 제로 탄산수', kind: 'existing' },
];

/** 처음 등록돼 있는 월드컵과 그 후보·우승 횟수. */
export interface FakeCompanyWorldCupSeed {
  worldCup: CompanyWorldCup;
  /** 후보 상품 id 8개. */
  candidateIds: readonly string[];
  /** 후보별 우승 횟수. candidateIds와 같은 순서이고, 합이 completedCount다. */
  winCounts: readonly number[];
}

/** Figma 174:4994의 항목(10.25 등록 · 8강 · 진행 중)과 랭킹 보기 721:5736의 우승 횟수 예시(96판)다. */
export const FAKE_COMPANY_WORLD_CUP_SEEDS: readonly FakeCompanyWorldCupSeed[] = [
  {
    worldCup: {
      id: 'd4000000-0000-4000-8000-000000000001',
      title: '가온식품 라면 8강',
      description: '가온식품 신상 면 요리와 인기 라면이 맞붙어요.',
      roundSize: 8,
      status: 'open',
      createdAt: '2026-10-25T01:00:00Z',
      closedAt: null,
      completedCount: 96,
    },
    candidateIds: [
      'c3000000-0000-4000-8000-000000000001',
      'c3000000-0000-4000-8000-000000000002',
      'c3000000-0000-4000-8000-000000000011',
      'c3000000-0000-4000-8000-000000000012',
      'c3000000-0000-4000-8000-000000000013',
      'c3000000-0000-4000-8000-000000000014',
      'c3000000-0000-4000-8000-000000000015',
      'c3000000-0000-4000-8000-000000000016',
    ],
    winCounts: [24, 16, 19, 5, 15, 10, 7, 0],
  },
];
