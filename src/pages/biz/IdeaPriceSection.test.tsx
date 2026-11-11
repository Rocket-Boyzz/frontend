import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { IdeaPriceSection } from './IdeaPriceSection';
import { MOCK_IDEA_ANALYSIS_RESULT } from './ideaAnalysisMocks';
import { priceView } from './ideaAnalysisView';

// TC 시나리오 없음: ROC-274 — 1280(안쪽 폭 950)에서 가격 줄이 카드 밖으로 나가 가로 스크롤이 생기지 않는다
describe('ROC-274 카테고리 가격 참고: 가격 줄 폭', () => {
  it('가운데 값 칸은 Figma 폭을 지키고, 범위·타일 칸은 1280에서 줄어들 수 있다(1440은 폭 합이 안쪽 폭과 같아 줄지 않는다)', () => {
    render(<IdeaPriceSection view={priceView(MOCK_IDEA_ANALYSIS_RESULT.priceStats, '봉지라면')} />);

    const median = screen.getByText('봉지라면 · 100g당 중앙값').parentElement;
    expect(median).toHaveClass('xl:w-59.5', 'xl:shrink-0');

    const range = screen.getByText('참고 범위 (25~75%)').parentElement;
    expect(range).toHaveClass('xl:w-106', 'xl:shrink', 'min-w-0');
    expect(range).not.toHaveClass('xl:shrink-0');

    const tiles = screen.getByText('비교 상품').parentElement?.parentElement;
    expect(tiles).toHaveClass('xl:w-99.5', 'xl:shrink', 'min-w-0');
    expect(tiles).not.toHaveClass('xl:shrink-0');
  });
});
