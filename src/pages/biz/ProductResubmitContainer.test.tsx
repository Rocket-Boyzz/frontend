import {
  focusManager,
  onlineManager,
  QueryClientProvider,
  type QueryClient,
} from '@tanstack/react-query';
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { IDEMPOTENCY_KEY_HEADER } from '../../api/idempotency';
import { serveCompanyProductsApi } from '../../test/companyProductsApi';
import { errorBody, type MockApiCall, type MockApiReply } from '../../test/mockApi';
import { createTestQueryClient } from '../../test/renderWithRoute';
import { ROUTES } from '../../routes/paths';
import { bizProductEditPath } from './bizProductPaths';
import { MOCK_REJECTED_DRAFT_DETAIL, MOCK_REJECTED_DRAFT_ID } from './companyProductMocks';
import { COMPANY_PRODUCT_ROWS_QUERY_KEY } from './companyProductQueries';
import { MOCK_CATEGORIES } from './productCreateMocks';
import { ProductResubmitContainer } from './ProductResubmitContainer';
import type { ProductResubmitSource } from './productResubmitSource';

const SUBMITTED = {
  productReviewId: '9a1d2c3b-0000-4000-8000-000000000002',
  productDraftId: MOCK_REJECTED_DRAFT_ID,
  status: 'pending',
  message: '운영자 승인 후 장보기에 진열됩니다.',
};

let server: ReturnType<typeof serveCompanyProductsApi> | undefined;

afterEach(() => {
  server?.restore();
  server = undefined;
  vi.restoreAllMocks();
});

function renderResubmit(
  draftId: string,
  { source, queryClient = createTestQueryClient() }: RenderOptions = {},
) {
  return render(
    <QueryClientProvider client={queryClient}>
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

interface RenderOptions {
  /** 없으면 실제 API 출처(가짜 백엔드가 응답한다). */
  source?: ProductResubmitSource;
  queryClient?: QueryClient;
}

/** 이 응답 목록을 요청마다 순서대로 돌려준다. 해당 요청이 아니면 가짜 백엔드가 처리한다. */
function replyInOrder(
  matches: (call: MockApiCall) => boolean,
  ...replies: MockApiReply[]
): (call: MockApiCall) => MockApiReply | undefined {
  let index = 0;
  return (call) => (matches(call) ? replies[Math.min(index++, replies.length - 1)] : undefined);
}

const isSubmit = (call: MockApiCall) => call.method === 'POST' && call.url.endsWith('/submit');
const isRevision = (call: MockApiCall) => call.method === 'POST' && call.url.endsWith('/revisions');

const submitCalls = () => server?.calls.filter(isSubmit) ?? [];
const submitKeys = () => submitCalls().map((call) => call.headers.get(IDEMPOTENCY_KEY_HEADER));

async function findForm() {
  return screen.findByRole('form', { name: '상품 정보 입력' });
}

function pressResubmit() {
  fireEvent.click(screen.getByRole('button', { name: '수정하고 재요청' }));
}

describe('ROC-48 SCR-022 반려 상품 재요청(API 연동)', () => {
  it('등록 건 id 주소로 상세를 불러 반려 사유와 반려일을 맨 위에 보이고, 이전에 입력한 내용을 채운다', async () => {
    server = serveCompanyProductsApi();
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
    expect(form.getByRole('textbox', { name: '상품 상세 설명' })).toHaveValue(
      '당을 줄인 초코 그래놀라바.\n바삭하게 즐기는 간편 간식입니다.',
    );
    expect(server.calls.some((call) => call.url === `/product-drafts/${MOCK_REJECTED_DRAFT_ID}`));
    expect(server.calls.map((call) => call.url)).toContain('/categories');
  });

  it('이전 대표 이미지는 주소를 몰라 빈 src의 img를 그리지 않고 틀만 둔다', async () => {
    server = serveCompanyProductsApi();
    const { container } = renderResubmit(MOCK_REJECTED_DRAFT_ID);
    await findForm();

    expect(container.querySelector('img[src=""]')).not.toBeInTheDocument();
    expect(screen.getByText('이전에 올린 대표 이미지')).toBeInTheDocument();
  });

  it('화면 이름·화면 ID와 단계 표시는 재요청 화면이고, 시작 방식 탭·임시 저장·최종 미리보기는 없다', async () => {
    server = serveCompanyProductsApi();
    const { container } = renderResubmit(MOCK_REJECTED_DRAFT_ID);
    await findForm();

    expect(container.querySelector('[data-screen-id="SCR-022"]')).toBeInTheDocument();
    expect(
      screen.getByRole('heading', { level: 1, name: '반려된 상품 수정 · 재요청' }),
    ).toBeInTheDocument();
    expect(screen.queryByRole('group', { name: '시작 방식' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: '임시 저장' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /최종 미리보기/ })).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: '수정하고 재요청' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: '취소' })).toHaveAttribute('href', '/biz/admin');
  });

  it('고른 소분류의 가격 참고를 GET /categories/{id}/price-stats로 불러와 보인다', async () => {
    server = serveCompanyProductsApi();
    renderResubmit(MOCK_REJECTED_DRAFT_ID);
    const form = within(await findForm());

    fireEvent.change(form.getByRole('combobox', { name: /소분류/ }), { target: { value: '101' } });

    expect((await screen.findAllByText(/중앙값 4,350원/)).length).toBeGreaterThan(0);
    expect(server.calls.map((call) => call.url)).toContain('/categories/101/price-stats');
  });

  it('수정하고 재요청하면 수정본을 저장한 뒤 새 키로 진열 요청을 보내고, 완료 카드와 승인 대기를 보인다', async () => {
    server = serveCompanyProductsApi();
    const queryClient = createTestQueryClient();
    queryClient.setQueryData(COMPANY_PRODUCT_ROWS_QUERY_KEY, []);
    renderResubmit(MOCK_REJECTED_DRAFT_ID, { queryClient });
    const form = within(await findForm());
    fireEvent.change(form.getByRole('textbox', { name: '상품 상세 설명' }), {
      target: { value: '당을 줄인 초코 그래놀라바. 바삭하게 즐기는 간편 간식입니다.' },
    });

    pressResubmit();

    expect(
      await screen.findByRole('heading', { name: '진열 요청을 보냈어요' }),
    ).toBeInTheDocument();
    const writes = server.calls.filter((call) => call.method === 'POST');
    expect(writes.map((call) => call.url)).toEqual([
      `/product-drafts/${MOCK_REJECTED_DRAFT_ID}/revisions`,
      `/product-drafts/${MOCK_REJECTED_DRAFT_ID}/submit`,
    ]);
    expect(writes[0].body).toMatchObject({
      name: '저당 초코 그래놀라바',
      categoryId: 102,
      price: 2500,
      totalAmount: 40,
      description: '당을 줄인 초코 그래놀라바. 바삭하게 즐기는 간편 간식입니다.',
      mainProductImageId: MOCK_REJECTED_DRAFT_DETAIL.latestRevision?.mainProductImageId,
    });
    expect(submitKeys()[0]).toMatch(/^submit-/);
    // 상품 관리 목록(승인 대기로 바뀜)은 다음에 열 때 다시 받도록 표시한다.
    expect(queryClient.getQueryState(COMPANY_PRODUCT_ROWS_QUERY_KEY)?.isInvalidated).toBe(true);
    expect(screen.getByRole('link', { name: '관리자 페이지에서 상태 보기' })).toHaveAttribute(
      'href',
      '/biz/admin',
    );
    fireEvent.click(screen.getByRole('button', { name: '새 상품 만들기' }));
    expect(await screen.findByText('상품 생성 도우미 화면')).toBeInTheDocument();
  });

  it('재요청이 접수된 뒤 창 초점·네트워크 재연결이 있어도 등록 건을 다시 받지 않아 완료 카드가 그대로다', async () => {
    server = serveCompanyProductsApi();
    renderResubmit(MOCK_REJECTED_DRAFT_ID);
    await findForm();
    pressResubmit();
    await screen.findByRole('heading', { name: '진열 요청을 보냈어요' });
    const detailUrl = `/product-drafts/${MOCK_REJECTED_DRAFT_ID}`;
    const detailCalls = () =>
      server?.calls.filter((call) => call.method === 'GET' && call.url === detailUrl).length;
    const before = detailCalls();

    act(() => {
      onlineManager.setOnline(false);
      onlineManager.setOnline(true);
      focusManager.setFocused(false);
      focusManager.setFocused(true);
    });
    await new Promise((resolve) => setTimeout(resolve, 50));

    expect(detailCalls()).toBe(before);
    expect(screen.getByRole('heading', { name: '진열 요청을 보냈어요' })).toBeInTheDocument();
    expect(screen.queryByText(/반려된 상품만 수정·재요청할 수 있어요/)).not.toBeInTheDocument();
  });

  it('입력 검사에 걸리면 저장·재요청을 보내지 않고 해당 칸에 오류를 보인다', async () => {
    server = serveCompanyProductsApi();
    renderResubmit(MOCK_REJECTED_DRAFT_ID);
    const form = within(await findForm());
    fireEvent.change(form.getByRole('textbox', { name: /상품명/ }), { target: { value: '' } });

    pressResubmit();

    expect(await form.findAllByText('상품명을 입력해 주세요.')).not.toHaveLength(0);
    expect(server.calls.filter((call) => call.method === 'POST')).toHaveLength(0);
  });

  it('수정본 저장에 금지어가 걸리면 재요청을 보내지 않고 감지된 표현을 칸에 보인다(CONTENT_CHECK_FAILED 흐름)', async () => {
    server = serveCompanyProductsApi({
      override: replyInOrder(isRevision, {
        status: 201,
        data: {
          id: 'd4',
          revisionNo: 3,
          productCheck: {
            result: 'fail',
            hits: [{ text: '농심', field: 'description', start: 0, end: 2 }],
            checkedAt: '2026-11-09T01:00:00Z',
          },
          createdAt: '2026-11-09T01:00:00Z',
        },
      }),
    });
    renderResubmit(MOCK_REJECTED_DRAFT_ID);
    const form = within(await findForm());

    pressResubmit();

    expect((await form.findAllByText(/농심/)).length).toBeGreaterThan(0);
    expect(submitCalls()).toHaveLength(0);
    expect(form.getByRole('button', { name: '수정하고 재요청' })).toBeEnabled();
  });

  it('진열 요청에서 금지어(400 CONTENT_CHECK_FAILED)가 걸리면 감지된 표현을 칸에 보인다', async () => {
    server = serveCompanyProductsApi({
      override: replyInOrder(isSubmit, {
        status: 400,
        data: errorBody('CONTENT_CHECK_FAILED', '최신 수정본에 금지어가 남아 있습니다.', {
          hits: [{ text: '농심', field: 'description', start: 0, end: 2 }],
        }),
      }),
    });
    renderResubmit(MOCK_REJECTED_DRAFT_ID);
    const form = within(await findForm());

    pressResubmit();

    expect((await form.findAllByText(/농심/)).length).toBeGreaterThan(0);
    expect(screen.queryByRole('heading', { name: '진열 요청을 보냈어요' })).not.toBeInTheDocument();
  });

  it('수정본 저장이 필수값 누락(400 REQUIRED_FIELD_MISSING)이면 details.fields의 칸에 보이고 진열 요청은 없다', async () => {
    server = serveCompanyProductsApi({
      override: replyInOrder(isRevision, {
        status: 400,
        data: errorBody('REQUIRED_FIELD_MISSING', '필수 항목이 비어 있습니다.', {
          fields: [{ field: 'keyFeatures', reason: '핵심 특징을 입력해 주세요.' }],
        }),
      }),
    });
    renderResubmit(MOCK_REJECTED_DRAFT_ID);
    const form = within(await findForm());

    pressResubmit();

    expect(await form.findByText('핵심 특징을 입력해 주세요.')).toBeInTheDocument();
    expect(form.getByRole('textbox', { name: /핵심 특징/ })).toHaveFocus();
    expect(submitCalls()).toHaveLength(0);
  });

  it('진열 요청이 필수값 누락(400 REQUIRED_FIELD_MISSING)이면 해당 입력칸에 보이고 위 안내는 두지 않는다', async () => {
    server = serveCompanyProductsApi({
      override: replyInOrder(isSubmit, {
        status: 400,
        data: errorBody('REQUIRED_FIELD_MISSING', '필수 항목이 비어 있습니다.', {
          fields: [{ field: 'unitLabel', reason: '용량·구성을 입력해 주세요.' }],
        }),
      }),
    });
    renderResubmit(MOCK_REJECTED_DRAFT_ID);
    const form = within(await findForm());

    pressResubmit();

    expect(await form.findByText('용량·구성을 입력해 주세요.')).toBeInTheDocument();
    expect(screen.queryByText('필수 항목이 비어 있습니다.')).not.toBeInTheDocument();
    expect(form.getByRole('textbox', { name: /용량/ })).toHaveFocus();
  });

  it('진열 요청이 거부되면(409 PRODUCT_LISTED) 서버 안내와 requestId를 보이고 입력은 그대로 둔다', async () => {
    server = serveCompanyProductsApi({
      override: replyInOrder(isSubmit, {
        status: 409,
        data: errorBody('PRODUCT_LISTED', '진열 중인 상품은 다시 요청할 수 없습니다.'),
      }),
    });
    renderResubmit(MOCK_REJECTED_DRAFT_ID);
    const form = within(await findForm());

    pressResubmit();

    expect(
      await screen.findByText('진열 중인 상품은 다시 요청할 수 없습니다.'),
    ).toBeInTheDocument();
    expect(screen.getByText(/req_test/)).toBeInTheDocument();
    expect(form.getByRole('textbox', { name: /상품명/ })).toHaveValue('저당 초코 그래놀라바');
    expect(screen.queryByRole('heading', { name: '진열 요청을 보냈어요' })).not.toBeInTheDocument();
  });

  it('반려된 수정본 그대로라는 거부(409 CONFLICT)는 고쳐 저장하라는 안내를 보인다', async () => {
    server = serveCompanyProductsApi({
      override: replyInOrder(isSubmit, {
        status: 409,
        data: errorBody('CONFLICT', '반려된 내용 그대로는 다시 요청할 수 없습니다.'),
      }),
    });
    renderResubmit(MOCK_REJECTED_DRAFT_ID);
    await findForm();

    pressResubmit();

    expect(
      await screen.findByText(/반려된 내용 그대로는 다시 요청할 수 없습니다\./),
    ).toBeInTheDocument();
    expect(screen.getByText(/고쳐 저장한 뒤 다시 요청해 주세요/)).toBeInTheDocument();
  });

  it('가짜 서버는 새 수정본 없이 보낸 재요청을 409 CONFLICT로 거부한다(반려된 수정본 그대로)', async () => {
    server = serveCompanyProductsApi();
    const { createApiProductResubmitSource } = await import('./productResubmitSource');

    await expect(
      createApiProductResubmitSource().submit(MOCK_REJECTED_DRAFT_ID),
    ).rejects.toMatchObject({ status: 409, code: 'CONFLICT' });
  });

  it('수정본 저장이 실패하면(404 DRAFT_NOT_FOUND) 재요청을 보내지 않는다', async () => {
    server = serveCompanyProductsApi({
      override: replyInOrder(isRevision, {
        status: 404,
        data: errorBody('DRAFT_NOT_FOUND', '등록 건이 없습니다.'),
      }),
    });
    renderResubmit(MOCK_REJECTED_DRAFT_ID);
    await findForm();

    pressResubmit();

    await waitFor(() => expect(screen.getAllByRole('alert').length).toBeGreaterThan(0));
    expect(submitCalls()).toHaveLength(0);
  });

  it('취소는 기업 관리자 페이지로 돌아간다', async () => {
    server = serveCompanyProductsApi();
    renderResubmit(MOCK_REJECTED_DRAFT_ID);
    await findForm();

    fireEvent.click(screen.getByRole('link', { name: '취소' }));

    expect(await screen.findByText('기업 관리자 페이지 화면')).toBeInTheDocument();
  });
});

describe('ROC-48 SCR-022 반려가 아닌 등록 건은 고치지 않는다(BR-018)', () => {
  it.each([
    ['진열 중(승인)', 'a1000000-0000-4000-8000-000000000003'],
    ['승인 대기', 'a1000000-0000-4000-8000-000000000001'],
    ['요청 전', 'a1000000-0000-4000-8000-000000000005'],
  ])('%s 등록 건은 입력 화면 대신 안내를 보인다', async (_name, draftId) => {
    server = serveCompanyProductsApi();
    renderResubmit(draftId);

    expect(await screen.findByText(/반려된 상품만 수정·재요청할 수 있어요/)).toBeInTheDocument();
    expect(screen.queryByRole('form', { name: '상품 정보 입력' })).not.toBeInTheDocument();
    expect(screen.getByRole('link', { name: '기업 관리자 페이지로' })).toHaveAttribute(
      'href',
      '/biz/admin',
    );
  });

  it('없는 등록 건(404 DRAFT_NOT_FOUND)은 찾을 수 없다는 안내를 보인다', async () => {
    server = serveCompanyProductsApi();
    renderResubmit('00000000-0000-4000-8000-000000000000');

    expect(await screen.findByText(/등록 건을 찾을 수 없어요/)).toBeInTheDocument();
  });

  it('다른 기업의 등록 건(403 FORBIDDEN_COMPANY)은 서버 사유를 보인다', async () => {
    server = serveCompanyProductsApi({
      override: (call) =>
        call.method === 'GET' && call.url.startsWith('/product-drafts/')
          ? {
              status: 403,
              data: errorBody('FORBIDDEN_COMPANY', '다른 기업의 등록 건입니다.'),
            }
          : undefined,
    });
    renderResubmit(MOCK_REJECTED_DRAFT_ID);

    expect(await screen.findByText('다른 기업의 등록 건입니다.')).toBeInTheDocument();
    // 다시 보내도 같은 거부라 다시 시도 버튼은 없다.
    expect(screen.queryByRole('button', { name: '다시 시도' })).not.toBeInTheDocument();
  });

  it('불러오는 동안은 제목과 로딩 안내를 보인다', () => {
    renderResubmit(MOCK_REJECTED_DRAFT_ID, {
      source: {
        loadDetail: () => new Promise(() => {}),
        saveRevision: () => Promise.reject(new Error('unused')),
        submit: () => Promise.reject(new Error('unused')),
        resetSubmitKey: () => {},
      },
    });

    expect(
      screen.getByRole('heading', { level: 1, name: '반려된 상품 수정 · 재요청' }),
    ).toBeInTheDocument();
    expect(screen.getByRole('status')).toHaveTextContent('등록 건을 불러오는 중');
  });

  it('조회가 실패하면 오류 안내와 다시 시도를 보인다', async () => {
    server = serveCompanyProductsApi({
      override: replyInOrder(
        (call) => call.method === 'GET' && call.url.startsWith('/product-drafts/'),
        { status: 500, data: errorBody('INTERNAL_ERROR', '서버 오류') },
        { status: 200, data: MOCK_REJECTED_DRAFT_DETAIL },
      ),
    });
    renderResubmit(MOCK_REJECTED_DRAFT_ID);

    expect(await screen.findByRole('alert')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: '다시 시도' }));

    expect(await findForm()).toBeInTheDocument();
  });

  it('분류 목록을 받지 못하면 입력 화면 대신 오류 안내와 다시 시도를 보이고, 다시 받으면 입력 화면이 나온다', async () => {
    server = serveCompanyProductsApi({
      override: replyInOrder(
        (call) => call.url === '/categories',
        { status: 500, data: errorBody('INTERNAL_ERROR', '서버 오류') },
        { status: 200, data: MOCK_CATEGORIES },
      ),
    });
    renderResubmit(MOCK_REJECTED_DRAFT_ID);

    expect(await screen.findByRole('alert')).toBeInTheDocument();
    expect(screen.queryByRole('form', { name: '상품 정보 입력' })).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: '다시 시도' }));

    expect(await findForm()).toBeInTheDocument();
  });
});

/*
 * 진열 요청 Idempotency-Key 흐름(frontend ADR 2026-11-04-product-submit-idempotency-key).
 * 키는 실제 createSubmitAttempts가 정하고, 가짜 백엔드가 진열 요청 응답을 돌려준다.
 */
describe('ROC-48 SCR-022 재요청의 Idempotency-Key', () => {
  const created: MockApiReply = { status: 201, data: SUBMITTED };

  function setup(...submitReplies: MockApiReply[]) {
    server = serveCompanyProductsApi({ override: replyInOrder(isSubmit, ...submitReplies) });
    renderResubmit(MOCK_REJECTED_DRAFT_ID);
  }

  const revisionCalls = () => server?.calls.filter(isRevision) ?? [];

  /** 누르고, 진열 요청 응답이 오고 버튼이 다시 눌릴 수 있을 때까지 기다린다. */
  async function pressAndSettle(expectedSubmits: number) {
    fireEvent.click(await screen.findByRole('button', { name: '수정하고 재요청' }));
    await waitFor(() => expect(submitCalls()).toHaveLength(expectedSubmits));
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
      setup(unknown, created);

      await findForm();
      await pressAndSettle(1);
      pressResubmit();

      expect(
        await screen.findByRole('heading', { name: '진열 요청을 보냈어요' }),
      ).toBeInTheDocument();
      expect(revisionCalls()).toHaveLength(1);
      const [first, second] = submitKeys();
      expect(submitCalls()).toHaveLength(2);
      expect(second).toBe(first);
    },
  );

  it('결과를 모른 뒤 입력을 고치면 다시 저장하고 새 키로 제출한다', async () => {
    setup('network-error', created);

    await findForm();
    await pressAndSettle(1);
    fireEvent.change(screen.getByRole('textbox', { name: '상품 상세 설명' }), {
      target: { value: '당을 줄인 초코 그래놀라바. 고쳐 쓴 설명입니다.' },
    });
    pressResubmit();

    expect(
      await screen.findByRole('heading', { name: '진열 요청을 보냈어요' }),
    ).toBeInTheDocument();
    expect(revisionCalls()).toHaveLength(2);
    const [first, second] = submitKeys();
    expect(second).not.toBe(first);
  });

  it('업무 오류(4xx)를 받은 뒤에는 다시 저장하고 새 키로 제출한다', async () => {
    setup(
      { status: 409, data: errorBody('CONFLICT', '요청을 처리할 수 없는 상태입니다.') },
      created,
    );

    await findForm();
    await pressAndSettle(1);
    pressResubmit();

    expect(
      await screen.findByRole('heading', { name: '진열 요청을 보냈어요' }),
    ).toBeInTheDocument();
    expect(revisionCalls()).toHaveLength(2);
    const [first, second] = submitKeys();
    expect(second).not.toBe(first);
  });
});

describe('ROC-48 SCR-022 데이터 출처를 바꿔 넣을 수 있다', () => {
  it('넣어 준 출처로 상세를 불러온다', async () => {
    server = serveCompanyProductsApi();
    const loadDetail = vi.fn<ProductResubmitSource['loadDetail']>(() =>
      Promise.resolve(MOCK_REJECTED_DRAFT_DETAIL),
    );
    renderResubmit(MOCK_REJECTED_DRAFT_ID, {
      source: {
        loadDetail,
        saveRevision: () => Promise.resolve({ productCheck: null }),
        submit: () => Promise.resolve(),
        resetSubmitKey: () => {},
      },
    });

    expect(await findForm()).toBeInTheDocument();
    expect(loadDetail).toHaveBeenCalledWith(MOCK_REJECTED_DRAFT_ID, expect.anything());
  });
});
