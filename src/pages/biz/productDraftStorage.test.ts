import { afterEach, describe, expect, it, vi } from 'vitest';
import { clearSession, signIn } from '../../auth/session';
import { registerSignInCleanup } from '../../auth/signInCleanup';
import { registerSignOutCleanup } from '../../auth/signOutCleanup';
import { EMPTY_PRODUCT_CREATE_VALUES, type ProductCreateValues } from './productCreateForm';
import {
  clearProductDraft,
  loadProductDraft,
  PRODUCT_DRAFT_STORAGE_KEY,
  saveProductDraft,
} from './productDraftStorage';

afterEach(() => {
  window.localStorage.clear();
  vi.restoreAllMocks();
});

const VALUES: ProductCreateValues = {
  name: '버터풍미 오징어채',
  midCategoryId: '10',
  subCategoryId: '101',
  price: '4,900',
  keywords: '오징어채, 버터',
  unitLabel: '200g · 1개',
  totalAmount: '200',
  keyFeatures: '버터 풍미',
  description: '고소한 오징어채.',
};

const COMPANY_SESSION = {
  role: 'company',
  accessToken: 'a',
  company: { id: 'c-1', name: '가온식품', maskedBizRegNo: '123-45-*****' },
} as const;

describe('ROC-44 SCR-019 임시 저장(브라우저, 서버에 두지 않음 ADR-005)', () => {
  it('입력값(전체 중량 포함)과 저장 시각을 naeil.biz.productDraft 키에 담고 그대로 읽는다', () => {
    const savedAt = saveProductDraft(VALUES, () => new Date('2026-11-03T05:32:00Z'));

    expect(savedAt).toBe('2026-11-03T05:32:00.000Z');
    expect(PRODUCT_DRAFT_STORAGE_KEY).toBe('naeil.biz.productDraft');
    expect(loadProductDraft()).toEqual({ values: VALUES, savedAt: '2026-11-03T05:32:00.000Z' });
  });

  it('이미지 같은 입력값 밖의 정보는 담지 않는다', () => {
    saveProductDraft({ ...VALUES, image: 'blob:x' } as ProductCreateValues);

    const stored = JSON.parse(window.localStorage.getItem(PRODUCT_DRAFT_STORAGE_KEY) ?? '{}');
    expect(Object.keys(stored).sort()).toEqual(['savedAt', 'values']);
    expect(Object.keys(stored.values).sort()).toEqual(
      Object.keys(EMPTY_PRODUCT_CREATE_VALUES).sort(),
    );
  });

  it('새로 저장하면 이전 임시 저장을 덮어쓴다', () => {
    saveProductDraft(VALUES);
    saveProductDraft({ ...VALUES, name: '다른 상품' });

    expect(loadProductDraft()?.values.name).toBe('다른 상품');
  });

  it('저장한 적이 없으면 null이다', () => {
    expect(loadProductDraft()).toBeNull();
  });

  it('모르는 칸·문자열이 아닌 값은 버리고, 전체 중량이 없던 옛 값은 빈 칸으로 채운다', () => {
    window.localStorage.setItem(
      PRODUCT_DRAFT_STORAGE_KEY,
      JSON.stringify({
        values: { name: '오징어채', price: 4900, image: 'x' },
        savedAt: '2026-11-03T05:32:00.000Z',
      }),
    );

    expect(loadProductDraft()?.values).toEqual({
      ...EMPTY_PRODUCT_CREATE_VALUES,
      name: '오징어채',
    });
  });

  it('깨진 JSON이거나 저장 시각이 없으면 없는 것으로 본다', () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    window.localStorage.setItem(PRODUCT_DRAFT_STORAGE_KEY, '{깨짐');
    expect(loadProductDraft()).toBeNull();

    window.localStorage.setItem(PRODUCT_DRAFT_STORAGE_KEY, JSON.stringify({ values: VALUES }));
    expect(loadProductDraft()).toBeNull();
  });

  it('브라우저 저장에 실패하면 null을 돌려주고 경고만 남긴다(저장 안내를 띄우지 않는다)', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});

    const savedAt = saveProductDraft(VALUES, undefined, () => {
      throw new Error('quota');
    });

    expect(savedAt).toBeNull();
    expect(warn).toHaveBeenCalled();
  });

  it('지우면 이 키만 사라지고 다른 저장 값은 남는다', () => {
    saveProductDraft(VALUES);
    window.localStorage.setItem('naeil.biz.ideaDraft', 'keep');

    clearProductDraft();

    expect(loadProductDraft()).toBeNull();
    expect(window.localStorage.getItem('naeil.biz.ideaDraft')).toBe('keep');
  });
});

describe('ROC-44 로그아웃·세션 만료·새 로그인 때 임시 저장을 지운다', () => {
  it('로그아웃 정리에 등록하면 로그아웃과 세션 만료 때 지워진다', () => {
    const unregister = registerSignOutCleanup(clearProductDraft);
    signIn(COMPANY_SESSION);
    saveProductDraft(VALUES);

    clearSession({ role: 'company', reason: 'logout' });
    expect(loadProductDraft()).toBeNull();

    signIn(COMPANY_SESSION);
    saveProductDraft(VALUES);
    clearSession({ role: 'company', reason: 'expired' });
    expect(loadProductDraft()).toBeNull();
    unregister();
  });

  it('로그인 정리에 등록하면 새 로그인 때 지워진다(같은 계정이어도)', () => {
    const unregister = registerSignInCleanup(clearProductDraft);
    saveProductDraft(VALUES);

    signIn(COMPANY_SESSION);

    expect(loadProductDraft()).toBeNull();
    unregister();
    clearSession();
  });
});

describe('ROC-306 임시 저장과 함께 두는 대표 이미지 생성 그룹 id', () => {
  const GROUP_ID = '3f2b6c1e-0000-4000-8000-000000000001';

  it('그룹 id를 함께 담고 그대로 읽는다', () => {
    saveProductDraft(VALUES, () => new Date('2026-11-12T01:00:00Z'), undefined, GROUP_ID);

    expect(loadProductDraft()).toEqual({
      values: VALUES,
      savedAt: '2026-11-12T01:00:00.000Z',
      generationGroupId: GROUP_ID,
    });
  });

  it('그룹 id가 없으면 키를 만들지 않는다(이전에 저장한 값과 같은 모양)', () => {
    saveProductDraft(VALUES);

    const stored = JSON.parse(window.localStorage.getItem(PRODUCT_DRAFT_STORAGE_KEY) ?? '{}');
    expect(Object.keys(stored).sort()).toEqual(['savedAt', 'values']);
    expect(loadProductDraft()).not.toHaveProperty('generationGroupId');
  });

  it('uuid 모양이 아닌 그룹 id는 버린다', () => {
    saveProductDraft(VALUES, undefined, undefined, 'not-a-uuid');

    expect(loadProductDraft()).not.toHaveProperty('generationGroupId');
  });
});
