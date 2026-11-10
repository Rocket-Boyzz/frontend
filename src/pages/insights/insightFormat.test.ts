import { describe, expect, it } from 'vitest';
import {
  failureKind,
  formatEvidence,
  formatGeneratedAt,
  formatReportSpan,
  isInsightVerified,
  passedCheckLabels,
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
  it('(이전 모양) unit이 있으면 기존대로 표기한다: count는 단위 없는 숫자, rate는 %, times는 소수 둘째 자리 "배"(ROC-229 Figma 509:4787 "1.51배")', () => {
    const row = (value: number, unit: InsightEvidence['unit']): InsightEvidence => ({
      metric: '지표',
      value,
      unit,
    });
    expect(formatEvidence(row(214, 'count'))).toEqual({ label: '지표', value: '214' });
    expect(formatEvidence(row(1234, 'count')).value).toBe('1,234');
    expect(formatEvidence(row(0.332, 'rate')).value).toBe('33.2%');
    expect(formatEvidence(row(1.51, 'times')).value).toBe('1.51배');
    // 비율 0·1도 %로 보인다(값 모양으로 추정하지 않는다).
    expect(formatEvidence(row(0, 'rate')).value).toBe('0.0%');
    expect(formatEvidence(row(1, 'rate')).value).toBe('100.0%');
    expect(formatEvidence(row(0.85, 'times')).value).toBe('0.85배');
    expect(formatEvidence(row(2, 'times')).value).toBe('2.00배');
  });

  it('(이전 모양) unit이 있으면 지표 이름은 그대로 두고 이름 끝 단위를 읽지 않는다', () => {
    expect(formatEvidence({ metric: '전환율(%)', value: 0.332, unit: 'rate' })).toEqual({
      label: '전환율(%)',
      value: '33.2%',
    });
  });

  it('ROC-219 지표 이름 끝 (%)는 퍼센트 값으로 표기하고 이름에서 뗀다(Figma Insight/Evidence Row 507:133)', () => {
    expect(formatEvidence({ metric: '가상 구매 전환율(%)', value: 17.7 })).toEqual({
      label: '가상 구매 전환율',
      value: '17.7%',
    });
    // 소수 자릿수는 대시보드 규칙(소수 첫째 자리)을 따른다.
    expect(formatEvidence({ metric: '가상 구매 전환율(%)', value: 18 }).value).toBe('18.0%');
    expect(formatEvidence({ metric: '가상 구매 전환율(%)', value: 25 }).value).toBe('25.0%');
    expect(formatEvidence({ metric: '가상 구매 전환율(%)', value: 0 }).value).toBe('0.0%');
    expect(formatEvidence({ metric: '가상 구매 전환율(%)', value: 100 }).value).toBe('100.0%');
    expect(
      formatEvidence({ metric: '같은 카테고리 기존 상품 평균 가상 구매 전환율(%)', value: 18 })
        .label,
    ).toBe('같은 카테고리 기존 상품 평균 가상 구매 전환율');
    // 음수 비율도 부호를 잃지 않는다.
    expect(formatEvidence({ metric: '변화율(%)', value: -5 }).value).toBe('−5.0%');
  });

  it('ROC-219 (원)은 천 단위 쉼표와 "원", (배)는 소수 둘째 자리와 "배", (%p)는 부호 있는 %p로 표기한다', () => {
    expect(formatEvidence({ metric: '100g당 가격(원)', value: 2100 })).toEqual({
      label: '100g당 가격',
      value: '2,100원',
    });
    // 원은 정수라 소수는 반올림해 표기한다.
    expect(formatEvidence({ metric: '100g당 가격(원)', value: 2100.5 }).value).toBe('2,101원');
    expect(formatEvidence({ metric: '100g당 가격(원)', value: 2100.4 }).value).toBe('2,100원');
    expect(formatEvidence({ metric: '기존 상품 대비 상대 반응(배)', value: 1.51 })).toEqual({
      label: '기존 상품 대비 상대 반응',
      value: '1.51배',
    });
    expect(formatEvidence({ metric: '상대 반응(배)', value: 2 }).value).toBe('2.00배');
    expect(formatEvidence({ metric: '카테고리 대비 차이(%p)', value: 2.3 })).toEqual({
      label: '카테고리 대비 차이',
      value: '+2.3%p',
    });
    expect(formatEvidence({ metric: '차이(%p)', value: -1.5 }).value).toBe('−1.5%p');
    expect(formatEvidence({ metric: '차이(%p)', value: 0 }).value).toBe('±0.0%p');
  });

  it('ROC-219 단위가 없는 지표는 개수로 보고 천 단위 쉼표를 찍는다', () => {
    expect(formatEvidence({ metric: '고유 조회자 수', value: 300 })).toEqual({
      label: '고유 조회자 수',
      value: '300',
    });
    expect(formatEvidence({ metric: '조회 수', value: 12345 }).value).toBe('12,345');
  });

  it('ROC-219 끝이 아닌 곳의 괄호나 모르는 단위는 단위로 읽지 않는다', () => {
    expect(formatEvidence({ metric: '(%) 비교 수', value: 3 })).toEqual({
      label: '(%) 비교 수',
      value: '3',
    });
    expect(formatEvidence({ metric: '무게(kg)', value: 3 })).toEqual({
      label: '무게(kg)',
      value: '3',
    });
    // 이름이 단위뿐이면 이름을 비우지 않는다.
    expect(formatEvidence({ metric: '(%)', value: 3 }).label).toBe('(%)');
    expect(
      formatEvidence({ metric: '지표', value: 1.5, unit: 'percent' } as unknown as InsightEvidence),
    ).toEqual({ label: '지표', value: '1.5' });
  });

  it('리포트 기간 길이: 7일 단위면 주, 아니면 일로 센다(Figma 245:3894 "3주")', () => {
    expect(formatReportSpan({ from: '2026-10-05', to: '2026-10-25' })).toBe('3주');
    expect(formatReportSpan({ from: '2026-10-20', to: '2026-10-25' })).toBe('6일');
  });

  it('생성 시각은 Asia/Seoul "YYYY-MM-DD HH:mm"이다', () => {
    expect(formatGeneratedAt('2026-10-26T00:12:00Z')).toBe('2026-10-26 09:12');
    // 서버는 생성 시각에 마이크로초(6자리)를 붙여 보낸다.
    expect(formatGeneratedAt('2026-11-09T07:24:55.114348Z')).toBe('2026-11-09 16:24');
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
    expect(passedCheckLabels(withoutJudgement as InsightChecks)).toHaveLength(4);
  });

  it('검사를 하나라도 통과하지 못하면 인사이트를 그리지 않는다(AIR-006)', () => {
    const result = { checks: ALL_PASS } as InsightResult;
    expect(isInsightVerified(result)).toBe(true);
    expect(isInsightVerified({ ...result, checks: { ...ALL_PASS, bannedPhrases: 'fail' } })).toBe(
      false,
    );
  });

  it('ROC-62 검사 5개(schema·numbers·bannedPhrases·smallSample·judgement)가 모두 pass일 때만 통과다(ADR-017). 빠졌거나 checks가 없으면 미통과', () => {
    const base = { checks: ALL_PASS } as InsightResult;
    const { smallSample: _small, ...withoutSmallSample } = ALL_PASS;
    void _small;
    expect(isInsightVerified({ ...base, checks: withoutSmallSample as InsightChecks })).toBe(false);
    expect(isInsightVerified({ ...base, checks: {} as InsightChecks })).toBe(false);
    expect(isInsightVerified({ ...base, checks: undefined } as unknown as InsightResult)).toBe(
      false,
    );
    // 판정 일치(judgement)도 ai가 항상 내는 검사라 없으면 미통과로 본다.
    const { judgement: _judgement, ...withoutJudgement } = ALL_PASS;
    void _judgement;
    expect(isInsightVerified({ ...base, checks: withoutJudgement as InsightChecks })).toBe(false);
    expect(isInsightVerified({ ...base, checks: { ...ALL_PASS, judgement: 'fail' } })).toBe(false);
  });

  it('오류 코드별 안내 종류: 예산 상한은 일시 중단, 반응 없음은 데이터 없음, 나머지는 실패', () => {
    expect(failureKind('AI_BUDGET_EXCEEDED')).toBe('paused');
    expect(failureKind('NO_DATA')).toBe('noData');
    expect(failureKind('INSIGHT_VALIDATION_FAILED')).toBe('failed');
    expect(failureKind('AI_UNAVAILABLE')).toBe('failed');
    expect(failureKind('SOMETHING_NEW')).toBe('failed');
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
