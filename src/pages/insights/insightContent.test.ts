import { describe, expect, it } from 'vitest';
import { ADR_061_NORMAL_RESULT } from './insightExamples';
import { isChartAllowed, readInsightContent } from './insightContent';
import type { InsightResult } from './insightTypes';

/** 서버 응답은 항목이 빠지거나 타입이 다를 수 있어 insight를 느슨하게 만든다. */
function resultWith(insight: Record<string, unknown>) {
  return { ...ADR_061_NORMAL_RESULT, insight } as unknown as InsightResult;
}

const FULL = ADR_061_NORMAL_RESULT.insight;

describe('ROC-219 인사이트 항목 읽기(항목 단위 대체)', () => {
  it('예시 응답은 모든 항목을 그대로 읽는다', () => {
    const content = readInsightContent(ADR_061_NORMAL_RESULT);
    expect(content.conclusion).toEqual({ ok: true, value: FULL.conclusion });
    expect(content.summary).toEqual({ ok: true, value: FULL.summary });
    expect(content.target).toEqual({ ok: true, value: FULL.target });
    expect(content.improve).toEqual({ ok: true, value: FULL.improve });
    expect(content.risk).toEqual({ ok: true, value: FULL.risk });
    expect(content.limit).toEqual({ ok: true, value: FULL.limit });
    expect(content.next).toEqual({ ok: true, value: FULL.next });
    expect(content.evidence).toEqual({ ok: true, value: FULL.evidence });
  });

  it('빠진 글 항목은 그 항목만 못 읽은 것으로 두고 나머지는 읽는다', () => {
    const rest: Record<string, unknown> = { ...FULL };
    delete rest.target;
    const content = readInsightContent(resultWith(rest));
    expect(content.target).toEqual({ ok: false });
    expect(content.summary).toEqual({ ok: true, value: FULL.summary });
    expect(content.next).toEqual({ ok: true, value: FULL.next });
  });

  it('타입이 다르거나 비어 있는 글 항목은 못 읽은 것으로 둔다', () => {
    for (const bad of [123, null, true, {}, ['a'], '', '   ']) {
      const content = readInsightContent(resultWith({ ...FULL, conclusion: bad, limit: bad }));
      expect(content.conclusion).toEqual({ ok: false });
      expect(content.limit).toEqual({ ok: false });
      expect(content.risk).toEqual({ ok: true, value: FULL.risk });
    }
  });

  it('next는 문자열이 아닌 항목만 빼고 남은 것을 쓴다', () => {
    const content = readInsightContent(
      resultWith({ ...FULL, next: ['하나', 3, null, '  ', '둘'] }),
    );
    expect(content.next).toEqual({ ok: true, value: ['하나', '둘'] });
  });

  it('next가 배열이 아니거나 남는 항목이 없으면 못 읽은 것으로 둔다', () => {
    for (const bad of ['문자열', null, {}, [], [1, 2], ['', ' ']]) {
      expect(readInsightContent(resultWith({ ...FULL, next: bad })).next).toEqual({ ok: false });
    }
    expect(readInsightContent(resultWith({ ...FULL, next: undefined })).next).toEqual({
      ok: false,
    });
  });

  it('evidence는 metric 문자열과 유한한 숫자 value가 아닌 줄만 빼고 남은 것을 쓴다', () => {
    const good = { metric: '조회 수', value: 380 };
    const content = readInsightContent(
      resultWith({
        ...FULL,
        evidence: [
          good,
          { metric: '문자열 값', value: '17.7' },
          { metric: 3, value: 1 },
          { metric: '무한', value: Infinity },
          { metric: '', value: 1 },
          null,
          'x',
          { value: 2 },
        ],
      }),
    );
    expect(content.evidence).toEqual({ ok: true, value: [good] });
  });

  it('evidence가 배열이 아니거나 남는 줄이 없으면 못 읽은 것으로 둔다', () => {
    for (const bad of [undefined, null, 'x', {}, [], [{ metric: 'a' }]]) {
      expect(readInsightContent(resultWith({ ...FULL, evidence: bad })).evidence).toEqual({
        ok: false,
      });
    }
  });

  it('insight 안의 charts를 그대로 넘긴다', () => {
    expect(readInsightContent(ADR_061_NORMAL_RESULT).charts).toEqual(FULL.charts);
  });

  it('이전 모양의 unit은 그대로 넘긴다', () => {
    const row = { metric: '가상 구매 전환율', value: 0.332, unit: 'rate' };
    expect(readInsightContent(resultWith({ ...FULL, evidence: [row] })).evidence).toEqual({
      ok: true,
      value: [row],
    });
  });

  it('insight가 비어 있어도 멈추지 않고 모든 항목을 못 읽은 것으로 둔다', () => {
    const content = readInsightContent(resultWith({}));
    const { charts, ...fields } = content;
    expect(charts).toBeUndefined();
    expect(Object.values(fields).every((field) => field.ok === false)).toBe(true);
  });
});

describe('ROC-219 차트 여부(charts)', () => {
  it('charts가 없는 이전 결과는 모든 차트를 그린다', () => {
    for (const charts of [undefined, null, 'x', 1, [], true]) {
      expect(isChartAllowed(charts, 'summary')).toBe(true);
      expect(isChartAllowed(charts, 'risk')).toBe(true);
    }
  });

  it('true면 그리고 false면 그리지 않는다', () => {
    const charts = { summary: true, target: false, improve: false, risk: false, limit: true };
    expect(isChartAllowed(charts, 'summary')).toBe(true);
    expect(isChartAllowed(charts, 'limit')).toBe(true);
    expect(isChartAllowed(charts, 'target')).toBe(false);
    expect(isChartAllowed(charts, 'improve')).toBe(false);
    expect(isChartAllowed(charts, 'risk')).toBe(false);
  });

  it('charts 객체에서 키가 빠졌거나 boolean이 아니면 이전 결과처럼(그림) 본다', () => {
    const charts = { summary: false, target: 'no', improve: 0, risk: null };
    expect(isChartAllowed(charts, 'summary')).toBe(false);
    expect(isChartAllowed(charts, 'target')).toBe(true);
    expect(isChartAllowed(charts, 'improve')).toBe(true);
    expect(isChartAllowed(charts, 'risk')).toBe(true);
    expect(isChartAllowed(charts, 'limit')).toBe(true);
    expect(isChartAllowed({}, 'summary')).toBe(true);
  });
});
