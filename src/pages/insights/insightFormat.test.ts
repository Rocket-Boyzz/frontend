import { describe, expect, it } from 'vitest';
import {
  failureKind,
  formatEvidenceValue,
  formatGeneratedAt,
  formatReportSpan,
  isInsightVerified,
  isSmallSampleCore,
  passedCheckLabels,
  runningStepIndex,
  traceIdOf,
} from './insightFormat';
import type { InsightChecks, InsightEvidence, InsightResult } from './insightTypes';

const ALL_PASS: InsightChecks = {
  schema: 'pass',
  numbers: 'pass',
  bannedPhrases: 'pass',
  smallSample: 'pass',
  judgement: 'pass',
};

describe('ROC-61 AI 인사이트 표기', () => {
  it('근거 지표 값은 unit으로 표기한다: count는 단위 없는 숫자, rate는 %, times는 소수 둘째 자리 숫자(단위는 지표 이름의 "(배)", Figma 119:2397)', () => {
    expect(formatEvidenceValue({ value: 214, unit: 'count' })).toBe('214');
    expect(formatEvidenceValue({ value: 1234, unit: 'count' })).toBe('1,234');
    expect(formatEvidenceValue({ value: 0.332, unit: 'rate' })).toBe('33.2%');
    expect(formatEvidenceValue({ value: 1.51, unit: 'times' })).toBe('1.51');
  });

  it('비율 0·1도 %로 보인다(값 모양으로 추정하지 않는다)', () => {
    expect(formatEvidenceValue({ value: 0, unit: 'rate' })).toBe('0.0%');
    expect(formatEvidenceValue({ value: 1, unit: 'rate' })).toBe('100.0%');
  });

  it('1보다 작은 배수·정수 배수도 소수 둘째 자리로 보인다', () => {
    expect(formatEvidenceValue({ value: 0.85, unit: 'times' })).toBe('0.85');
    expect(formatEvidenceValue({ value: 2, unit: 'times' })).toBe('2.00');
  });

  it('단위가 없거나 모르는 값이면 추측하지 않고 숫자를 그대로 보인다', () => {
    expect(formatEvidenceValue({ value: 0.332 })).toBe('0.332');
    expect(formatEvidenceValue({ value: 214 })).toBe('214');
    expect(
      formatEvidenceValue({ value: 1.51, unit: 'percent' } as unknown as InsightEvidence),
    ).toBe('1.51');
  });

  it('리포트 기간 길이: 7일 단위면 주, 아니면 일로 센다(Figma 245:3894 "3주")', () => {
    expect(formatReportSpan({ from: '2026-10-05', to: '2026-10-25' })).toBe('3주');
    expect(formatReportSpan({ from: '2026-10-20', to: '2026-10-25' })).toBe('6일');
  });

  it('생성 시각은 Asia/Seoul "YYYY-MM-DD HH:mm"이다', () => {
    expect(formatGeneratedAt('2026-10-26T00:12:00Z')).toBe('2026-10-26 09:12');
  });

  it('통과한 검사 이름을 Figma 푸터 순서로 보인다', () => {
    expect(passedCheckLabels(ALL_PASS)).toEqual([
      '스키마',
      '인용 수치',
      '금지 표현',
      '소표본 근거',
      '판정 일치',
    ]);
    const { judgement: _omit, ...withoutJudgement } = ALL_PASS;
    void _omit;
    expect(passedCheckLabels(withoutJudgement)).toHaveLength(4);
  });

  it('검사를 하나라도 통과하지 못하면 인사이트를 그리지 않는다(AIR-006)', () => {
    const result = { checks: ALL_PASS } as InsightResult;
    expect(isInsightVerified(result)).toBe(true);
    expect(isInsightVerified({ ...result, checks: { ...ALL_PASS, bannedPhrases: 'fail' } })).toBe(
      false,
    );
  });

  it('필수 검사 4개(schema·numbers·bannedPhrases·smallSample)가 모두 pass일 때만 통과다. 빠졌거나 checks가 없으면 미통과', () => {
    const base = { checks: ALL_PASS } as InsightResult;
    const { smallSample: _small, ...withoutSmallSample } = ALL_PASS;
    void _small;
    expect(isInsightVerified({ ...base, checks: withoutSmallSample as InsightChecks })).toBe(false);
    expect(isInsightVerified({ ...base, checks: {} as InsightChecks })).toBe(false);
    expect(isInsightVerified({ ...base, checks: undefined } as unknown as InsightResult)).toBe(
      false,
    );
    // 판정 일치(judgement)는 명세에 없는 선택 검사라 없어도 통과로 본다.
    const { judgement: _judgement, ...required } = ALL_PASS;
    void _judgement;
    expect(isInsightVerified({ ...base, checks: required })).toBe(true);
    expect(isInsightVerified({ ...base, checks: { ...ALL_PASS, judgement: 'fail' } })).toBe(false);
  });

  it('상품 전체 소표본: 응답 core.smallSample을 먼저 쓰고, 없으면 고유 조회자 30명 미만이다', () => {
    expect(isSmallSampleCore({ uniqueViewers: 29 })).toBe(true);
    expect(isSmallSampleCore({ uniqueViewers: 30 })).toBe(false);
    expect(isSmallSampleCore({ uniqueViewers: 214, smallSample: true })).toBe(true);
    expect(isSmallSampleCore({ uniqueViewers: 10, smallSample: false })).toBe(false);
  });

  it('오류 코드별 안내 종류: 예산 상한은 일시 중단, 반응 없음은 데이터 없음, 나머지는 실패', () => {
    expect(failureKind('AI_BUDGET_EXCEEDED')).toBe('paused');
    expect(failureKind('NO_DATA')).toBe('noData');
    expect(failureKind('INSIGHT_VALIDATION_FAILED')).toBe('failed');
    expect(failureKind('AI_UNAVAILABLE')).toBe('failed');
    expect(failureKind('SOMETHING_NEW')).toBe('failed');
  });

  it('생성 중 단계: CREATED는 1단계, RUNNING은 2단계가 현재다', () => {
    expect(runningStepIndex('CREATED')).toBe(0);
    expect(runningStepIndex('RUNNING')).toBe(1);
  });

  it('실행 ID는 작업 응답 → 결과 → 오류 details 순서로 찾는다', () => {
    expect(traceIdOf({ jobId: 'j', status: 'RUNNING', traceId: 'run-a' })).toBe('run-a');
    expect(
      traceIdOf({
        jobId: 'j',
        status: 'FAILED',
        error: { code: 'X', message: '', details: { traceId: 'run-b' } },
      }),
    ).toBe('run-b');
    expect(traceIdOf({ jobId: 'j', status: 'CREATED' })).toBeUndefined();
  });
});
