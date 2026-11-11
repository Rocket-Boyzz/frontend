import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { RETRY_LATER_MESSAGE } from '../../api/apiError';
import { createStaticAuthSource } from '../../auth/staticAuthSource';
import { errorBody, mockApi, type MockApiCall, type MockApiReply } from '../../test/mockApi';
import {
  createTestQueryClient,
  LOCATION_TEST_ID,
  renderWithRouteSource,
  TEST_AUTH_STATES,
} from '../../test/renderWithRoute';
import { reviewListQueryKey } from './reviewQueryKeys';

const operator = createStaticAuthSource(TEST_AUTH_STATES.operator);
const REVIEW_ID = '7a1d0c10-0000-4000-8000-000000000001';
const DETAIL_URL = `/operator/product-reviews/${REVIEW_ID}`;

const PENDING = {
  id: REVIEW_ID,
  status: 'pending',
  submittedAt: '2026-10-27T01:00:00Z',
  reviewedAt: null,
  reason: null,
  company: { id: '1f0e8c52-0000-4000-8000-000000000001', name: '가온식품' },
  productDraftId: '5c2b0a10-0000-4000-8000-000000000001',
  revision: {
    id: '9e3f0b10-0000-4000-8000-000000000001',
    revisionNo: 1,
    name: '매콤 닭가슴살 컵밥',
    categoryId: 201,
    price: 3900,
    totalAmount: 250,
    amountUnit: 'g',
    unitLabel: '250g · 1개',
    keyFeatures: '간편 조리 / 닭가슴살 사용 / 매콤한 맛',
    keywords: ['닭가슴살', '컵밥'],
    description: '바쁜 하루에도 간편하게 즐기는 한 끼.',
    mainProductImageId: '3b8c0d10-0000-4000-8000-000000000001',
    createdAt: '2026-10-27T00:50:00Z',
  },
  mainProductImage: {
    id: '3b8c0d10-0000-4000-8000-000000000001',
    mimeType: 'image/jpeg',
    byteSize: 1_887_437,
    url: '',
  },
  latestProductCheck: { result: 'pass', hits: [], checkedAt: '2026-10-27T00:55:00Z' },
  history: [],
};

const APPROVED_BY_OTHER = {
  ...PENDING,
  status: 'approved',
  reviewedAt: '2026-10-27T02:00:00Z',
};

const CATEGORIES = {
  items: [
    { id: 1, parentCategoryId: null, depth: 1, name: '가공식품' },
    { id: 20, parentCategoryId: 1, depth: 2, name: '간편조리식품' },
    { id: 201, parentCategoryId: 20, depth: 3, name: '컵밥' },
  ].map((item) => ({
    ...item,
    isOpen: true,
    sortOrder: 1,
    naverCategoryCode: null,
    amountUnit: 'g',
  })),
};

const APPROVE_OK = {
  status: 200,
  data: {
    productReviewId: REVIEW_ID,
    status: 'approved',
    productDraftStatus: 'approved',
    productId: '0c9d8e70-0000-4000-8000-000000000001',
    listedAt: '2026-10-27T02:00:00Z',
  },
};
const REJECT_OK = {
  status: 200,
  data: { productReviewId: REVIEW_ID, status: 'rejected', productDraftStatus: 'rejected' },
};
const APPROVED_TOAST = '‘매콤 닭가슴살 컵밥’ 진열을 승인했어요 · 장보기에 바로 보여요';
const EMPTY_LIST = { status: 200, data: { items: [], nextCursor: null } };
const COUNTS = { status: 200, data: { pending: 0, approved: 1, rejected: 0 } };

let server: ReturnType<typeof mockApi> | undefined;

afterEach(() => {
  server?.restore();
  server = undefined;
});

interface ServeOptions {
  detail?: (call: MockApiCall) => MockApiReply;
  approve?: (call: MockApiCall) => MockApiReply;
  reject?: (call: MockApiCall) => MockApiReply;
  list?: (call: MockApiCall) => MockApiReply;
  counts?: (call: MockApiCall) => MockApiReply;
}

/** 상세·분류·승인·반려·목록·건수 요청에 답하는 가짜 서버. */
function serve({
  detail = () => ({ status: 200, data: PENDING }),
  approve = () => APPROVE_OK,
  reject = () => REJECT_OK,
  list = () => EMPTY_LIST,
  counts = () => COUNTS,
}: ServeOptions = {}) {
  server = mockApi((call) => {
    if (call.url === '/categories') return { status: 200, data: CATEGORIES };
    if (call.url === `${DETAIL_URL}/approve`) return approve(call);
    if (call.url === `${DETAIL_URL}/reject`) return reject(call);
    if (call.url === DETAIL_URL) return detail(call);
    if (call.url === '/operator/product-reviews/counts') return counts(call);
    if (call.url.startsWith('/operator/product-reviews')) return list(call);
    return { status: 404, data: errorBody('NOT_FOUND', '요청한 대상을 찾을 수 없습니다.') };
  });
  return server;
}

function callsTo(url: string, method = 'GET') {
  return (server?.calls ?? []).filter((call) => call.url === url && call.method === method);
}

async function openDetail(options?: Parameters<typeof renderWithRouteSource>[2]) {
  renderWithRouteSource(`/admin/requests/${REVIEW_ID}`, operator, options);
  return screen.findByRole('heading', { level: 1, name: '매콤 닭가슴살 컵밥' });
}

function reasonField() {
  return screen.getByLabelText(/반려 사유/);
}

function confirmApprove() {
  fireEvent.click(screen.getByRole('button', { name: '진열 승인' }));
  fireEvent.click(
    within(screen.getByRole('dialog', { name: '진열을 승인할까요?' })).getByRole('button', {
      name: '진열 승인',
    }),
  );
}

describe('ROC-51 진열 요청 상세 조회', () => {
  it('ROC-51: 상세를 API로 불러오고 분류 경로는 카테고리 목록으로 만든다', async () => {
    serve();
    await openDetail();

    expect(
      await screen.findByText('가공식품 > 간편조리식품 > 컵밥', { selector: 'dd' }),
    ).toBeInTheDocument();
    expect(callsTo(DETAIL_URL)).toHaveLength(1);
  });

  it('ROC-51: 404 NOT_FOUND면 찾을 수 없음 화면을 보인다', async () => {
    serve({
      detail: () => ({
        status: 404,
        data: errorBody('NOT_FOUND', '요청한 대상을 찾을 수 없습니다.'),
      }),
    });
    renderWithRouteSource(`/admin/requests/${REVIEW_ID}`, operator);

    expect(
      await screen.findByRole('heading', { level: 1, name: '진열 요청을 찾을 수 없어요' }),
    ).toBeInTheDocument();
  });

  it('ROC-51: 주소의 id가 uuid가 아니면 요청하지 않고 찾을 수 없음 화면을 보인다', async () => {
    serve();
    renderWithRouteSource('/admin/requests/unknown', operator);

    expect(
      await screen.findByRole('heading', { level: 1, name: '진열 요청을 찾을 수 없어요' }),
    ).toBeInTheDocument();
    expect(server?.calls.filter((call) => call.url.startsWith('/operator'))).toHaveLength(0);
  });

  it('ROC-51: 조회가 실패하면 오류와 다시 시도를 보이고, 다시 시도하면 다시 조회한다', async () => {
    let attempt = 0;
    serve({
      detail: () => {
        attempt += 1;
        return attempt === 1 ? 'network-error' : { status: 200, data: PENDING };
      },
    });
    renderWithRouteSource(`/admin/requests/${REVIEW_ID}`, operator);

    expect(await screen.findByText(RETRY_LATER_MESSAGE)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: '다시 시도' }));

    expect(
      await screen.findByRole('heading', { level: 1, name: '매콤 닭가슴살 컵밥' }),
    ).toBeInTheDocument();
  });
});

describe('ROC-51 진열 승인', () => {
  it('ROC-51: 승인을 확인하면 POST …/approve 후 목록으로 돌아가 알림을 보이고 목록·건수를 새로 받는다', async () => {
    serve();
    const queryClient = createTestQueryClient();
    // 상세로 오기 전 보던 목록(승인 전 상태)이 캐시에 있다.
    queryClient.setQueryData(reviewListQueryKey('all'), {
      pages: [{ items: [], nextCursor: null }],
      pageParams: [null],
    });
    await openDetail({ queryClient });

    confirmApprove();

    expect(await screen.findByText(APPROVED_TOAST)).toBeInTheDocument();
    expect(screen.getByTestId(LOCATION_TEST_ID)).toHaveTextContent(/^\/admin$/);
    expect(callsTo(`${DETAIL_URL}/approve`, 'POST')).toHaveLength(1);
    expect(callsTo(`${DETAIL_URL}/approve`, 'POST')[0].body).toBeUndefined();
    expect(callsTo('/operator/product-reviews').length).toBeGreaterThanOrEqual(1);
    expect(callsTo('/operator/product-reviews/counts').length).toBeGreaterThanOrEqual(1);
  });

  it('ROC-51: 목록·건수 응답이 오지 않아도 승인 성공 즉시 목록으로 이동하고, 이동한 목록이 목록·건수를 다시 받는다', async () => {
    // 목록에서 상세로 들어온 상황이라 목록·건수 쿼리가 캐시에 있다. 승인 뒤 다시 받는 응답은 오지 않는다.
    let isApproved = false;
    const listItemOfReview = {
      id: REVIEW_ID,
      company: PENDING.company,
      productName: '매콤 닭가슴살 컵밥',
      status: 'pending',
      submittedAt: PENDING.submittedAt,
    };
    serve({
      approve: () => {
        isApproved = true;
        return APPROVE_OK;
      },
      list: () =>
        isApproved
          ? 'no-response'
          : { status: 200, data: { items: [listItemOfReview], nextCursor: null } },
      counts: () => (isApproved ? 'no-response' : COUNTS),
    });
    const queryClient = createTestQueryClient();
    renderWithRouteSource('/admin', operator, { queryClient });
    fireEvent.click(await screen.findByRole('link', { name: '매콤 닭가슴살 컵밥 검토' }));
    await screen.findByRole('heading', { level: 1, name: '매콤 닭가슴살 컵밥' });
    const listCallsBefore = callsTo('/operator/product-reviews').length;
    const countsCallsBefore = callsTo('/operator/product-reviews/counts').length;

    confirmApprove();

    // 목록·건수 응답을 기다리지 않고 알림과 함께 이동한다.
    expect(await screen.findByText(APPROVED_TOAST)).toBeInTheDocument();
    expect(screen.getByTestId(LOCATION_TEST_ID)).toHaveTextContent(/^\/admin$/);
    // 이동한 목록이 뒤에서 목록·건수를 다시 받는다.
    await waitFor(() => {
      expect(callsTo('/operator/product-reviews').length).toBeGreaterThan(listCallsBefore);
      expect(callsTo('/operator/product-reviews/counts').length).toBeGreaterThan(countsCallsBefore);
    });
  });

  it('ROC-51: 처리 중에는 승인·반려 버튼을 막아 다시 보내지 않는다', async () => {
    serve({ approve: () => ({ ...APPROVE_OK, delayMs: 50 }) });
    await openDetail();

    confirmApprove();

    const approveButton = screen.getByRole('button', { name: '진열 승인' });
    await waitFor(() => expect(approveButton).toHaveAttribute('aria-disabled', 'true'));
    expect(screen.getByRole('button', { name: '반려' })).toHaveAttribute('aria-disabled', 'true');
    fireEvent.click(approveButton);

    await screen.findByText(APPROVED_TOAST);
    expect(callsTo(`${DETAIL_URL}/approve`, 'POST')).toHaveLength(1);
  });

  it('ROC-51: 다른 운영자가 이미 처리했으면(409 REVIEW_ALREADY_DECIDED) 상세를 다시 불러와 지금 상태와 안내를 보인다', async () => {
    let detailCalls = 0;
    serve({
      detail: () => {
        detailCalls += 1;
        return { status: 200, data: detailCalls === 1 ? PENDING : APPROVED_BY_OTHER };
      },
      approve: () => ({
        status: 409,
        data: errorBody('REVIEW_ALREADY_DECIDED', '이미 심사가 끝난 진열 요청입니다.'),
      }),
    });
    await openDetail();

    confirmApprove();

    expect(await screen.findByText('다른 운영자가 먼저 처리한 요청이에요.')).toBeInTheDocument();
    expect(await screen.findByRole('heading', { name: '검토 결과' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: '진열 승인' })).not.toBeInTheDocument();
    expect(screen.getByTestId(LOCATION_TEST_ID)).toHaveTextContent(`/admin/requests/${REVIEW_ID}`);
  });

  it.each([
    [
      '409 CONFLICT',
      { status: 409, data: errorBody('CONFLICT', '현재 상태와 맞지 않는 요청입니다.') },
      '현재 상태와 맞지 않는 요청입니다.',
    ],
    [
      '403 FORBIDDEN',
      { status: 403, data: errorBody('FORBIDDEN', '접근 권한이 없습니다.') },
      '접근 권한이 없습니다.',
    ],
    ['네트워크 오류', 'network-error' as const, RETRY_LATER_MESSAGE],
  ])(
    'ROC-51: %s면 오류를 보이고 화면을 멈추지 않아 다시 승인할 수 있다',
    async (_label, failure, message) => {
      let attempt = 0;
      serve({
        approve: () => {
          attempt += 1;
          return attempt === 1 ? failure : APPROVE_OK;
        },
      });
      await openDetail();

      confirmApprove();

      expect(await screen.findByText(message)).toBeInTheDocument();
      expect(screen.getByRole('button', { name: '진열 승인' })).not.toHaveAttribute(
        'aria-disabled',
        'true',
      );

      confirmApprove();

      expect(await screen.findByText(APPROVED_TOAST)).toBeInTheDocument();
      expect(callsTo(`${DETAIL_URL}/approve`, 'POST')).toHaveLength(2);
    },
  );
});

describe('ROC-51 진열 반려', () => {
  it('ROC-51: 사유를 적고 반려하면 앞뒤 공백을 지운 사유로 POST …/reject 후 목록으로 돌아가 알림을 보인다', async () => {
    serve();
    await openDetail();

    fireEvent.change(reasonField(), { target: { value: '  효능 표현을 빼 주세요.  ' } });
    fireEvent.click(screen.getByRole('button', { name: '반려' }));

    expect(
      await screen.findByText(
        '‘매콤 닭가슴살 컵밥’ 진열 요청을 반려했어요 · 기업 화면에 사유가 보여요',
      ),
    ).toBeInTheDocument();
    expect(screen.getByTestId(LOCATION_TEST_ID)).toHaveTextContent(/^\/admin$/);
    expect(callsTo(`${DETAIL_URL}/reject`, 'POST')[0].body).toEqual({
      reason: '효능 표현을 빼 주세요.',
    });
  });

  it('ROC-51: 사유가 비어 있으면 반려 버튼이 비활성이고 눌러도 요청하지 않는다', async () => {
    serve();
    await openDetail();

    fireEvent.change(reasonField(), { target: { value: '   ' } });
    const rejectButton = screen.getByRole('button', { name: '반려' });
    expect(rejectButton).toHaveAttribute('aria-disabled', 'true');

    fireEvent.click(rejectButton);

    expect(
      screen.getByText('반려 사유를 입력해 주세요. 기업 관리자 페이지에 그대로 보여요.'),
    ).toBeInTheDocument();
    expect(callsTo(`${DETAIL_URL}/reject`, 'POST')).toHaveLength(0);
  });

  it.each([
    [
      '400 REASON_REQUIRED',
      { status: 400, data: errorBody('REASON_REQUIRED', '반려 사유를 입력해 주세요.') },
      '반려 사유를 입력해 주세요.',
    ],
    [
      '400 INVALID_INPUT(reason)',
      {
        status: 400,
        data: errorBody('INVALID_INPUT', '입력 값을 확인해 주세요.', {
          fields: [{ field: 'reason', reason: '반려 사유는 500자 이내로 입력해 주세요.' }],
        }),
      },
      '반려 사유는 500자 이내로 입력해 주세요.',
    ],
  ])(
    'ROC-51: 서버가 %s로 거절하면 그 문구를 사유 입력칸에 보인다',
    async (_label, reply, message) => {
      serve({ reject: () => reply });
      await openDetail();

      fireEvent.change(reasonField(), { target: { value: '효능 표현을 빼 주세요.' } });
      fireEvent.click(screen.getByRole('button', { name: '반려' }));

      await waitFor(() => expect(reasonField()).toHaveAccessibleDescription(new RegExp(message)));
      expect(reasonField()).toHaveAttribute('aria-invalid', 'true');

      // 사유를 고치면 서버 문구를 지운다.
      fireEvent.change(reasonField(), {
        target: { value: '효능 표현을 빼고 다시 요청해 주세요.' },
      });
      expect(reasonField()).not.toHaveAccessibleDescription(new RegExp(message));
    },
  );

  it('ROC-51: 반려도 이미 처리된 요청이면 상세를 다시 불러와 안내한다', async () => {
    let detailCalls = 0;
    serve({
      detail: () => {
        detailCalls += 1;
        return {
          status: 200,
          data:
            detailCalls === 1
              ? PENDING
              : { ...APPROVED_BY_OTHER, status: 'rejected', reason: '다른 운영자 사유' },
        };
      },
      reject: () => ({
        status: 409,
        data: errorBody('REVIEW_ALREADY_DECIDED', '이미 심사가 끝난 진열 요청입니다.'),
      }),
    });
    await openDetail();

    fireEvent.change(reasonField(), { target: { value: '효능 표현을 빼 주세요.' } });
    fireEvent.click(screen.getByRole('button', { name: '반려' }));

    expect(await screen.findByText('다른 운영자가 먼저 처리한 요청이에요.')).toBeInTheDocument();
    expect(await screen.findByText('다른 운영자 사유')).toBeInTheDocument();
  });
});
