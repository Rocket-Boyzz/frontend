import type { InsightResult } from './insightTypes';

/*
 * 공통 ADR-061(2026-11-10 확정)의 예시 응답 result 원문(ROC-219). 테스트와 화면 상태 미리보기가 그대로 쓴다.
 * ai가 실제로 내는 모양이다: evidence에 unit이 없고(단위는 지표 이름 끝), 강조는 **…**, charts로 차트 여부를 알린다.
 * 문장·숫자는 목 지표와 맞추지 않았다. 차트·가격 카드 숫자는 화면이 대시보드 지표 응답으로 정한다.
 */

/** 정상(고유 조회자 300명, charts 모두 true) */
export const ADR_061_NORMAL_RESULT: InsightResult = {
  attempts: 1,
  insight: {
    conclusion:
      '전체 고유 조회자 300명으로 **판정 가능**하며, 가상 쇼핑몰에서 관찰한 반응은 같은 카테고리 기존 상품과 높고 낮음을 판정하지 않았습니다. 첫 주와 마지막 주 전환율 구간이 겹쳐 변화 판정 없음입니다.',
    summary:
      '기간 내 조회 수는 380회, 가상 구매 수는 60회였고 가상 구매 전환율은 17.7%였습니다. 이는 가상 쇼핑몰 안에서 관찰한 반응이며, 기간 추이는 변화가 있다고 판정되지 않았습니다.',
    evidence: [
      { metric: '고유 조회자 수', value: 300 },
      { metric: '조회 수', value: 380 },
      { metric: '가상 구매 수', value: 60 },
      { metric: '가상 구매 전환율(%)', value: 17.7 },
      { metric: '같은 카테고리 기존 상품 평균 가상 구매 전환율(%)', value: 18 },
    ],
    target:
      '핵심 타깃 후보는 **20대 전체**입니다. 첫 주와 마지막 주의 변화 판정이 없어 이 후보의 반응이 앞으로도 이어지는지는 아직 확인되지 않았습니다.',
    improve:
      '가격 점검 신호는 없습니다. 테스트 상품의 100g당 가격은 2,100원으로 카테고리 중앙값보다 5% 높고, 카테고리 상품 절반가량은 1,700~2,400원 사이입니다.',
    limit:
      '고유 조회자는 300명으로 판정 가능하지만, 가상 구매는 돈을 내지 않는 구매이므로 실제 구매 전환율보다 **높게 나타날 수 있습니다**.',
    risk: '같은 카테고리 기존 상품보다 반응이 높거나 낮다고 판정되지 않았고, 기간 추이도 변화 판정 없음입니다. 후보 고객군의 반응이 이어질지는 추가 확인이 필요합니다.',
    next: [
      '가상 쇼핑몰에서 조회와 가상 구매를 더 수집해 전체 전환율과 기간별 변화를 다시 확인합니다.',
      '20대 전체에서 관찰된 가상 구매 반응이 추가 수집 기간에도 이어지는지 확인합니다.',
    ],
    charts: { summary: true, target: true, improve: true, risk: true, limit: true },
  },
  checks: {
    schema: 'pass',
    numbers: 'pass',
    bannedPhrases: 'pass',
    smallSample: 'pass',
    judgement: 'pass',
  },
  failedAttempts: [],
};

/** 소표본(고유 조회자 24명, target·improve·risk 차트 false). 차트 없는 항목은 문장만 그린다. */
export const ADR_061_SMALL_SAMPLE_RESULT: InsightResult = {
  attempts: 1,
  insight: {
    conclusion:
      '전체 고유 조회자 표본이 부족해 수요 결론을 내리지 않고 추가 수집이 필요합니다. 기간 추이도 **판정 보류**입니다.',
    summary:
      '조회 수는 31회, 가상 구매 수는 7회였고 고유 조회자 24명 기준 가상 구매 전환율은 25%였습니다. 표본이 부족하므로 이 수치는 예비 관찰로만 해석해야 합니다.',
    evidence: [
      { metric: '조회 수', value: 31 },
      { metric: '가상 구매 수', value: 7 },
      { metric: '고유 조회자 수', value: 24 },
      { metric: '가상 구매 전환율(%)', value: 25 },
    ],
    target:
      '핵심 타깃을 정하기 어렵습니다. 고객군별 표본이 충분하지 않아 타깃을 판정하지 않았습니다.',
    improve: '가격 판정이 없어 가격 개선 방향을 말하기 어렵습니다.',
    limit:
      '고유 조회자 **24명**으로, 판정 보류 기준인 **30명 미만**입니다. 가상 구매는 실제 구매보다 전환율이 높게 나올 수 있습니다. 연령대 20대, 연령대 30대, 성별 여, 성별 남은 표본이 적어 해석에 한계가 있습니다.',
    risk: '표본이 부족해 현재 반응을 해석하는 데 한계가 있으며, 가상 구매 반응이 실제 구매와 다를 수 있습니다. 기간 추이와 핵심 타깃은 판정되지 않았습니다.',
    next: [
      '고유 조회자를 더 모아 전체 반응을 다시 확인합니다.',
      '주별 고유 조회자를 더 확보해 기간 추이를 확인합니다.',
      '연령대 20대, 연령대 30대, 성별 여, 성별 남의 표본을 더 모아 고객군별 반응을 확인합니다.',
    ],
    charts: { summary: true, target: false, improve: false, risk: false, limit: true },
  },
  checks: {
    schema: 'pass',
    numbers: 'pass',
    bannedPhrases: 'pass',
    smallSample: 'pass',
    judgement: 'pass',
  },
  failedAttempts: [],
};
