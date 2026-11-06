import { describe, expect, it } from 'vitest';
import {
  agentStatusesForError,
  agentStatusesForRunning,
  ideaErrorMessage,
  loadedAnalysisNotice,
  toProductPrefill,
} from './ideaAnalysisText';
import {
  MOCK_IDEA_ANALYSIS_PRICE_INSUFFICIENT,
  MOCK_IDEA_ANALYSIS_RESULT,
} from './ideaAnalysisMocks';
import { MOCK_CATEGORIES } from './productCreateMocks';

describe('ROC-41 1차 결과를 SCR-019 입력칸에 채우기', () => {
  it('소분류 id로 중분류를 찾아 분류와 키워드를 채운다(가격은 채우지 않음)', () => {
    const prefill = toProductPrefill(
      {
        ...MOCK_IDEA_ANALYSIS_RESULT,
        category: { ...MOCK_IDEA_ANALYSIS_RESULT.category, id: 101 },
      },
      MOCK_CATEGORIES.items,
    );
    expect(prefill).toEqual({
      midCategoryId: '10',
      subCategoryId: '101',
      keywords: '트러플, 짜장, 봉지라면',
    });
  });

  it('분류 목록에 없는 소분류면 분류는 비우고 키워드만 채운다(임의 분류 금지)', () => {
    const prefill = toProductPrefill(
      {
        ...MOCK_IDEA_ANALYSIS_RESULT,
        category: { ...MOCK_IDEA_ANALYSIS_RESULT.category, id: 999 },
      },
      MOCK_CATEGORIES.items,
    );
    expect(prefill).toEqual({ keywords: '트러플, 짜장, 봉지라면' });
  });

  it('불러온 결과 안내에 소개·분류·카테고리 중앙값을 쓰고 가격을 확정하지 않는다고 알린다', () => {
    expect(loadedAnalysisNotice(MOCK_IDEA_ANALYSIS_RESULT)).toBe(
      '1차 분석 결과를 불러왔어요 · 한 줄 소개 “트러플 향을 더한 짜장 봉지라면” · 분류 라면/면류 > 봉지라면 · 카테고리 중앙값 803원. 분석 결과로 가격을 자동 확정하지 않으니 테스트 가격을 직접 입력해 주세요.',
    );
    expect(loadedAnalysisNotice(MOCK_IDEA_ANALYSIS_PRICE_INSUFFICIENT)).not.toMatch(/중앙값/);
    expect(loadedAnalysisNotice({ ...MOCK_IDEA_ANALYSIS_RESULT, priceStats: null })).not.toMatch(
      /중앙값/,
    );
  });
});

describe('ROC-41 SCR-017 분석 실패', () => {
  it('분류 불가는 Figma 문구와 분류 오류·나머지 건너뜀으로 보인다', () => {
    const error = { code: 'CATEGORY_UNMAPPED', message: '서버 문구' };
    expect(ideaErrorMessage(error)).toBe(
      '분류할 수 없어요. 가공식품 안에서 맞는 소분류를 찾지 못했어요. 한 줄 소개를 고치거나 다시 시도해 주세요.',
    );
    expect(agentStatusesForError(error.code)).toEqual({
      category: 'error',
      price: 'skipped',
      trend: 'skipped',
    });
  });

  it('네이버 조회 결과를 기다리다 끝난 WAIT_EXPIRED는 트렌드만 오류로 두고 재시도·직접 진행을 안내한다', () => {
    const error = { code: 'WAIT_EXPIRED', message: '서버 문구' };
    expect(agentStatusesForError(error.code)).toEqual({
      category: 'done',
      price: 'done',
      trend: 'error',
    });
    expect(ideaErrorMessage(error)).toMatch(/다시 시도.*바로 만들 수/);
  });

  it('AI_UNAVAILABLE은 서버 문구를, INTERNAL_ERROR는 고정 문구를 쓰고 어느 단계인지 모르면 대기로 둔다', () => {
    expect(ideaErrorMessage({ code: 'AI_UNAVAILABLE', message: 'LLM 응답 오류' })).toBe(
      'LLM 응답 오류',
    );
    expect(ideaErrorMessage({ code: 'AI_UNAVAILABLE', message: '' })).toMatch(/다시 시도/);
    expect(ideaErrorMessage({ code: 'INTERNAL_ERROR', message: 'x' })).toMatch(/서버에서 문제/);
    expect(agentStatusesForError('AI_UNAVAILABLE')).toEqual({
      category: 'waiting',
      price: 'waiting',
      trend: 'waiting',
    });
  });
});

describe('ROC-42 SCR-017 분석 중 단계 표시(서버는 작업 전체 상태 하나만 준다)', () => {
  it('CREATED는 모든 단계를 대기로, RUNNING은 모든 단계를 진행 중으로 두고 완료로 바꾸지 않는다', () => {
    expect(agentStatusesForRunning('CREATED')).toEqual({
      category: 'waiting',
      price: 'waiting',
      trend: 'waiting',
    });
    expect(agentStatusesForRunning('RUNNING')).toEqual({
      category: 'running',
      price: 'running',
      trend: 'running',
    });
  });
});

describe('ROC-42 SCR-017 접수·조회 오류 문구', () => {
  it('한 줄 소개 누락(ONE_LINER_REQUIRED)은 입력 칸 안내와 같은 문구를 쓴다', () => {
    expect(ideaErrorMessage({ code: 'ONE_LINER_REQUIRED', message: '서버 문구' })).toBe(
      '한 줄 소개를 입력해야 분석을 시작할 수 있어요.',
    );
  });

  it('200자 초과(INVALID_INPUT의 oneLiner 칸 오류)는 글자 수를 안내하고, 다른 입력 오류는 서버 문구를 쓴다', () => {
    const fields = [{ field: 'oneLiner', reason: '200자 이하여야 합니다.' }];
    expect(
      ideaErrorMessage({
        code: 'INVALID_INPUT',
        message: '입력 값을 확인해 주세요.',
        details: { fields },
      }),
    ).toBe('한 줄 소개는 200자까지 입력할 수 있어요. 줄여서 다시 시도해 주세요.');
    expect(ideaErrorMessage({ code: 'INVALID_INPUT', message: '입력 값을 확인해 주세요.' })).toBe(
      '입력 값을 확인해 주세요.',
    );
  });

  it('JOB_NOT_FOUND는 보관 기간이 지났을 수 있다고, FORBIDDEN_COMPANY는 이 계정으로 볼 수 없다고 안내하고 재시도·직접 진행을 알린다', () => {
    expect(ideaErrorMessage({ code: 'JOB_NOT_FOUND', message: '서버 문구' })).toMatch(
      /보관 기간.*다시 시도.*바로 만들 수/,
    );
    expect(ideaErrorMessage({ code: 'FORBIDDEN_COMPANY', message: '서버 문구' })).toMatch(
      /현재 계정.*다시 시도.*바로 만들 수/,
    );
  });

  it('503 AI_UNAVAILABLE(접수)·500 INTERNAL_ERROR(접수)·401·403은 서버·고정 문구를 쓴다', () => {
    expect(ideaErrorMessage({ code: 'FORBIDDEN', message: '접근 권한이 없습니다.' })).toBe(
      '접근 권한이 없습니다.',
    );
    expect(
      ideaErrorMessage({ code: 'INTERNAL_ERROR', message: '서버와 연결하지 못했어요.' }),
    ).toMatch(/서버에서 문제/);
  });
});
