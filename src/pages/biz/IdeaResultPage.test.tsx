import { fireEvent, screen, within } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { renderInRouter } from '../../test/renderInRouter';
import { MOCK_IDEA_ANALYSIS_PARTIAL, MOCK_IDEA_ANALYSIS_RESULT } from './ideaAnalysisMocks';
import type { IdeaAnalysisResult } from './ideaAnalysisTypes';
import { IdeaResultPage, type IdeaResultPageProps } from './IdeaResultPage';

function renderPage(props: Partial<IdeaResultPageProps> = {}) {
  return renderInRouter(
    <IdeaResultPage
      result={MOCK_IDEA_ANALYSIS_RESULT}
      onEditInput={vi.fn()}
      onContinue={vi.fn()}
      {...props}
    />,
  );
}

function keywordRegion(keyword: string) {
  return screen.getByRole('region', { name: `키워드 “${keyword}”` });
}

describe('ROC-41 SCR-018 아이디어 사전 분석 결과', () => {
  it('1차 경로의 2단계(분석 결과)를 현재로, 1단계는 끝난 것으로 보인다', () => {
    const { container } = renderPage();

    expect(container.querySelector('[data-screen-id="SCR-018"]')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: '1차 · 아이디어 사전 분석' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    expect(screen.getByRole('listitem', { current: 'step' })).toHaveTextContent('1차 · 분석 결과');
  });

  it('입력한 소개·실행 ID와 분류(소분류까지)를 보인다', () => {
    renderPage();
    const summary = screen.getByRole('region', { name: /1차 분석 결과/ });

    expect(summary).toHaveTextContent('“매콤 닭가슴살 컵밥”');
    expect(summary).toHaveTextContent('실행 ID run-a1b2c3');
    const category = within(summary).getByRole('group', { name: '분류' });
    expect(category).toHaveTextContent('컵밥');
    expect(category).toHaveTextContent('가공식품 > 간편조리식품 > 컵밥');
  });

  it('가격은 참고값으로만 보이고 입력칸으로 채우지 않는다', () => {
    renderPage();
    const price = screen.getByRole('group', { name: '같은 소분류 중앙값' });

    expect(price).toHaveTextContent('4,200원');
    expect(price).toHaveTextContent('25~75% 2,500 ~ 6,900원 · 상품 12개');
    expect(screen.queryByRole('textbox')).not.toBeInTheDocument();
    expect(screen.getByText(/최종 테스트 가격은 기업이 정해요/)).toBeInTheDocument();
  });

  it('키워드마다 따로 주별 추이·성별·연령별 상대 지수를 보이고 합친 점수는 없다(AIR-014)', () => {
    renderPage();

    const chicken = keywordRegion('닭가슴살');
    expect(within(chicken).getAllByRole('listitem', { name: /주$/ })).toHaveLength(8);
    expect(within(chicken).getByRole('listitem', { name: '여성' })).toHaveTextContent('64');
    expect(within(chicken).getByRole('listitem', { name: '30대' })).toHaveTextContent('72');
    expect(keywordRegion('컵밥')).toBeInTheDocument();
    expect(screen.getByText(/상대 클릭 지수\(최댓값 100\)예요/)).toHaveTextContent(
      '실제 클릭 수·구매자 비율·판매량이 아니며',
    );
    expect(screen.queryByText(/수요 점수|종합/)).not.toBeInTheDocument();
  });

  it('조회 실패 키워드는 수치 없이 상태만 보이고, 정상 키워드는 따로 보인다(AC-04)', () => {
    const onRetryKeyword = vi.fn();
    renderPage({ result: MOCK_IDEA_ANALYSIS_PARTIAL, onRetryKeyword });

    expect(
      screen.getByText(
        '‘닭가슴살’ 키워드 조회에 실패했어요. ‘컵밥’ 결과만 먼저 보여 드려요. 실패한 항목은 수치를 만들지 않아요.',
      ),
    ).toBeInTheDocument();
    const failed = keywordRegion('닭가슴살');
    expect(failed).toHaveTextContent('키워드 “닭가슴살” · 조회 실패');
    expect(failed).not.toHaveTextContent(/\d/);
    fireEvent.click(within(failed).getByRole('button', { name: '이 키워드 다시 조회' }));
    expect(onRetryKeyword).toHaveBeenCalledWith('닭가슴살');
    expect(within(keywordRegion('컵밥')).getByRole('listitem', { name: '여성' })).toHaveTextContent(
      '52',
    );
  });

  it('데이터 없음 키워드는 0이나 "수요 없음"으로 보이지 않고 조회 실패와 구분한다', () => {
    const result: IdeaAnalysisResult = {
      ...MOCK_IDEA_ANALYSIS_RESULT,
      trends: [
        {
          ...MOCK_IDEA_ANALYSIS_PARTIAL.trends[0],
          status: 'no_data',
        } as IdeaAnalysisResult['trends'][number],
        MOCK_IDEA_ANALYSIS_RESULT.trends[1],
      ],
    };
    renderPage({ result });

    const empty = keywordRegion('닭가슴살');
    expect(empty).toHaveTextContent('키워드 “닭가슴살” · 데이터 없음');
    expect(empty).not.toHaveTextContent(/조회 실패|수요 없음|0/);
    expect(within(empty).queryByRole('button')).not.toBeInTheDocument();
  });

  it('가격 표본이 모자라면 산출 불가와 직접 정하라는 안내를 보인다', () => {
    renderPage({ result: MOCK_IDEA_ANALYSIS_PARTIAL });
    const price = screen.getByRole('group', { name: '가격 참고 정보' });

    expect(price).toHaveTextContent('산출 불가');
    expect(price).toHaveTextContent('테스트 가격을 직접 정해 주세요.');
  });

  it('입력 수정과 상품 작성 진행 버튼을 알린다', () => {
    const onEditInput = vi.fn();
    const onContinue = vi.fn();
    renderPage({ onEditInput, onContinue });

    fireEvent.click(screen.getByRole('button', { name: '입력 수정' }));
    expect(onEditInput).toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: '이 정보로 상품 페이지 만들기' }));
    expect(onContinue).toHaveBeenCalled();
  });

  it('모바일은 첫 키워드만 펼치고 나머지는 펼쳐 보기로 연다(172:3535)', () => {
    renderPage();
    const toggle = screen.getByRole('button', { name: '키워드 “컵밥” 펼쳐 보기' });

    expect(toggle).toHaveAttribute('aria-expanded', 'false');
    expect(screen.queryByRole('button', { name: '키워드 “닭가슴살” 펼쳐 보기' })).toBeNull();
    fireEvent.click(toggle);
    expect(screen.queryByRole('button', { name: '키워드 “컵밥” 펼쳐 보기' })).toBeNull();
    expect(screen.getByRole('heading', { name: '키워드 “컵밥”' })).toHaveFocus();
  });
});
