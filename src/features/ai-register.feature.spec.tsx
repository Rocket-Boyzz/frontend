import { describeFeature, loadFeature } from '@amiceli/vitest-cucumber';
import { cleanup, screen, within } from '@testing-library/react';
import { expect, test, vi } from 'vitest';
import { MOCK_IDEA_ANALYSIS_RESULT } from '../pages/biz/ideaAnalysisMocks';
import type { IdeaAnalysisResult } from '../pages/biz/ideaAnalysisTypes';
import { IdeaResultPage } from '../pages/biz/IdeaResultPage';
import { renderInRouter } from '../test/renderInRouter';

const feature = await loadFeature('./ai-register.feature');

const NAVER_SECTION = '네이버 쇼핑인사이트 조회 결과';

/** 시나리오가 따옴표째 넘기는 값("트러플")에서 따옴표를 벗긴다. */
function unquote(value: string): string {
  return value.replace(/^"|"$/g, '');
}

/** 1차 분석 결과에서 그 요소 카드의 한 주 지수를 비운다(값이 없는 주는 null이다). */
function withEmptyWeek(
  result: IdeaAnalysisResult,
  keyword: string,
  week: string,
): IdeaAnalysisResult {
  if (!result.trend) throw new Error('목에 trend가 없습니다.');
  return {
    ...result,
    trend: {
      ...result.trend,
      cards: result.trend.cards.map((card) =>
        card.term === keyword && card.groupScope === 'elements'
          ? {
              ...card,
              weekly: card.weekly.map((point) =>
                point.period === week ? { ...point, ratio: null } : point,
              ),
            }
          : card,
      ),
    },
  };
}

// 시나리오가 모두 @todo면 describeFeature가 빈 묶음을 만들어 Vitest가 실패한다.
// @todo가 빠진 시나리오가 하나라도 생기면 describeFeature를 실행하고, 이 파일에 구현하지 않았으면 red가 된다.
if (feature.scenarii.every((scenario) => scenario.tags.has('todo'))) {
  test.todo(`${feature.name}: 모든 시나리오가 @todo`);
} else {
  describeFeature(feature, ({ AfterEachScenario, Scenario }) => {
    let result: IdeaAnalysisResult = MOCK_IDEA_ANALYSIS_RESULT;

    AfterEachScenario(() => {
      cleanup();
      result = MOCK_IDEA_ANALYSIS_RESULT;
    });

    function openResultScreen() {
      renderInRouter(<IdeaResultPage result={result} onEditInput={vi.fn()} onContinue={vi.fn()} />);
    }

    function cardOf(keyword: string) {
      const section = screen.getByRole('region', { name: NAVER_SECTION });
      return within(section).getByRole('region', { name: unquote(keyword) });
    }

    Scenario(
      '트렌드 카드에 키워드·조회 기간·출처·주별 추이가 보인다',
      ({ Given, When, Then, And }) => {
        Given('1차 분석 결과에 {string} 트렌드 카드가 있고', (_, keyword: string) => {
          const card = MOCK_IDEA_ANALYSIS_RESULT.trend?.cards.find(
            (item) => item.term === unquote(keyword),
          );
          expect(card).toBeDefined();
        });

        When('기업이 1차 분석 결과 화면을 보면', () => {
          openResultScreen();
        });

        Then('{string} 카드에 키워드·조회 기간·출처가 보인다', (_, keyword: string) => {
          const card = cardOf(keyword);
          // 키워드: 카드 제목, 조회 기간: 주별 그래프 양 끝 주(기간의 처음·마지막 주)
          expect(within(card).getByRole('heading', { name: unquote(keyword) })).toBeVisible();
          expect(card).toHaveTextContent('09/07 주');
          expect(card).toHaveTextContent('10/26 주');
          // 출처: 카드가 속한 조회 결과 영역의 제목이 네이버 쇼핑인사이트다
          expect(screen.getByRole('region', { name: NAVER_SECTION })).toContainElement(card);
        });

        And('{string} 카드에 주별 추이 그래프가 보인다', (_, keyword: string) => {
          const card = cardOf(keyword);
          expect(within(card).getByText('주별 클릭 지수 · 값 있는 주 8/8')).toBeVisible();
          expect(within(card).getAllByText(/^\d\d\/\d\d 주 \d/)).toHaveLength(8);
        });
      },
    );

    Scenario('값이 없는 주는 주별 추이 그래프에서 0으로 그리지 않는다', ({ Given, When, Then }) => {
      Given('{string} 트렌드 카드의 {any} 지수가 비어 있고', (_, keyword: string, week: string) => {
        result = withEmptyWeek(MOCK_IDEA_ANALYSIS_RESULT, unquote(keyword), week);
      });

      When('기업이 1차 분석 결과 화면을 보면', () => {
        openResultScreen();
      });

      Then('주별 추이 그래프에서 {any}은 0으로 그려지지 않는다', (_, week: string) => {
        const card = cardOf('트러플');
        // 날짜 2026-09-21 → 그래프 주 이름 "09/21 주"
        const weekName = `${week.slice(5).replace('-', '/')} 주`;
        // 비운 주는 "값 없음"으로 읽히고 지수 0으로 읽히는 주는 없다.
        expect(within(card).getByText(`${weekName} 값 없음`)).toBeInTheDocument();
        expect(within(card).queryByText(`${weekName} 0`)).not.toBeInTheDocument();
        // 점은 값이 있는 주에만 찍힌다(비운 주에는 점이 없다).
        const truffle = result.trend?.cards.find(
          (item) => item.term === '트러플' && item.groupScope === 'elements',
        );
        const withValue = truffle?.weekly.filter((point) => point.ratio !== null).length;
        expect(truffle?.weekly.find((point) => point.period === week)?.ratio).toBeNull();
        expect(withValue).toBe(7);
        expect(card.querySelectorAll('[data-sparkline-dot]')).toHaveLength(withValue ?? -1);
      });
    });
  });
}
