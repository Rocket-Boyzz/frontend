import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { MOCK_COMPANY_PRODUCTS, MOCK_DASHBOARD_PERIODS } from '../dashboard/dashboardMocks';
import { mockProductMetrics } from '../dashboard/dashboardMocks';
import { InsightHero } from './InsightHero';

const METRICS = mockProductMetrics(MOCK_COMPANY_PRODUCTS[0].id, MOCK_DASHBOARD_PERIODS[0], 'week')!;

describe('ROC-219 한 줄 결론 카드의 강조 표기·대체 문구', () => {
  it('결론의 **…**는 별표 없이 굵게 보이고 첫 문장이 제목, 나머지가 설명이다', () => {
    render(
      <InsightHero
        conclusion="전체 고유 조회자 300명으로 **판정 가능**하며, 반응은 판정하지 않았습니다. 전환율 구간이 겹쳐 **변화 판정 없음**입니다."
        metrics={METRICS}
      />,
    );
    expect(document.body.textContent).not.toContain('**');
    const title = screen.getByText(/^전체 고유 조회자 300명으로/);
    expect(title).toHaveTextContent(
      '전체 고유 조회자 300명으로 판정 가능하며, 반응은 판정하지 않았습니다.',
    );
    expect(screen.getByText('판정 가능', { selector: 'strong' })).toBeInTheDocument();
    const description = screen.getByText('변화 판정 없음', { selector: 'strong' });
    expect(description).toHaveClass('font-bold', 'text-fg');
    expect(description.closest('p')).toHaveTextContent('전환율 구간이 겹쳐 변화 판정 없음입니다.');
  });

  it('결론을 읽을 수 없으면 그 자리만 대체 문구로 두고 핵심 수치는 그대로 보인다', () => {
    render(<InsightHero conclusion={undefined} metrics={METRICS} />);
    expect(screen.getByText('한 줄 결론')).toBeInTheDocument();
    expect(screen.getByText('이 항목을 불러오지 못했어요.')).toBeInTheDocument();
    expect(screen.getByRole('list', { name: '핵심 수치' })).toBeInTheDocument();
  });
});
