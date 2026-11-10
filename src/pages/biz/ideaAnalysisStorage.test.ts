import { afterEach, describe, expect, it, vi } from 'vitest';
import { clearSession, signIn } from '../../auth/session';
import { registerSignInCleanup } from '../../auth/signInCleanup';
import { registerSignOutCleanup } from '../../auth/signOutCleanup';
import {
  clearIdeaAnalysisStorage,
  clearIdeaJob,
  CREATE_ROUTE_DRAFT_STORAGE_KEY,
  IDEA_ANALYSIS_STORAGE_KEY,
  IDEA_DRAFT_STORAGE_KEY,
  IDEA_JOB_STORAGE_KEY,
  loadIdeaAnalysis,
  loadIdeaDraft,
  loadIdeaJob,
  loadInitialOneLiner,
  saveIdeaAnalysis,
  saveIdeaDraft,
  saveIdeaJob,
  saveRouteSwitchDraft,
  takeProductRouteSwitchDraft,
} from './ideaAnalysisStorage';
import { EMPTY_PRODUCT_CREATE_VALUES } from './productCreateForm';
import {
  MOCK_IDEA_ANALYSIS_NO_TREND,
  MOCK_IDEA_ANALYSIS_PRICE_UNAVAILABLE,
  MOCK_IDEA_ANALYSIS_RESULT,
} from './ideaAnalysisMocks';

afterEach(() => {
  window.localStorage.clear();
  vi.restoreAllMocks();
});

describe('ROC-41 1차 분석 결과 브라우저 보관(ADR-007: 서버 저장 없음)', () => {
  it('저장한 결과를 그대로 읽고, 새 분석을 저장하면 덮어쓴다', () => {
    saveIdeaAnalysis(MOCK_IDEA_ANALYSIS_RESULT);
    expect(loadIdeaAnalysis()).toEqual(MOCK_IDEA_ANALYSIS_RESULT);

    const next = { ...MOCK_IDEA_ANALYSIS_RESULT, oneLiner: '저당 초콜릿 그래놀라바' };
    saveIdeaAnalysis(next);
    expect(loadIdeaAnalysis()?.oneLiner).toBe('저당 초콜릿 그래놀라바');
    expect(Object.keys(window.localStorage)).toEqual([IDEA_ANALYSIS_STORAGE_KEY]);
  });

  it('ROC-179: 평균 기준 필드(avgPrice 등)로 저장된 이전 결과는 없는 것으로 본다', () => {
    window.localStorage.setItem(
      IDEA_ANALYSIS_STORAGE_KEY,
      JSON.stringify({
        ...MOCK_IDEA_ANALYSIS_RESULT,
        priceStats: {
          status: 'ok',
          sampleCount: 12,
          avgPrice: 4200,
          refLowPrice: 2500,
          refHighPrice: 6900,
          computedAt: '2026-10-27T00:00:00Z',
        },
      }),
    );
    expect(loadIdeaAnalysis()).toBeNull();
  });

  it('ROC-197: 이전 모양(trends[])으로 저장된 결과는 없는 것으로 보고, 가격 통계가 null이거나 trend가 없는 결과는 읽는다', () => {
    const legacy = { ...MOCK_IDEA_ANALYSIS_RESULT, trend: undefined, elements: undefined };
    window.localStorage.setItem(
      IDEA_ANALYSIS_STORAGE_KEY,
      JSON.stringify({ ...legacy, trends: [{ keyword: '닭가슴살', status: 'ok' }] }),
    );
    expect(loadIdeaAnalysis()).toBeNull();

    saveIdeaAnalysis(MOCK_IDEA_ANALYSIS_NO_TREND);
    expect(loadIdeaAnalysis()).toEqual(MOCK_IDEA_ANALYSIS_NO_TREND);
    saveIdeaAnalysis(MOCK_IDEA_ANALYSIS_PRICE_UNAVAILABLE);
    expect(loadIdeaAnalysis()?.priceStats).toBeNull();
  });

  it('모양이 다른 값이나 깨진 JSON은 없는 것으로 본다', () => {
    window.localStorage.setItem(IDEA_ANALYSIS_STORAGE_KEY, '{"oneLiner":1}');
    expect(loadIdeaAnalysis()).toBeNull();
    window.localStorage.setItem(IDEA_ANALYSIS_STORAGE_KEY, '{broken');
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    expect(loadIdeaAnalysis()).toBeNull();
  });

  it('저장소를 쓸 수 없어도 화면을 멈추지 않는다', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const blocked = () => {
      throw new Error('blocked');
    };
    expect(() => saveIdeaAnalysis(MOCK_IDEA_ANALYSIS_RESULT, blocked)).not.toThrow();
    expect(loadIdeaAnalysis(blocked)).toBeNull();
    expect(warn).toHaveBeenCalled();
  });
});

describe('ROC-41 SCR-017 한 줄 소개 임시 저장(ADR-005: 브라우저에만)', () => {
  it('저장 시각과 함께 저장하고 다시 읽는다', () => {
    const savedAt = saveIdeaDraft('매콤 닭가슴살 컵밥', () => new Date('2026-10-28T05:32:00Z'));
    expect(savedAt).toBe('2026-10-28T05:32:00.000Z');
    expect(loadIdeaDraft()).toEqual({ oneLiner: '매콤 닭가슴살 컵밥', savedAt });
    expect(window.localStorage.getItem(IDEA_DRAFT_STORAGE_KEY)).not.toBeNull();
  });
});

describe('ROC-41 로그아웃하면 1차 결과·임시 저장을 지운다(사용자 결정 2026-11-03)', () => {
  it('두 키만 지우고 다른 저장 값은 남긴다', () => {
    saveIdeaAnalysis(MOCK_IDEA_ANALYSIS_RESULT);
    saveIdeaDraft('매콤 닭가슴살 컵밥');
    window.localStorage.setItem('naeil.other', 'keep');

    clearIdeaAnalysisStorage();

    expect(window.localStorage.getItem(IDEA_ANALYSIS_STORAGE_KEY)).toBeNull();
    expect(window.localStorage.getItem(IDEA_DRAFT_STORAGE_KEY)).toBeNull();
    expect(window.localStorage.getItem('naeil.other')).toBe('keep');
  });

  it('로그아웃 정리에 등록하면 기업 로그아웃 때 지워진다', () => {
    const unregister = registerSignOutCleanup(clearIdeaAnalysisStorage);
    signIn({
      role: 'company',
      accessToken: 'a',
      company: { id: 'c-1', name: '가온식품', maskedBizRegNo: '123-45-*****' },
    });
    saveIdeaAnalysis(MOCK_IDEA_ANALYSIS_RESULT);
    saveIdeaDraft('매콤 닭가슴살 컵밥');

    clearSession({ role: 'company', reason: 'logout' });

    expect(loadIdeaAnalysis()).toBeNull();
    expect(loadIdeaDraft()).toBeNull();
    unregister();
  });
});

describe('ROC-41 새로 로그인하면 1차 결과·입력 보관을 지운다(사용자 결정 2026-11-03)', () => {
  it('로그인 정리에 등록하면 새 로그인 때 세 키를 모두 지운다(같은 계정이어도)', () => {
    const unregister = registerSignInCleanup(clearIdeaAnalysisStorage);
    saveIdeaAnalysis(MOCK_IDEA_ANALYSIS_RESULT);
    saveIdeaDraft('매콤 닭가슴살 컵밥');
    saveRouteSwitchDraft({ oneLiner: '소개' });

    signIn({
      role: 'company',
      accessToken: 'a',
      company: { id: 'c-1', name: '가온식품', maskedBizRegNo: '123-45-*****' },
    });

    expect(window.localStorage.getItem(IDEA_ANALYSIS_STORAGE_KEY)).toBeNull();
    expect(window.localStorage.getItem(IDEA_DRAFT_STORAGE_KEY)).toBeNull();
    expect(window.localStorage.getItem(CREATE_ROUTE_DRAFT_STORAGE_KEY)).toBeNull();
    unregister();
    clearSession();
  });
});

describe('ROC-41 저장 실패를 알린다', () => {
  it('임시 저장·자동 보관에 실패하면 null·false를 돌려준다', () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    const blocked = () => {
      throw new Error('QuotaExceededError');
    };

    expect(saveIdeaDraft('매콤 닭가슴살 컵밥', () => new Date(), blocked)).toBeNull();
    expect(saveRouteSwitchDraft({ oneLiner: '소개' }, () => new Date(), blocked)).toBe(false);
    expect(saveRouteSwitchDraft({ oneLiner: '소개' })).toBe(true);
  });
});

describe('ROC-41 시작 방식 탭을 떠날 때 입력 자동 보관(사용자 결정 2026-11-03)', () => {
  const VALUES = {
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

  it('시작 방식별 SCR-019 입력을 담고, 꺼내면 그 경로 것만 지운다', () => {
    saveRouteSwitchDraft({ product: { route: 'direct', values: VALUES } });
    saveRouteSwitchDraft({ product: { route: 'idea', values: { ...VALUES, price: '3,900' } } });

    expect(takeProductRouteSwitchDraft('direct')).toEqual(VALUES);
    expect(takeProductRouteSwitchDraft('direct')).toBeNull();
    expect(takeProductRouteSwitchDraft('idea')?.price).toBe('3,900');
  });

  it('모르는 칸·문자열이 아닌 값은 버리고 빠진 칸은 빈 값으로 채운다', () => {
    window.localStorage.setItem(
      CREATE_ROUTE_DRAFT_STORAGE_KEY,
      JSON.stringify({ product: { direct: { name: '오징어채', price: 4900, image: 'x' } } }),
    );

    expect(takeProductRouteSwitchDraft('direct')).toEqual({
      ...EMPTY_PRODUCT_CREATE_VALUES,
      name: '오징어채',
    });
  });

  it('한 줄 소개는 사용자가 누른 임시 저장과 따로 담고, 처음 값은 둘 중 나중 것을 쓴다', () => {
    saveIdeaDraft('직접 저장한 소개', () => new Date('2026-11-03T01:00:00Z'));
    saveRouteSwitchDraft({ oneLiner: '탭을 떠날 때 소개' }, () => new Date('2026-11-03T02:00:00Z'));

    expect(loadIdeaDraft()?.oneLiner).toBe('직접 저장한 소개');
    expect(loadInitialOneLiner()).toBe('탭을 떠날 때 소개');

    saveIdeaDraft('다시 직접 저장', () => new Date('2026-11-03T03:00:00Z'));
    expect(loadInitialOneLiner()).toBe('다시 직접 저장');
  });

  it('로그아웃·만료 정리에서 자동 보관 키도 지운다', () => {
    saveRouteSwitchDraft({ oneLiner: '소개', product: { route: 'direct', values: VALUES } });

    clearIdeaAnalysisStorage();

    expect(window.localStorage.getItem(CREATE_ROUTE_DRAFT_STORAGE_KEY)).toBeNull();
  });
});

describe('ROC-42 진행 중인 1차 분석 작업 보관(naeil.biz.ideaJob, 새로고침 뒤 폴링을 잇기 위함)', () => {
  const JOB = {
    jobId: 'job-1',
    oneLiner: '매콤 닭가슴살 컵밥',
    startedAt: '2026-11-05T01:00:00.000Z',
  };

  it('키 이름은 naeil.biz.ideaJob이고 { jobId, oneLiner, startedAt }을 저장해 다시 읽는다', () => {
    expect(IDEA_JOB_STORAGE_KEY).toBe('naeil.biz.ideaJob');

    saveIdeaJob(JOB);

    expect(JSON.parse(window.localStorage.getItem(IDEA_JOB_STORAGE_KEY) ?? 'null')).toEqual(JOB);
    expect(loadIdeaJob()).toEqual(JOB);
  });

  it('새 작업이 이전 작업을 덮어쓰고, clearIdeaJob은 이 키만 지운다', () => {
    saveIdeaJob(JOB);
    saveIdeaJob({ ...JOB, jobId: 'job-2' });
    saveIdeaDraft('임시 저장');
    expect(loadIdeaJob()?.jobId).toBe('job-2');

    clearIdeaJob();

    expect(loadIdeaJob()).toBeNull();
    expect(loadIdeaDraft()).not.toBeNull();
  });

  it('모양이 다른 값(jobId 없음·startedAt이 날짜가 아님)이나 깨진 JSON은 없는 것으로 본다', () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    window.localStorage.setItem(IDEA_JOB_STORAGE_KEY, JSON.stringify({ ...JOB, jobId: '' }));
    expect(loadIdeaJob()).toBeNull();
    window.localStorage.setItem(IDEA_JOB_STORAGE_KEY, JSON.stringify({ ...JOB, startedAt: 'x' }));
    expect(loadIdeaJob()).toBeNull();
    window.localStorage.setItem(IDEA_JOB_STORAGE_KEY, JSON.stringify({ jobId: 'job-1' }));
    expect(loadIdeaJob()).toBeNull();
    window.localStorage.setItem(IDEA_JOB_STORAGE_KEY, '{broken');
    expect(loadIdeaJob()).toBeNull();
  });

  it('저장소를 쓸 수 없어도 화면을 멈추지 않는다', () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    const blocked = () => {
      throw new Error('blocked');
    };

    expect(() => saveIdeaJob(JOB, blocked)).not.toThrow();
    expect(loadIdeaJob(blocked)).toBeNull();
    expect(() => clearIdeaJob(blocked)).not.toThrow();
  });

  it('1차 분석 보관을 지울 때 진행 중인 작업도 함께 지운다', () => {
    saveIdeaJob(JOB);
    window.localStorage.setItem('naeil.other', 'keep');

    clearIdeaAnalysisStorage();

    expect(loadIdeaJob()).toBeNull();
    expect(window.localStorage.getItem('naeil.other')).toBe('keep');
  });

  it('로그아웃·세션 만료 때 지운다(정리 등록은 main.tsx)', () => {
    const unregister = registerSignOutCleanup(clearIdeaAnalysisStorage);
    for (const reason of ['logout', 'expired'] as const) {
      saveIdeaJob(JOB);
      clearSession({ role: 'company', reason });
      expect(loadIdeaJob()).toBeNull();
    }
    unregister();
  });

  it('새 로그인 때 지운다(같은 계정이어도 이어 가지 않는다)', () => {
    const unregister = registerSignInCleanup(clearIdeaAnalysisStorage);
    saveIdeaJob(JOB);

    signIn({
      role: 'company',
      accessToken: 'a',
      company: { id: 'c-1', name: '가온식품', maskedBizRegNo: '123-45-*****' },
    });

    expect(loadIdeaJob()).toBeNull();
    unregister();
    clearSession();
  });
});
