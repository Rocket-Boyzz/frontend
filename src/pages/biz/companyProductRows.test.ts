import { describe, expect, it } from 'vitest';
import {
  countCompanyProducts,
  joinCompanyProductRows,
  rowActions,
  statusNoteOf,
} from './companyProductRows';
import type {
  CompanyProductListItem,
  CompanyProductRow,
  ProductDraftListItem,
  ProductDraftReview,
} from './companyProductTypes';

function draft(overrides: Partial<ProductDraftListItem> = {}): ProductDraftListItem {
  return {
    id: 'draft-1',
    entryPath: 'direct',
    status: 'pending',
    name: '매콤 닭가슴살 컵밥',
    price: 3900,
    productId: null,
    updatedAt: '2026-10-27T01:00:00Z',
    ...overrides,
  };
}

function product(overrides: Partial<CompanyProductListItem> = {}): CompanyProductListItem {
  return {
    id: 'product-1',
    name: '버터풍미 오징어채',
    price: 4900,
    status: 'listed',
    listedAt: '2026-10-24T01:00:00Z',
    hiddenAt: null,
    categoryPath: '가공식품 > 과자/떡/베이커리 > 스낵',
    mainImageUrl: null,
    productDraftId: 'draft-3',
    ...overrides,
  };
}

function review(overrides: Partial<ProductDraftReview> = {}): ProductDraftReview {
  return {
    id: 'review-1',
    status: 'pending',
    reason: null,
    submittedAt: '2026-10-27T01:00:00Z',
    reviewedAt: null,
    ...overrides,
  };
}

function row(overrides: Partial<CompanyProductRow> = {}): CompanyProductRow {
  return {
    draftId: 'draft-1',
    name: '상품',
    price: 1000,
    categoryPath: null,
    status: 'pending',
    requestedAt: '2026-10-27T01:00:00Z',
    rejectionReason: null,
    productId: null,
    display: null,
    listedAt: null,
    hiddenAt: null,
    ...overrides,
  };
}

describe('ROC-47 등록 건과 진열 상품을 한 줄로 잇는다', () => {
  it('승인된 등록 건은 진열 상품의 진열 상태·진열일·분류를 붙인다', () => {
    const rows = joinCompanyProductRows({
      drafts: [draft({ id: 'draft-3', status: 'approved', productId: 'product-1' })],
      products: [product()],
      latestReviews: {},
    });

    expect(rows[0]).toMatchObject({
      draftId: 'draft-3',
      productId: 'product-1',
      display: 'listed',
      listedAt: '2026-10-24T01:00:00Z',
      hiddenAt: null,
      categoryPath: '가공식품 > 과자/떡/베이커리 > 스낵',
    });
  });

  it('내린 상품은 hidden과 내린 시각을 붙인다', () => {
    const rows = joinCompanyProductRows({
      drafts: [draft({ id: 'draft-3', status: 'approved', productId: 'product-1' })],
      products: [product({ status: 'hidden', hiddenAt: '2026-11-02T03:00:00Z' })],
      latestReviews: {},
    });

    expect(rows[0]).toMatchObject({ display: 'hidden', hiddenAt: '2026-11-02T03:00:00Z' });
  });

  it('승인되지 않은 등록 건은 진열 전이라 진열 상태가 없다', () => {
    const rows = joinCompanyProductRows({
      drafts: [draft({ status: 'rejected' })],
      products: [],
      latestReviews: {},
    });

    expect(rows[0].display).toBeNull();
    expect(rows[0].productId).toBeNull();
  });

  it('승인됐는데 진열 상품 목록에 없으면 진열 상태를 모른다(null)', () => {
    const rows = joinCompanyProductRows({
      drafts: [draft({ status: 'approved', productId: 'product-9' })],
      products: [],
      latestReviews: {},
    });

    expect(rows[0]).toMatchObject({ display: null, productId: 'product-9' });
  });

  it('최신 심사에서 요청일과 반려 사유를 가져오고, 심사가 없으면 수정 시각을 요청일로 본다', () => {
    const rows = joinCompanyProductRows({
      drafts: [
        draft({ id: 'draft-a', status: 'rejected' }),
        draft({ id: 'draft-b', status: 'pending' }),
        draft({ id: 'draft-c', status: 'draft' }),
      ],
      products: [],
      latestReviews: {
        'draft-a': review({
          status: 'rejected',
          reason: '소개문에 실제 상표명이 포함돼 있어요.',
          submittedAt: '2026-10-26T01:00:00Z',
          reviewedAt: '2026-10-26T05:00:00Z',
        }),
      },
    });

    expect(rows[0]).toMatchObject({
      requestedAt: '2026-10-26T01:00:00Z',
      rejectionReason: '소개문에 실제 상표명이 포함돼 있어요.',
    });
    expect(rows[1]).toMatchObject({ requestedAt: '2026-10-27T01:00:00Z', rejectionReason: null });
    // 요청 전에는 요청일이 없다.
    expect(rows[2].requestedAt).toBeNull();
  });

  it('반려가 아니면 심사에 사유가 있어도 반려 사유로 보이지 않는다', () => {
    const rows = joinCompanyProductRows({
      drafts: [draft({ status: 'pending' })],
      products: [],
      latestReviews: { 'draft-1': review({ status: 'rejected', reason: '이전 반려 사유' }) },
    });

    expect(rows[0].rejectionReason).toBeNull();
  });

  it('상품명이 없는 등록 건은 이름 없음 문구로 보인다', () => {
    const rows = joinCompanyProductRows({
      drafts: [draft({ status: 'draft', name: null, price: null })],
      products: [],
      latestReviews: {},
    });

    expect(rows[0]).toMatchObject({ name: '이름 없는 상품', price: null });
  });
});

describe('ROC-47 상태별 건수', () => {
  it('요청 상태별 건수와 진열 중인 상품 수를 센다. 내린 상품은 진열 중에 세지 않는다', () => {
    const counts = countCompanyProducts([
      row({ status: 'pending' }),
      row({ status: 'pending' }),
      row({ status: 'rejected' }),
      row({ status: 'draft' }),
      row({ status: 'approved', display: 'listed' }),
      row({ status: 'approved', display: 'hidden' }),
    ]);

    expect(counts).toEqual({ pending: 2, listed: 1, rejected: 1, draft: 1 });
  });
});

describe('ROC-47 상태별로 허용된 버튼(BR-018)', () => {
  it.each<[string, Partial<CompanyProductRow>, string[]]>([
    ['요청 전은 이어서 작성', { status: 'draft' }, ['continue']],
    ['승인 대기는 할 수 있는 행동이 없다', { status: 'pending' }, []],
    ['반려는 수정·재요청', { status: 'rejected' }, ['resubmit']],
    [
      '진열 중은 진열 중단과 대시보드이고 수정은 없다',
      { status: 'approved', display: 'listed' },
      ['hide', 'dashboard'],
    ],
    [
      '내린 상품은 대시보드만 있다(다시 진열하는 경로가 없다)',
      { status: 'approved', display: 'hidden' },
      ['dashboard'],
    ],
    ['진열 상태를 모르는 승인 건은 행동이 없다', { status: 'approved', display: null }, []],
  ])('%s', (_name, overrides, expected) => {
    expect(rowActions(row(overrides))).toEqual(expected);
  });
});

describe('ROC-47 진열 상태 옆 안내 문구', () => {
  it.each<[string, Partial<CompanyProductRow>, string]>([
    ['요청 전', { status: 'draft' }, '임시 저장 · 진열 요청 전'],
    ['승인 대기', { status: 'pending' }, '운영자 검토 중'],
    [
      '반려',
      { status: 'rejected', rejectionReason: '소개문에 실제 상표명이 포함돼 있어요.' },
      '반려 사유: 소개문에 실제 상표명이 포함돼 있어요.',
    ],
    [
      '진열 중',
      { status: 'approved', display: 'listed', listedAt: '2026-10-24T01:00:00Z' },
      '2026.10.24 진열 시작 · 반응 수집 중',
    ],
    [
      '진열 중단',
      {
        status: 'approved',
        display: 'hidden',
        listedAt: '2026-10-24T01:00:00Z',
        hiddenAt: '2026-11-02T03:00:00Z',
      },
      '2026.11.02 진열 중단 · 모은 반응은 대시보드에서 볼 수 있어요',
    ],
  ])('%s', (_name, overrides, expected) => {
    expect(statusNoteOf(row(overrides))).toBe(expected);
  });

  it('반려 사유가 비어 있으면 사유 문구 없이 반려만 알린다', () => {
    expect(statusNoteOf(row({ status: 'rejected', rejectionReason: null }))).toBe(
      '반려된 요청이에요. 사유를 확인하고 고쳐 주세요.',
    );
  });
});
