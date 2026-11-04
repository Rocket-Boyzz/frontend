import { QueryClientProvider } from '@tanstack/react-query';
import { render } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { DemandDashboardContainer } from '../pages/dashboard/DemandDashboardContainer';
import { createTestQueryClient } from './renderWithRoute';

/**
 * 수요 검증 대시보드(SCR-023) 컨테이너만 그린다. 앱 라우트·인증을 거치지 않아 지표 연동 테스트를 많이 돌려도 가볍다.
 * 안내의 링크(상품·진열 요청 보기)를 위해 라우터만 감싼다.
 */
export function renderDashboard() {
  return render(
    <QueryClientProvider client={createTestQueryClient()}>
      <MemoryRouter>
        <DemandDashboardContainer />
      </MemoryRouter>
    </QueryClientProvider>,
  );
}
