import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { MOCK_IDEA_ANALYSIS_RESULT } from './ideaAnalysisMocks';
import { IdeaMetricsTable } from './IdeaMetricsTable';
import type { IdeaTrend } from './ideaAnalysisTypes';

const BASE_TREND = MOCK_IDEA_ANALYSIS_RESULT.trend as IdeaTrend;

function renderTable(term: string) {
  const trend: IdeaTrend = {
    ...BASE_TREND,
    combinations: [{ term, monthlySearches: '20회 이상' }],
  };
  render(<IdeaMetricsTable trend={trend} productName="트러플 짜장 봉지라면" />);
}

// TC 시나리오 없음: ROC-274 — 조합 줄의 이름이 길어도 좁은 화면(320·390)에서 "월 검색 N회"가 잘리지 않게 덩어리 단위로 줄을 바꾼다
describe('ROC-274 요소별 지표: 조합 줄', () => {
  it('이름·설명·월 검색 수가 줄바꿈 가능한 한 줄이고, 월 검색 수·설명은 쪼개지지 않는다', () => {
    renderTable('트러플짜장크림치즈로제불닭마라라면');

    const name = screen.getByText('트러플짜장크림치즈로제불닭마라라면');
    const row = name.parentElement;
    expect(row).toHaveClass('flex', 'flex-wrap', 'gap-x-4', 'gap-y-1');
    // 이름은 줄어들 수 있고(shrink-0 아님) 한 덩어리가 칸보다 길어도 글자 중간에서 꺾인다.
    expect(name).toHaveClass('wrap-anywhere');
    expect(name).not.toHaveClass('shrink-0');
    expect(name).not.toHaveClass('whitespace-nowrap');
    expect(screen.getByText('월 검색 20회 이상')).toHaveClass('whitespace-nowrap');
    expect(screen.getByText('조합(재료끼리) · 검색 수만 봄')).toHaveClass('whitespace-nowrap');
  });

  it('데스크톱(xl)은 오른쪽 여유 없이 칩과 간격 16 그대로다(-mr-1은 모바일만)', () => {
    renderTable('트러플짜장');
    expect(screen.getByText('트러플짜장').parentElement).toHaveClass('-mr-1', 'xl:mr-0');
  });
});
