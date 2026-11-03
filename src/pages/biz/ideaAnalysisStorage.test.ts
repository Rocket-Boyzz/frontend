import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  IDEA_ANALYSIS_STORAGE_KEY,
  IDEA_DRAFT_STORAGE_KEY,
  loadIdeaAnalysis,
  loadIdeaDraft,
  saveIdeaAnalysis,
  saveIdeaDraft,
} from './ideaAnalysisStorage';
import { MOCK_IDEA_ANALYSIS_RESULT } from './ideaAnalysisMocks';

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
