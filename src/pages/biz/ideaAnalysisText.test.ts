import { describe, expect, it } from 'vitest';
import {
  agentStatusesForError,
  genderLabel,
  ideaErrorMessage,
  loadedAnalysisNotice,
  priceKpi,
  toProductPrefill,
  trendCondition,
  trendNotice,
} from './ideaAnalysisText';
import { MOCK_IDEA_ANALYSIS_RESULT, MOCK_IDEA_TRENDS } from './ideaAnalysisMocks';
import { MOCK_CATEGORIES } from './productCreateMocks';
import type { IdeaPriceStats, KeywordTrend } from './ideaAnalysisTypes';

const OK_PRICE: IdeaPriceStats = {
  status: 'ok',
  sampleCount: 12,
  medianPrice: 4200,
  p25Price: 2500,
  p75Price: 6900,
  computedAt: '2026-10-27T00:00:00Z',
};
const INSUFFICIENT_PRICE: IdeaPriceStats = {
  status: 'insufficient',
  sampleCount: 3,
  medianPrice: null,
  p25Price: null,
  p75Price: null,
  computedAt: '2026-10-27T00:00:00Z',
};
const PERIOD = { startDate: '2026-08-24', endDate: '2026-10-18', timeUnit: 'week' } as const;
const SOURCE = '네이버 쇼핑인사이트';

function failed(keyword: string): KeywordTrend {
  return { keyword, status: 'failed', errorCode: 'NAVER_TIMEOUT', period: PERIOD, source: SOURCE };
}
function noData(keyword: string): KeywordTrend {
  return { keyword, status: 'no_data', period: PERIOD, source: SOURCE };
}

describe('ROC-41 SCR-018 가격 참고 카드 문구', () => {
  it('정상이면 중앙값을 값으로, 25~75% 구간·표본 수·갱신일을 설명으로 쓴다(최종 가격으로 쓰지 않음)', () => {
    expect(priceKpi(OK_PRICE)).toEqual({
      label: '같은 소분류 중앙값',
      value: '4,200원',
      description: '25~75% 2,500 ~ 6,900원 · 상품 12개 · 10/27 갱신',
      shortDescription: '25~75% 2,500 ~ 6,900원 · 상품 12개',
    });
  });

  it('표본이 모자라면 수치를 만들지 않고 산출 불가와 직접 정하라는 안내를 쓴다', () => {
    const kpi = priceKpi(INSUFFICIENT_PRICE);
    expect(kpi.value).toBe('산출 불가');
    expect(kpi.description).toBe(
      '같은 소분류 기존 상품이 3개뿐이라 계산하지 않았어요. 테스트 가격을 직접 정해 주세요.',
    );
    expect(kpi.description).not.toMatch(/\d+원/);
  });
});

describe('ROC-41 SCR-018 키워드 트렌드 문구', () => {
  it('조회 조건은 출처·기간(주 수)·단위를 응답 값으로 만든다', () => {
    expect(trendCondition(failed('마라'))).toBe(
      '조회 조건: 네이버 쇼핑인사이트 · 최근 8주 · 주 단위',
    );
  });

  it('성별 그룹 이름을 화면 표기로 바꾸고 모르는 값은 그대로 둔다', () => {
    expect(genderLabel('여')).toBe('여성');
    expect(genderLabel('남')).toBe('남성');
    expect(genderLabel('기타')).toBe('기타');
  });

  it('모두 정상이면 안내가 없다', () => {
    expect(trendNotice(MOCK_IDEA_TRENDS)).toBeUndefined();
  });

  it('일부 실패면 실패 키워드와 보여 주는 키워드를 나눠 알린다(Figma 172:3468 문구)', () => {
    const [, ok] = MOCK_IDEA_TRENDS;
    expect(trendNotice([failed('닭가슴살'), ok])).toBe(
      '‘닭가슴살’ 키워드 조회에 실패했어요. ‘컵밥’ 결과만 먼저 보여 드려요. 실패한 항목은 수치를 만들지 않아요.',
    );
  });

  it('데이터 없음은 실패와 구분해 알린다', () => {
    const [, ok] = MOCK_IDEA_TRENDS;
    expect(trendNotice([noData('마라'), failed('불맛'), ok])).toBe(
      '‘불맛’ 키워드 조회에 실패했어요. ‘마라’ 키워드는 이 기간 데이터가 없어요. ‘컵밥’ 결과만 먼저 보여 드려요. 조회 실패·데이터 없음 항목은 수치를 만들지 않아요.',
    );
  });
});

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
      keywords: '닭가슴살, 컵밥',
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
    expect(prefill).toEqual({ keywords: '닭가슴살, 컵밥' });
  });

  it('불러온 결과 안내에 소개·분류·카테고리 중앙값을 쓰고 가격을 확정하지 않는다고 알린다', () => {
    expect(loadedAnalysisNotice({ ...MOCK_IDEA_ANALYSIS_RESULT, priceStats: OK_PRICE })).toBe(
      '1차 분석 결과를 불러왔어요 · 한 줄 소개 “매콤 닭가슴살 컵밥” · 분류 간편조리식품 > 컵밥 · 카테고리 중앙값 4,200원. 분석 결과로 가격을 자동 확정하지 않으니 테스트 가격을 직접 입력해 주세요.',
    );
    expect(
      loadedAnalysisNotice({ ...MOCK_IDEA_ANALYSIS_RESULT, priceStats: INSUFFICIENT_PRICE }),
    ).not.toMatch(/중앙값/);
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

  it('트렌드 전체 실패는 트렌드만 오류로, 그 밖의 오류는 서버 문구를 그대로 쓴다', () => {
    expect(agentStatusesForError('TREND_API_FAILED')).toEqual({
      category: 'done',
      price: 'done',
      trend: 'error',
    });
    expect(ideaErrorMessage({ code: 'AI_UNAVAILABLE', message: 'LLM 응답 오류' })).toBe(
      'LLM 응답 오류',
    );
    expect(ideaErrorMessage({ code: 'AI_UNAVAILABLE', message: '' })).toMatch(/다시 시도/);
  });
});
