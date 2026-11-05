import { describe, expect, it } from 'vitest';
import {
  MOCK_IDEA_ANALYSIS_ALL_FAILED,
  MOCK_IDEA_ANALYSIS_PARTIAL,
  MOCK_IDEA_ANALYSIS_PRICE_INSUFFICIENT,
  MOCK_IDEA_ANALYSIS_RESULT,
  MOCK_IDEA_ANALYSIS_TEMPLATE,
} from './ideaAnalysisMocks';
import type { IdeaTrend } from './ideaAnalysisTypes';
import {
  ageBars,
  basisChips,
  buildSparkline,
  combinationRows,
  compoundCandidateTerms,
  directionBadge,
  factChipText,
  genderBar,
  metricRows,
  periodSummary,
  priceView,
  searchCountNumber,
  trendGroups,
} from './ideaAnalysisView';

function trendOf(result: { trend?: IdeaTrend }): IdeaTrend {
  if (!result.trend) throw new Error('목에 trend가 없습니다.');
  return result.trend;
}

describe('ROC-197 SCR-018 화면 값 변환', () => {
  it('조회 기간은 응답의 기간·주 단위로 "최근 8주 (09/07~11/01 주 단위)"를 만든다', () => {
    expect(periodSummary(trendOf(MOCK_IDEA_ANALYSIS_RESULT).period)).toBe(
      '최근 8주 (09/07~11/01 주 단위)',
    );
  });

  it('사실 문장의 첫 ": "만 " · "로 바꿔 칩 문구를 만들고, 응답에 없는 근거 번호는 건너뛴다', () => {
    expect(factChipText('트러플: 식품 분야 최근 4주 클릭 지수 오름(+25.62%)')).toBe(
      '트러플 · 식품 분야 최근 4주 클릭 지수 오름(+25.62%)',
    );
    const trend = trendOf(MOCK_IDEA_ANALYSIS_RESULT);
    expect(basisChips(['F1', 'F99', 'F5'], trend.facts)).toEqual([
      { id: 'F1', text: '트러플 · 식품 분야 최근 4주 클릭 지수 오름(+25.62%)', tone: 'positive' },
      { id: 'F5', text: '짜장 · 식품 분야 최근 4주 클릭 지수 내림(-15.15%)', tone: 'negative' },
    ]);
  });

  it('최근 4주 방향 배지: 오름·내림·비슷함은 변화율을, 판단 불가는 문구만 보인다', () => {
    expect(directionBadge('up', 25.62).label).toBe('↑ +25.6%');
    expect(directionBadge('down', -21.66).label).toBe('↓ -21.7%');
    expect(directionBadge('flat', -6.17).label).toBe('→ -6.2%');
    expect(directionBadge('undetermined', null).label).toBe('판단 안 함');
    expect(directionBadge('up', null).label).toBe('↑ 오름');
  });

  it('월 검색 수 문구에서 숫자만 읽는다(막대 길이용)', () => {
    expect(searchCountNumber('28,460회')).toBe(28460);
    expect(searchCountNumber('175회 이상')).toBe(175);
    expect(searchCountNumber('20회 미만')).toBe(20);
    expect(searchCountNumber(null)).toBeNull();
  });

  describe('요소별 지표 표', () => {
    const rows = metricRows(trendOf(MOCK_IDEA_ANALYSIS_RESULT));

    it('요소마다 한 줄이고 서버 비중·순위·월 검색 수를 그대로 쓴다', () => {
      expect(rows.map((row) => row.term)).toEqual(['트러플', '짜장', '봉지라면']);
      expect(rows.map((row) => row.shareLabel)).toEqual([
        '100% (가장 큼)',
        '14.14%',
        '49.07% · 상품 낱말',
      ]);
      expect(rows.map((row) => row.searchLabel)).toEqual(['28,460회', '5,740회', '2,700회']);
      expect(rows[0].searchFill).toBe(100);
      expect(rows[1].searchFill).toBeCloseTo(20.17, 1);
      expect(rows.map((row) => row.ageLabel)).toEqual(['30대·40대', '50대·60대 이상', '50대·40대']);
    });

    it('"이 상품과 함께" 칸은 합성어 카드의 값 있는 주·순위를 보이고, 상품 종류는 "— 상품 종류"다', () => {
      expect(rows[0].together).toEqual({
        kind: 'card',
        name: '트러플라면',
        detail: '값 있는 주 6/8 · 2위',
        isWeak: true,
      });
      expect(rows[1].together).toEqual({
        kind: 'card',
        name: '짜장라면',
        detail: '값 있는 주 8/8 · 1위',
        isWeak: false,
      });
      expect(rows[2].together).toEqual({ kind: 'none', text: '— 상품 종류' });
    });

    it('표시 칩은 구조화된 값에서만 만든다(방향·식품 안 순위·합성어 상태)', () => {
      expect(rows[0].chips).toEqual([
        { text: '오름', tone: 'positive' },
        { text: '식품 안 비중 1위', tone: 'positive' },
        { text: '이 상품과 붙은 검색 없음·적음', tone: 'negative' },
      ]);
      // 좋은 신호 칩이 앞, 유의할 신호 칩이 뒤다(Figma 473:4305)
      expect(rows[1].chips.map((chip) => chip.text)).toEqual([
        '이 상품과 함께 8주',
        '이 상품과 함께 오름',
        '이 상품과 함께 1위',
        '내림',
      ]);
      expect(rows[2].chips).toEqual([{ text: '오름', tone: 'positive' }]);
    });

    it('비교할 요소가 하나뿐이면 비중 칸에 수치를 만들지 않는다', () => {
      const [only] = metricRows(trendOf(MOCK_IDEA_ANALYSIS_TEMPLATE));
      expect(only.shareFill).toBeNull();
      expect(only.shareLabel).toBe('— 비교할 요소 없음');
      expect(only.badge).toEqual({ direction: 'flat', label: '→ -6.2%' });
    });

    it('조회에 실패한 요소는 0이나 임의 수치 없이 상태만 보인다(AIR-013)', () => {
      const failed = metricRows(trendOf(MOCK_IDEA_ANALYSIS_ALL_FAILED));
      for (const row of failed) {
        expect(row.badge).toEqual({ status: 'failed', label: '조회 실패' });
        expect(row.shareFill).toBeNull();
        expect(row.searchFill).toBeNull();
        expect(row.searchLabel).toBe('—');
        expect(row.ageLabel).toBe('—');
        expect(row.chips[0]).toEqual({ text: '조회 실패', tone: 'negative' });
      }
    });
  });

  it('조합 행은 서버 사실의 성격으로 칩을 정한다', () => {
    expect(combinationRows(trendOf(MOCK_IDEA_ANALYSIS_RESULT))).toEqual([
      {
        term: '트러플짜장',
        searchesLabel: '월 검색 180회',
        chip: { text: '함께 찾는 검색 있음', tone: 'positive' },
      },
    ]);
    expect(combinationRows(trendOf(MOCK_IDEA_ANALYSIS_PARTIAL))[0]).toMatchObject({
      searchesLabel: '월 검색 20회 이상',
      chip: { text: '함께 찾는 검색 적음', tone: 'negative' },
    });
  });

  it('네이버 조회 결과는 분야별 탭으로 묶고, 합성어 후보는 1차 결과 요소에서 찾는다', () => {
    const trend = trendOf(MOCK_IDEA_ANALYSIS_RESULT);
    const groups = trendGroups(trend);
    expect(groups.map((group) => group.label)).toEqual([
      '식품 · 요소 3',
      '봉지라면 · 이 상품과 함께 2',
    ]);
    expect(groups[0].notice).toContain('식품 분야에서 한 번에 조회합니다');
    expect(groups[1].notice).toContain('성별·연령은 조회하지 않습니다');

    const partial = MOCK_IDEA_ANALYSIS_PARTIAL;
    const compound = trendOf(partial).cards.find((card) => card.groupScope === 'compound');
    if (compound?.groupScope !== 'compound') throw new Error('합성어 카드가 없습니다.');
    expect(compoundCandidateTerms(compound, partial.elements)).toEqual(['꿀감자칩', '꿀']);
  });

  describe('주별 그래프', () => {
    it('값이 없는 주는 0으로 그리지 않고 선을 끊는다(TC-AIREG-006)', () => {
      const view = buildSparkline([
        { period: '2026-09-07', ratio: 50 },
        { period: '2026-09-14', ratio: 60 },
        { period: '2026-09-21', ratio: null },
        { period: '2026-09-28', ratio: 70 },
      ]);
      expect(view.dots).toHaveLength(3);
      expect(view.segments).toHaveLength(1);
      expect(view.segments[0]).toHaveLength(2);
      // 지수 0의 높이(93.6)에 놓인 점은 없다.
      expect(view.dots.every((dot) => dot.y < 93.6)).toBe(true);
    });

    it('지수 100은 위 점선(10.4), 지수 0은 아래선(93.6)에 놓인다', () => {
      const view = buildSparkline([
        { period: '2026-09-07', ratio: 100 },
        { period: '2026-09-14', ratio: 0 },
      ]);
      expect(view.dots[0].y).toBeCloseTo(10.4, 1);
      expect(view.dots[1].y).toBeCloseTo(93.6, 1);
    });

    it('값이 한 주씩 떨어져 있으면 점만 있고 선은 없다', () => {
      const view = buildSparkline([
        { period: '2026-09-07', ratio: null },
        { period: '2026-09-14', ratio: 100 },
        { period: '2026-09-21', ratio: null },
        { period: '2026-09-28', ratio: 100 },
      ]);
      expect(view.dots).toHaveLength(2);
      expect(view.segments).toHaveLength(0);
    });
  });

  it('연령 막대는 네이버 구간 이름을 그대로 쓰고 가장 큰 두 구간을 강조한다', () => {
    const card = trendOf(MOCK_IDEA_ANALYSIS_RESULT).cards[0];
    if (card.groupScope !== 'elements' || !card.facts?.ageShare) throw new Error('목 오류');
    const bars = ageBars(card.facts.ageShare);
    expect(bars.map((bar) => bar.label)).toEqual(['10대', '20대', '30대', '40대', '50대', '60+']);
    expect(bars.map((bar) => bar.value)).toEqual([2, 10, 33, 29, 18, 7]);
    expect(bars.filter((bar) => bar.isTop).map((bar) => bar.label)).toEqual(['30대', '40대']);
    expect(bars[2].height).toBe(40);
  });

  it('성별 막대는 여성 폭을 비중으로 정한다', () => {
    expect(genderBar({ 여: 35.1, 남: 64.9 })).toEqual({
      female: 35.1,
      male: 64.9,
      femaleWidth: 35.1,
    });
    expect(genderBar({})).toBeNull();
  });

  describe('가격 참고', () => {
    it('중앙값·25~75% 구간·비교 상품·기준·계산 시점을 그대로 보이고, 범위는 막대 안 27%~73%에 놓인다', () => {
      const view = priceView(MOCK_IDEA_ANALYSIS_RESULT.priceStats, '봉지라면');
      if (view.status !== 'ok') throw new Error('ok가 아닙니다.');
      expect(view).toMatchObject({
        caption: '봉지라면 · 100g당 중앙값',
        median: '803원',
        p25: '25% 658원',
        p75: '75% 909원',
        tiles: [
          { label: '비교 상품', value: '28개' },
          { label: '비교 기준', value: '100g당' },
          { label: '계산 시점', value: '11/03' },
        ],
      });
      expect(view.rangeLeft).toBeCloseTo(27.27, 1);
      expect(view.rangeWidth).toBeCloseTo(45.45, 1);
      expect(view.medianLeft).toBeCloseTo(53.3, 0);
    });

    it('표본이 부족하면 가격 값을 만들지 않고 직접 정하라고 안내한다(FR-007·BR-015)', () => {
      const view = priceView(MOCK_IDEA_ANALYSIS_PRICE_INSUFFICIENT.priceStats, '봉지라면');
      expect(view.status).toBe('insufficient');
      if (view.status !== 'insufficient') return;
      expect(view.message).toContain('3개뿐이라 가격 참고를 계산할 수 없어요');
      expect(view.message).toContain('기업이 직접 정해 주세요');
      expect(view.tiles[0]).toEqual({ label: '비교 상품', value: '3개' });
    });

    it('가격 통계가 없으면(null) 불러오지 못했다고 알린다', () => {
      const view = priceView(null, '봉지라면');
      expect(view.status).toBe('unavailable');
    });

    it('계산 시점은 Asia/Seoul 날짜다', () => {
      const stats = { ...MOCK_IDEA_ANALYSIS_RESULT.priceStats, computedAt: '2026-11-02T16:00:00Z' };
      const view = priceView(
        stats as NonNullable<typeof MOCK_IDEA_ANALYSIS_RESULT.priceStats>,
        '봉지라면',
      );
      if (view.status !== 'ok') throw new Error('ok가 아닙니다.');
      expect(view.tiles[2].value).toBe('11/03');
    });
  });
});
