import { render } from '@testing-library/react';
import type { ReactElement } from 'react';
import { MemoryRouter } from 'react-router';

/** 링크가 있는 화면 컴포넌트를 라우터 안에서 그린다(라우트·가드 없이 화면만). */
export function renderInRouter(ui: ReactElement) {
  return render(<MemoryRouter>{ui}</MemoryRouter>);
}
