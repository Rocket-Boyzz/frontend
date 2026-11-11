import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { describe, expect, it, vi } from 'vitest';
import { MOCK_COMPANY_PRODUCT_ROWS } from './companyProductMocks';
import { countCompanyProducts } from './companyProductRows';
import type { CompanyProductRow, HideProductOutcome } from './companyProductTypes';
import { CompanyProductsPage, type CompanyProductsPageProps } from './CompanyProductsPage';

const [PENDING, REJECTED, LISTED, LISTED_2, DRAFT, HIDDEN] = MOCK_COMPANY_PRODUCT_ROWS;

function renderPage(props: Partial<CompanyProductsPageProps> = {}) {
  const onHide = vi.fn<CompanyProductsPageProps['onHide']>(() =>
    Promise.resolve<HideProductOutcome>({ status: 'hidden' }),
  );
  const view = render(
    <MemoryRouter>
      <CompanyProductsPage
        rows={MOCK_COMPANY_PRODUCT_ROWS}
        counts={countCompanyProducts(MOCK_COMPANY_PRODUCT_ROWS)}
        onHide={onHide}
        {...props}
      />
    </MemoryRouter>,
  );
  return { ...view, onHide };
}

/** 데스크톱 표의 한 줄. 모바일 카드는 같은 내용이 따로 있어(CSS로 하나만 보인다) 표로 좁혀서 본다. */
function tableRow(name: string) {
  const table = screen.getByRole('table', { name: '우리 회사 상품 목록' });
  return within(within(table).getByText(name).closest('tr')!);
}

function cardOf(name: string) {
  const list = screen.getByRole('list', { name: '우리 회사 상품 카드 목록' });
  return within(
    within(list)
      .getAllByRole('listitem')
      .find((item) => within(item).queryByText(name))!,
  );
}

describe('ROC-47 SCR-016 상태별 버튼(BR-018)', () => {
  it('반려는 사유 확인·수정(재요청 화면으로 이동)만 있고 진열 중단은 없다', () => {
    renderPage();

    const row = tableRow(REJECTED.name);
    expect(row.getByRole('link', { name: `${REJECTED.name} 사유 확인 · 수정` })).toHaveAttribute(
      'href',
      `/biz/products/${REJECTED.draftId}/edit`,
    );
    expect(row.queryByRole('button')).not.toBeInTheDocument();
  });

  it('진열 중에는 진열 중단과 대시보드만 있고 수정 버튼은 없다', () => {
    renderPage();

    const row = tableRow(LISTED.name);
    expect(row.getByRole('button', { name: `${LISTED.name} 진열 중단` })).toBeInTheDocument();
    expect(row.getByRole('link', { name: `${LISTED.name} 대시보드` })).toHaveAttribute(
      'href',
      '/biz/admin?tab=dashboard',
    );
    expect(row.queryByRole('button', { name: /수정/ })).not.toBeInTheDocument();
    expect(row.queryByRole('link', { name: /수정/ })).not.toBeInTheDocument();
  });

  it('요청 전은 이어서 작성(상품 생성 도우미)만 있다', () => {
    renderPage();

    const row = tableRow(DRAFT.name);
    expect(row.getByRole('link', { name: `${DRAFT.name} 이어서 작성` })).toHaveAttribute(
      'href',
      '/biz/create',
    );
    expect(row.queryByRole('button')).not.toBeInTheDocument();
  });

  it('승인 대기에는 누를 수 있는 행동이 없다', () => {
    renderPage();

    const row = tableRow(PENDING.name);
    expect(row.queryByRole('button')).not.toBeInTheDocument();
    expect(row.queryByRole('link')).not.toBeInTheDocument();
  });

  it('내린 상품은 대시보드만 있고 다시 진열하는 버튼은 없다', () => {
    renderPage();

    const row = tableRow(HIDDEN.name);
    expect(row.getByRole('link', { name: `${HIDDEN.name} 대시보드` })).toBeInTheDocument();
    expect(row.queryByRole('button')).not.toBeInTheDocument();
  });

  it('모바일 카드도 같은 상태에서 같은 버튼만 보인다', () => {
    renderPage();

    expect(
      cardOf(REJECTED.name).getByRole('link', { name: `${REJECTED.name} 사유 확인 · 수정` }),
    ).toBeInTheDocument();
    expect(
      cardOf(LISTED_2.name).getByRole('button', { name: `${LISTED_2.name} 진열 중단` }),
    ).toBeInTheDocument();
    expect(cardOf(LISTED_2.name).queryByRole('button', { name: /수정/ })).not.toBeInTheDocument();
  });
});

describe('ROC-47 SCR-016 상태 표시', () => {
  it('요청 상태와 진열 상태를 나눠 배지로 보이고 반려 사유를 진열 상태 칸에 보인다', () => {
    renderPage();

    const rejected = tableRow(REJECTED.name);
    expect(rejected.getByText('반려')).toBeInTheDocument();
    expect(rejected.getByText('진열 전')).toBeInTheDocument();
    expect(
      rejected.getByText('반려 사유: 소개문에 실제 상표명이 포함돼 있어요.'),
    ).toBeInTheDocument();

    const listed = tableRow(LISTED.name);
    expect(listed.getByText('승인')).toBeInTheDocument();
    expect(listed.getByText('진열 중')).toBeInTheDocument();
    expect(listed.getByText('2026.10.24 진열 시작 · 반응 수집 중')).toBeInTheDocument();

    expect(tableRow(HIDDEN.name).getByText('진열 중단')).toBeInTheDocument();
    expect(tableRow(PENDING.name).getByText('승인 대기')).toBeInTheDocument();
    expect(tableRow(DRAFT.name).getByText('요청 전')).toBeInTheDocument();
  });

  it('상태별 건수 카드를 보인다(진열 중은 내린 상품을 세지 않는다)', () => {
    renderPage();

    const cards = within(screen.getByRole('list', { name: '상태별 건수' }));
    const countOf = (label: string) =>
      within(cards.getByText(label).closest('li')!).getAllByText(/^\d+$/)[0].textContent;
    expect(countOf('승인 대기')).toBe('1');
    expect(countOf('진열 중')).toBe('2');
    expect(countOf('반려')).toBe('1');
    expect(countOf('요청 전')).toBe('1');
  });

  it('요청일은 Asia/Seoul 날짜·시각이고, 요청 전은 요청일이 없다', () => {
    renderPage();

    expect(tableRow(PENDING.name).getByText('2026.10.27 10:00')).toBeInTheDocument();
    expect(tableRow(DRAFT.name).getByText('—')).toBeInTheDocument();
  });
});

describe('ROC-47 SCR-016 진열 중단 확인 모달', () => {
  function openHideModal() {
    const result = renderPage();
    const button = within(screen.getByRole('table', { name: '우리 회사 상품 목록' })).getByRole(
      'button',
      { name: `${LISTED.name} 진열 중단` },
    );
    button.focus();
    fireEvent.click(button);
    return { ...result, button };
  }

  it('진열 중단을 누르면 상품 이름이 든 확인 모달이 열리고, 취소하면 닫히며 포커스가 버튼으로 돌아온다', () => {
    const { onHide, button } = openHideModal();

    const dialog = screen.getByRole('dialog', { name: `‘${LISTED.name}’ 진열을 중단할까요?` });
    expect(dialog).toHaveAccessibleDescription(/운영자 승인 없이 바로 적용됩니다/);

    fireEvent.click(within(dialog).getByRole('button', { name: '취소' }));

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(onHide).not.toHaveBeenCalled();
    expect(button).toHaveFocus();
  });

  it('Esc로도 닫히고 내리기를 보내지 않는다', () => {
    const { onHide } = openHideModal();

    fireEvent.keyDown(screen.getByRole('dialog'), { key: 'Escape' });

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(onHide).not.toHaveBeenCalled();
  });

  it('확인하면 그 상품의 productId로 내리기를 부르고, 성공하면 모달을 닫고 알림을 보인다', async () => {
    const { onHide } = openHideModal();

    fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: '진열 중단' }));

    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    expect(onHide).toHaveBeenCalledExactlyOnceWith(LISTED.productId);
    expect(screen.getByRole('status')).toHaveTextContent(
      `‘${LISTED.name}’ 진열을 중단했어요 · 장보기에서 바로 빠졌어요`,
    );
  });

  // TC 시나리오 없음: ROC-273 — 진열 중단 확인 모달의 첫 포커스는 취소 버튼이고, 처리·오류 뒤에도 포커스가 모달 안에 남는다
  it('ROC-273: 진열 중단 확인 모달은 첫 포커스가 취소 버튼이고, 처리 중·실패 뒤에도 포커스를 잃지 않는다', async () => {
    let finish: (outcome: HideProductOutcome) => void = () => {};
    const onHide = vi.fn(
      () =>
        new Promise<HideProductOutcome>((resolve) => {
          finish = resolve;
        }),
    );
    renderPage({ onHide });
    fireEvent.click(
      within(screen.getByRole('table', { name: '우리 회사 상품 목록' })).getByRole('button', {
        name: `${LISTED.name} 진열 중단`,
      }),
    );
    const dialog = screen.getByRole('dialog');
    expect(within(dialog).getByRole('button', { name: '취소' })).toHaveFocus();

    const confirm = within(dialog).getByRole('button', { name: '진열 중단' });
    confirm.focus();
    fireEvent.click(confirm);
    const busy = within(dialog).getByRole('button', { name: '중단하는 중…' });
    expect(busy).toHaveFocus();

    await act(async () =>
      finish({ status: 'failed', error: { message: '다른 기업의 상품이에요.' } }),
    );
    expect(await screen.findByRole('alert')).toHaveTextContent('다른 기업의 상품이에요.');
    expect(
      within(screen.getByRole('dialog')).getByRole('button', { name: '진열 중단' }),
    ).toHaveFocus();
  });

  it('처리하는 동안 버튼을 막아 두 번 보내지 않고, 모달을 닫지 않는다', async () => {
    let finish: (outcome: HideProductOutcome) => void = () => {};
    const onHide = vi.fn(
      () =>
        new Promise<HideProductOutcome>((resolve) => {
          finish = resolve;
        }),
    );
    renderPage({ onHide });
    fireEvent.click(
      within(screen.getByRole('table', { name: '우리 회사 상품 목록' })).getByRole('button', {
        name: `${LISTED.name} 진열 중단`,
      }),
    );
    const dialog = screen.getByRole('dialog');

    fireEvent.click(within(dialog).getByRole('button', { name: '진열 중단' }));

    const busyButton = within(dialog).getByRole('button', { name: '중단하는 중…' });
    expect(busyButton).toHaveAttribute('aria-disabled', 'true');
    fireEvent.click(busyButton);
    fireEvent.keyDown(dialog, { key: 'Escape' });
    expect(onHide).toHaveBeenCalledTimes(1);
    expect(screen.getByRole('dialog')).toBeInTheDocument();

    await act(async () => finish({ status: 'hidden' }));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('서버가 거부하면 모달에 안내를 보이고 다시 누를 수 있다(요청 ID 포함)', async () => {
    const onHide = vi.fn(() =>
      Promise.resolve<HideProductOutcome>({
        status: 'failed',
        error: { message: '다른 기업의 상품이에요.', requestId: 'req_7f3c21' },
      }),
    );
    renderPage({ onHide });
    fireEvent.click(
      within(screen.getByRole('table', { name: '우리 회사 상품 목록' })).getByRole('button', {
        name: `${LISTED.name} 진열 중단`,
      }),
    );

    fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: '진열 중단' }));

    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent('다른 기업의 상품이에요.');
    expect(alert).toHaveTextContent('req_7f3c21');
    expect(
      within(screen.getByRole('dialog')).getByRole('button', { name: '진열 중단' }),
    ).not.toHaveAttribute('aria-disabled', 'true');
  });

  it('서버 문구가 없는 실패는 기본 안내를 보인다', async () => {
    const onHide = vi.fn(() =>
      Promise.resolve<HideProductOutcome>({ status: 'failed', error: {} }),
    );
    renderPage({ onHide });
    fireEvent.click(
      within(screen.getByRole('table', { name: '우리 회사 상품 목록' })).getByRole('button', {
        name: `${LISTED.name} 진열 중단`,
      }),
    );

    fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: '진열 중단' }));

    expect(await screen.findByRole('alert')).toHaveTextContent(
      '진열을 중단하지 못했어요. 잠시 후 다시 시도해 주세요.',
    );
  });

  it('요청이 예기치 않게 실패해도(예외) 기본 안내를 보이고 화면이 멈추지 않는다', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const onHide = vi.fn(() => Promise.reject(new Error('boom')));
    renderPage({ onHide });
    fireEvent.click(
      within(screen.getByRole('table', { name: '우리 회사 상품 목록' })).getByRole('button', {
        name: `${LISTED.name} 진열 중단`,
      }),
    );

    fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: '진열 중단' }));

    expect(await screen.findByRole('alert')).toHaveTextContent('진열을 중단하지 못했어요');
    warn.mockRestore();
  });
});

describe('ROC-47 SCR-016 빈 결과·불러오는 중·오류', () => {
  it('목록이 비면 이유와 상품 생성 도우미로 가는 다음 행동을 보이고, 건수는 모두 0이다', () => {
    renderPage({
      rows: [],
      counts: countCompanyProducts([]),
    });

    expect(screen.getByRole('heading', { name: '아직 등록한 상품이 없어요' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: '상품 생성 도우미로 시작' })).toHaveAttribute(
      'href',
      '/biz/create',
    );
    expect(screen.queryByRole('table')).not.toBeInTheDocument();
    expect(screen.queryByText('운영자 검토 중')).not.toBeInTheDocument();
  });

  it('불러오는 중에는 자리표시와 로딩 안내를 보이고 목록은 그리지 않는다', () => {
    renderPage({ rows: undefined, counts: undefined, isLoading: true });

    expect(screen.getByRole('status')).toHaveTextContent('상품 목록을 불러오는 중');
    expect(screen.queryByRole('table')).not.toBeInTheDocument();
  });

  it('조회에 실패하면 오류 안내와 다시 시도를 보이고 건수 카드는 그리지 않는다', () => {
    const onRetry = vi.fn();
    renderPage({
      rows: undefined,
      counts: undefined,
      error: { requestId: 'req_7f3c21' },
      onRetry,
    });

    const alert = screen.getByRole('alert');
    expect(alert).toHaveTextContent('상품 목록을 불러오지 못했어요');
    expect(alert).toHaveTextContent('req_7f3c21');
    expect(screen.queryByRole('list', { name: '상태별 건수' })).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: '다시 시도' }));
    expect(onRetry).toHaveBeenCalledTimes(1);
  });
});

describe('ROC-47 SCR-016 목록 다시 받기 실패', () => {
  it('받아 둔 목록은 그대로 두고 최신이 아닐 수 있다는 안내와 다시 시도를 보인다', () => {
    const onRetry = vi.fn();
    renderPage({ refreshError: { requestId: 'req_7f3c21' }, onRetry });

    expect(screen.getByText(/목록을 새로 불러오지 못했어요/)).toBeInTheDocument();
    expect(screen.getByText(/req_7f3c21/)).toBeInTheDocument();
    expect(screen.getByRole('table', { name: '우리 회사 상품 목록' })).toBeInTheDocument();
    expect(screen.getByRole('list', { name: '상태별 건수' })).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: '다시 시도' }));
    expect(onRetry).toHaveBeenCalledTimes(1);
  });
});

describe('ROC-47 SCR-016 진열 중 수정 요청은 만들지 않는다(BR-018)', () => {
  it('"수정 요청"·"수정 검수 중"·"요청 내용 보기"가 어디에도 없다', () => {
    renderPage();

    expect(screen.queryByText(/수정 요청/)).not.toBeInTheDocument();
    expect(screen.queryByText(/수정 검수 중/)).not.toBeInTheDocument();
    expect(screen.queryByText(/요청 내용 보기/)).not.toBeInTheDocument();
  });
});

/** 모든 행이 같은 모양으로 그려지는지(키가 겹치지 않는지) 확인하는 보조. */
describe('ROC-47 SCR-016 목록 줄', () => {
  it('등록 건마다 표와 카드에 한 줄씩 그린다', () => {
    renderPage();

    const rows: readonly CompanyProductRow[] = MOCK_COMPANY_PRODUCT_ROWS;
    const table = screen.getByRole('table', { name: '우리 회사 상품 목록' });
    expect(within(table).getAllByRole('row')).toHaveLength(rows.length + 1);
    expect(
      within(screen.getByRole('list', { name: '우리 회사 상품 카드 목록' })).getAllByRole(
        'listitem',
      ),
    ).toHaveLength(rows.length);
  });
});
