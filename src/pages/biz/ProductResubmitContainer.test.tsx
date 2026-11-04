import { QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiError } from '../../api/apiError';
import { createSubmitAttempts } from '../../api/productSubmitAttempts';
import { IDEMPOTENCY_KEY_HEADER } from '../../api/idempotency';
import { ROUTES } from '../../routes/paths';
import { errorBody, mockApi, type MockApiReply } from '../../test/mockApi';
import { createTestQueryClient } from '../../test/renderWithRoute';
import { MOCK_REJECTED_DRAFT_DETAIL, MOCK_REJECTED_DRAFT_ID } from './companyProductMocks';
import { bizProductEditPath } from './bizProductPaths';
import { ProductResubmitContainer } from './ProductResubmitContainer';
import {
  mockProductResubmitSource,
  type ProductResubmitSource,
  resetMockProductResubmit,
} from './productResubmitMockSource';

function renderResubmit(
  draftId: string,
  source: ProductResubmitSource = mockProductResubmitSource,
) {
  return render(
    <QueryClientProvider client={createTestQueryClient()}>
      <MemoryRouter initialEntries={[bizProductEditPath(draftId)]}>
        <Routes>
          <Route
            path={ROUTES.bizProductEdit.path}
            element={<ProductResubmitContainer source={source} />}
          />
          <Route path={ROUTES.bizAdmin.path} element={<p>기업 관리자 페이지 화면</p>} />
          <Route path={ROUTES.bizCreate.path} element={<p>상품 생성 도우미 화면</p>} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

async function findForm() {
  return screen.findByRole('form', { name: '상품 정보 입력' });
}

function sourceWith(overrides: Partial<ProductResubmitSource>): ProductResubmitSource {
  return { ...mockProductResubmitSource, ...overrides };
}

describe('ROC-47 SCR-022 반려 상품 재요청(목 데이터)', () => {
  beforeEach(() => {
    resetMockProductResubmit();
  });

  it('반려 사유와 반려일을 맨 위에 보이고, 이전에 입력한 내용을 채운다', async () => {
    renderResubmit(MOCK_REJECTED_DRAFT_ID);

    const form = within(await findForm());
    expect(
      form.getByText(
        /반려 사유 \(운영자 · 2026\.10\.26\): 소개문에 실제 상표명이 포함돼 있어요\. — 고친 뒤 ‘수정하고 재요청’을 누르면 다시 검사 후 운영자 승인 대기로 바뀌어요\./,
      ),
    ).toBeInTheDocument();
    expect(form.getByRole('textbox', { name: /상품명/ })).toHaveValue('저당 초코 그래놀라바');
    expect(form.getByRole('combobox', { name: /중분류/ })).toHaveDisplayValue('과자/떡/베이커리');
    expect(form.getByRole('combobox', { name: /소분류/ })).toHaveDisplayValue('쿠키');
    expect(form.getByRole('textbox', { name: /테스트 가격/ })).toHaveValue('2500');
    expect(form.getByRole('textbox', { name: /핵심 특징/ })).toHaveValue(
      '당 줄임 / 초코 / 바삭한 식감',
    );
    expect(form.getByRole('textbox', { name: '상품 상세 설명' })).toHaveValue(
      '당을 줄인 초코 그래놀라바.\n바삭하게 즐기는 간편 간식입니다.',
    );
  });

  it('화면 이름·화면 ID와 단계 표시는 재요청 화면이고, 시작 방식 탭·임시 저장·최종 미리보기는 없다', async () => {
    const { container } = renderResubmit(MOCK_REJECTED_DRAFT_ID);
    await findForm();

    expect(container.querySelector('[data-screen-id="SCR-022"]')).toBeInTheDocument();
    expect(
      screen.getByRole('heading', { level: 1, name: '반려된 상품 수정 · 재요청' }),
    ).toBeInTheDocument();
    expect(
      screen.getByText(/상품 생성 도우미의 작성 화면을 그대로 써서 고칩니다/),
    ).toBeInTheDocument();
    expect(screen.queryByRole('group', { name: '시작 방식' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: '임시 저장' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /최종 미리보기/ })).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: '수정하고 재요청' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: '취소' })).toHaveAttribute('href', '/biz/admin');
    expect(screen.getByRole('list', { name: '진행 단계' })).toHaveTextContent(
      '3/3 · 2차 · 상품 페이지 생성',
    );
  });

  it('수정하고 재요청하면 수정본을 저장한 뒤 진열 요청을 보내고 완료 카드를 보인다', async () => {
    const calls: string[] = [];
    const saveRevision = vi.fn<ProductResubmitSource['saveRevision']>(() => {
      calls.push('save');
      return Promise.resolve({ productCheck: null });
    });
    const submit = vi.fn<ProductResubmitSource['submit']>(() => {
      calls.push('submit');
      return Promise.resolve();
    });
    const resetSubmitKey = vi.fn<ProductResubmitSource['resetSubmitKey']>(() => {
      calls.push('reset');
    });
    renderResubmit(MOCK_REJECTED_DRAFT_ID, sourceWith({ saveRevision, submit, resetSubmitKey }));
    const form = within(await findForm());
    fireEvent.change(form.getByRole('textbox', { name: '상품 상세 설명' }), {
      target: { value: '당을 줄인 초코 그래놀라바. 바삭하게 즐기는 간편 간식입니다.' },
    });

    fireEvent.click(form.getByRole('button', { name: '수정하고 재요청' }));

    expect(
      await screen.findByRole('heading', { name: '진열 요청을 보냈어요' }),
    ).toBeInTheDocument();
    // 새 수정본을 저장하고 이전 진열 요청 키를 버린 다음에 요청을 보낸다.
    expect(calls).toEqual(['save', 'reset', 'submit']);
    expect(saveRevision).toHaveBeenCalledWith(
      MOCK_REJECTED_DRAFT_ID,
      expect.objectContaining({
        name: '저당 초코 그래놀라바',
        categoryId: 102,
        price: 2500,
        totalAmount: 40,
        description: '당을 줄인 초코 그래놀라바. 바삭하게 즐기는 간편 간식입니다.',
        mainProductImageId: MOCK_REJECTED_DRAFT_DETAIL.latestRevision?.mainProductImageId,
      }),
    );
    expect(submit).toHaveBeenCalledExactlyOnceWith(MOCK_REJECTED_DRAFT_ID);
    // 완료 카드의 두 이동: 관리자 페이지에서 상태 보기 / 새 상품 만들기(상품 생성 도우미)
    expect(screen.getByRole('link', { name: '관리자 페이지에서 상태 보기' })).toHaveAttribute(
      'href',
      '/biz/admin',
    );
    fireEvent.click(screen.getByRole('button', { name: '새 상품 만들기' }));
    expect(await screen.findByText('상품 생성 도우미 화면')).toBeInTheDocument();
  });

  it('입력 검사에 걸리면 저장·재요청을 보내지 않고 해당 칸에 오류를 보인다', async () => {
    const saveRevision = vi.fn(() => Promise.resolve({ productCheck: null }));
    renderResubmit(MOCK_REJECTED_DRAFT_ID, sourceWith({ saveRevision }));
    const form = within(await findForm());
    fireEvent.change(form.getByRole('textbox', { name: /상품명/ }), { target: { value: '' } });

    fireEvent.click(form.getByRole('button', { name: '수정하고 재요청' }));

    expect(await form.findAllByText('상품명을 입력해 주세요.')).not.toHaveLength(0);
    expect(saveRevision).not.toHaveBeenCalled();
  });

  it('수정본 저장에 금지어가 걸리면 재요청을 보내지 않고 감지된 표현을 칸에 보인다', async () => {
    const submit = vi.fn(() => Promise.resolve());
    renderResubmit(
      MOCK_REJECTED_DRAFT_ID,
      sourceWith({
        saveRevision: () =>
          Promise.resolve({
            productCheck: {
              result: 'fail',
              hits: [{ text: '농심', field: 'description', start: 0, end: 2 }],
              checkedAt: '2026-11-04T01:00:00Z',
            },
          }),
        submit,
      }),
    );
    const form = within(await findForm());

    fireEvent.click(form.getByRole('button', { name: '수정하고 재요청' }));

    expect(await form.findAllByText(/농심/)).not.toHaveLength(0);
    expect(submit).not.toHaveBeenCalled();
    expect(form.getByRole('button', { name: '수정하고 재요청' })).toBeEnabled();
  });

  it('진열 요청이 거부되면(409 PRODUCT_LISTED) 서버 안내를 보이고 입력은 그대로 둔다', async () => {
    renderResubmit(
      MOCK_REJECTED_DRAFT_ID,
      sourceWith({
        submit: () =>
          Promise.reject(
            new ApiError({
              status: 409,
              code: 'PRODUCT_LISTED',
              message: '진열 중인 상품은 다시 요청할 수 없습니다.',
              requestId: 'req_7f3c21',
            }),
          ),
      }),
    );
    const form = within(await findForm());

    fireEvent.click(form.getByRole('button', { name: '수정하고 재요청' }));

    expect(
      await screen.findByText('진열 중인 상품은 다시 요청할 수 없습니다.'),
    ).toBeInTheDocument();
    expect(screen.getByText(/req_7f3c21/)).toBeInTheDocument();
    expect(form.getByRole('textbox', { name: /상품명/ })).toHaveValue('저당 초코 그래놀라바');
    expect(screen.queryByRole('heading', { name: '진열 요청을 보냈어요' })).not.toBeInTheDocument();
  });

  it('수정본 저장이 실패하면(404 DRAFT_NOT_FOUND) 재요청을 보내지 않는다', async () => {
    const submit = vi.fn(() => Promise.resolve());
    renderResubmit(
      MOCK_REJECTED_DRAFT_ID,
      sourceWith({
        saveRevision: () =>
          Promise.reject(
            new ApiError({ status: 404, code: 'DRAFT_NOT_FOUND', message: '등록 건이 없습니다.' }),
          ),
        submit,
      }),
    );
    const form = within(await findForm());

    fireEvent.click(form.getByRole('button', { name: '수정하고 재요청' }));

    await waitFor(() => expect(screen.getAllByRole('alert').length).toBeGreaterThan(0));
    expect(submit).not.toHaveBeenCalled();
  });

  it('목 서버는 새 수정본을 저장하지 않은 재요청을 409 CONFLICT로 거부한다(반려된 수정본 그대로)', async () => {
    await expect(mockProductResubmitSource.submit(MOCK_REJECTED_DRAFT_ID)).rejects.toMatchObject({
      status: 409,
      code: 'CONFLICT',
    });
  });

  it('취소는 기업 관리자 페이지로 돌아간다', async () => {
    renderResubmit(MOCK_REJECTED_DRAFT_ID);
    await findForm();

    fireEvent.click(screen.getByRole('link', { name: '취소' }));

    expect(await screen.findByText('기업 관리자 페이지 화면')).toBeInTheDocument();
  });
});

describe('ROC-47 SCR-022 반려가 아닌 등록 건은 고치지 않는다(BR-018)', () => {
  it.each([
    ['진열 중(승인)', 'a1000000-0000-4000-8000-000000000003'],
    ['승인 대기', 'a1000000-0000-4000-8000-000000000001'],
    ['요청 전', 'a1000000-0000-4000-8000-000000000005'],
  ])('%s 등록 건은 입력 화면 대신 안내를 보인다', async (_name, draftId) => {
    renderResubmit(draftId);

    expect(await screen.findByText(/반려된 상품만 수정·재요청할 수 있어요/)).toBeInTheDocument();
    expect(screen.queryByRole('form', { name: '상품 정보 입력' })).not.toBeInTheDocument();
    expect(screen.getByRole('link', { name: '기업 관리자 페이지로' })).toHaveAttribute(
      'href',
      '/biz/admin',
    );
  });

  it('없는 등록 건은 찾을 수 없다는 안내를 보인다', async () => {
    renderResubmit('00000000-0000-4000-8000-000000000000');

    expect(await screen.findByText(/등록 건을 찾을 수 없어요/)).toBeInTheDocument();
  });

  it('불러오는 동안은 제목과 로딩 안내를 보인다', () => {
    renderResubmit(MOCK_REJECTED_DRAFT_ID, sourceWith({ loadDetail: () => new Promise(() => {}) }));

    expect(
      screen.getByRole('heading', { level: 1, name: '반려된 상품 수정 · 재요청' }),
    ).toBeInTheDocument();
    expect(screen.getByRole('status')).toHaveTextContent('등록 건을 불러오는 중');
  });

  it('조회가 실패하면 오류 안내와 다시 시도를 보인다', async () => {
    const loadDetail = vi
      .fn<ProductResubmitSource['loadDetail']>()
      .mockRejectedValueOnce(new Error('network'))
      .mockResolvedValue(MOCK_REJECTED_DRAFT_DETAIL);
    renderResubmit(MOCK_REJECTED_DRAFT_ID, sourceWith({ loadDetail }));

    expect(await screen.findByRole('alert')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: '다시 시도' }));

    expect(await findForm()).toBeInTheDocument();
  });
});

/*
 * 진열 요청 Idempotency-Key 흐름(frontend ADR 2026-11-04-product-submit-idempotency-key).
 * 키는 실제 createSubmitAttempts가 정하고, 가짜 서버(mockApi)가 진열 요청 응답을 돌려준다.
 */
describe('ROC-47 SCR-022 재요청의 Idempotency-Key', () => {
  const SUBMITTED = {
    productReviewId: '9a1d2c3b-0000-4000-8000-000000000002',
    productDraftId: MOCK_REJECTED_DRAFT_ID,
    status: 'pending',
    message: '운영자 승인 후 장보기에 진열됩니다.',
  };
  const created: MockApiReply = { status: 201, data: SUBMITTED };
  let server: ReturnType<typeof mockApi> | undefined;

  afterEach(() => {
    server?.restore();
    server = undefined;
  });

  function setup(...replies: MockApiReply[]) {
    let index = 0;
    server = mockApi(() => replies[Math.min(index++, replies.length - 1)]);
    const attempts = createSubmitAttempts();
    const saveRevision = vi.fn<ProductResubmitSource['saveRevision']>(() =>
      Promise.resolve({ productCheck: null }),
    );
    renderResubmit(
      MOCK_REJECTED_DRAFT_ID,
      sourceWith({
        saveRevision,
        submit: async (id) => {
          await attempts.submit(id);
        },
        resetSubmitKey: attempts.reset,
      }),
    );
    return { saveRevision };
  }

  const sentKeys = () =>
    server?.calls.map((call) => call.headers.get(IDEMPOTENCY_KEY_HEADER)) ?? [];

  /** 누르고, 진열 요청 응답이 오고 버튼이 다시 눌릴 수 있을 때까지 기다린다. */
  async function pressAndSettle(expectedCalls: number) {
    fireEvent.click(await screen.findByRole('button', { name: '수정하고 재요청' }));
    await waitFor(() => expect(server?.calls).toHaveLength(expectedCalls));
    await waitFor(() =>
      expect(screen.getByRole('button', { name: '수정하고 재요청' })).toBeEnabled(),
    );
  }

  it.each([
    ['연결 실패', 'network-error' as MockApiReply],
    ['5xx', { status: 500, data: errorBody('INTERNAL_ERROR', '서버 오류') } as MockApiReply],
  ])(
    '제출 결과를 모르는 상태(%s)에서 그대로 다시 누르면 저장하지 않고 같은 키로 제출한다',
    async (_name, unknown) => {
      const { saveRevision } = setup(unknown, created);

      await findForm();
      await pressAndSettle(1);
      fireEvent.click(screen.getByRole('button', { name: '수정하고 재요청' }));

      expect(
        await screen.findByRole('heading', { name: '진열 요청을 보냈어요' }),
      ).toBeInTheDocument();
      expect(saveRevision).toHaveBeenCalledTimes(1);
      const [first, second] = sentKeys();
      expect(server?.calls).toHaveLength(2);
      expect(second).toBe(first);
    },
  );

  it('결과를 모른 뒤 입력을 고치면 다시 저장하고 새 키로 제출한다', async () => {
    const { saveRevision } = setup('network-error', created);

    await findForm();
    await pressAndSettle(1);
    fireEvent.change(screen.getByRole('textbox', { name: '상품 상세 설명' }), {
      target: { value: '당을 줄인 초코 그래놀라바. 고쳐 쓴 설명입니다.' },
    });
    fireEvent.click(screen.getByRole('button', { name: '수정하고 재요청' }));

    expect(
      await screen.findByRole('heading', { name: '진열 요청을 보냈어요' }),
    ).toBeInTheDocument();
    expect(saveRevision).toHaveBeenCalledTimes(2);
    const [first, second] = sentKeys();
    expect(second).not.toBe(first);
  });

  it('업무 오류(4xx)를 받은 뒤에는 다시 저장하고 새 키로 제출한다', async () => {
    const { saveRevision } = setup(
      { status: 409, data: errorBody('CONFLICT', '요청을 처리할 수 없는 상태입니다.') },
      created,
    );

    await findForm();
    await pressAndSettle(1);
    fireEvent.click(screen.getByRole('button', { name: '수정하고 재요청' }));

    expect(
      await screen.findByRole('heading', { name: '진열 요청을 보냈어요' }),
    ).toBeInTheDocument();
    expect(saveRevision).toHaveBeenCalledTimes(2);
    const [first, second] = sentKeys();
    expect(second).not.toBe(first);
  });
});
