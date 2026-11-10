import { afterEach, describe, expect, it } from 'vitest';
import { errorBody, mockApi, type MockApiReply } from '../test/mockApi';
import { IDEMPOTENCY_KEY_HEADER } from './idempotency';
import { createSubmitAttempts } from './productSubmitAttempts';

let server: ReturnType<typeof mockApi> | undefined;

afterEach(() => {
  server?.restore();
  server = undefined;
});

const DRAFT_A = '5f6d3e1a-8b2c-4d7e-9a10-3c4b5d6e7f80';
const DRAFT_B = '7c1d9e22-8b2c-4d7e-9a10-3c4b5d6e7f81';
const SUBMITTED = {
  productReviewId: '9a1d2c3b-0000-4000-8000-000000000002',
  productDraftId: DRAFT_A,
  status: 'pending',
  message: '운영자 승인 후 장보기에 진열됩니다.',
};

/** 요청마다 정해 둔 응답을 차례로 돌려주는 가짜 서버(마지막 응답은 계속 쓴다). */
function installReplies(...replies: MockApiReply[]) {
  let index = 0;
  server = mockApi(() => replies[Math.min(index++, replies.length - 1)]);
  return server;
}

const sentKeys = () => server?.calls.map((call) => call.headers.get(IDEMPOTENCY_KEY_HEADER)) ?? [];
const failure = (status: number, code: string): MockApiReply => ({
  status,
  data: errorBody(code, '서버 문구'),
});
const created: MockApiReply = { status: 201, data: SUBMITTED };

describe('진열 요청 Idempotency-Key 규칙 (ROC-49)', () => {
  it('ROC-49: 키는 ASCII `submit-{uuid}` 형식이다', async () => {
    installReplies(created);

    await createSubmitAttempts().submit(DRAFT_A);

    expect(sentKeys()[0]).toMatch(
      /^submit-[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/,
    );
  });

  it('ROC-49: 연결 실패로 응답을 못 받으면 다시 보낼 때 같은 키를 쓴다', async () => {
    installReplies('network-error', created);
    const attempts = createSubmitAttempts();

    await expect(attempts.submit(DRAFT_A)).rejects.toMatchObject({ code: 'NETWORK_ERROR' });
    await expect(attempts.submit(DRAFT_A)).resolves.toEqual(SUBMITTED);

    const [first, second] = sentKeys();
    expect(first).toBe(second);
  });

  it('ROC-49: 시간 초과나 게이트웨이 오류(502·503·504)도 결과를 모르므로 같은 키를 쓴다', async () => {
    installReplies(
      'timeout',
      failure(504, 'GATEWAY_TIMEOUT'),
      failure(502, 'BAD_GATEWAY'),
      created,
    );
    const attempts = createSubmitAttempts();

    await expect(attempts.submit(DRAFT_A)).rejects.toBeDefined();
    await expect(attempts.submit(DRAFT_A)).rejects.toBeDefined();
    await expect(attempts.submit(DRAFT_A)).rejects.toBeDefined();
    await attempts.submit(DRAFT_A);

    expect(sentKeys()).toHaveLength(4);
    expect(new Set(sentKeys()).size).toBe(1);
  });

  it('ROC-49: 업무 오류(4xx)를 받은 뒤 다시 요청하면 새 키를 쓴다', async () => {
    installReplies(failure(400, 'CONTENT_CHECK_FAILED'), created);
    const attempts = createSubmitAttempts();

    await expect(attempts.submit(DRAFT_A)).rejects.toMatchObject({ status: 400 });
    await attempts.submit(DRAFT_A);

    const [first, second] = sentKeys();
    expect(first).not.toBe(second);
  });

  it('ROC-49: 409 CONFLICT·REVIEW_ALREADY_PENDING 뒤에도 새 키를 쓴다', async () => {
    installReplies(failure(409, 'CONFLICT'), failure(409, 'REVIEW_ALREADY_PENDING'), created);
    const attempts = createSubmitAttempts();

    await expect(attempts.submit(DRAFT_A)).rejects.toMatchObject({ status: 409 });
    await expect(attempts.submit(DRAFT_A)).rejects.toMatchObject({ status: 409 });
    await attempts.submit(DRAFT_A);

    expect(new Set(sentKeys()).size).toBe(3);
  });

  it('ROC-49: 500도 커밋 여부를 모르므로 같은 키로 다시 보낸다(롤백이면 재실행, 커밋이면 재생)', async () => {
    installReplies(failure(500, 'INTERNAL_ERROR'), created);
    const attempts = createSubmitAttempts();

    await expect(attempts.submit(DRAFT_A)).rejects.toMatchObject({ status: 500 });
    await expect(attempts.submit(DRAFT_A)).resolves.toEqual(SUBMITTED);

    expect(sentKeys()).toHaveLength(2);
    expect(new Set(sentKeys()).size).toBe(1);
  });

  it('ROC-49: 2xx인데 응답 본문 모양이 틀려도(UNEXPECTED_RESPONSE) 같은 키로 다시 보낸다', async () => {
    installReplies({ status: 201, data: { productDraftId: DRAFT_A } }, created);
    const attempts = createSubmitAttempts();

    await expect(attempts.submit(DRAFT_A)).rejects.toMatchObject({
      code: 'UNEXPECTED_RESPONSE',
      status: 201,
    });
    await attempts.submit(DRAFT_A);

    expect(new Set(sentKeys()).size).toBe(1);
  });

  it('ROC-49: 500 뒤라도 수정본을 새로 저장했다면(reset) 새 키를 쓴다', async () => {
    installReplies(failure(500, 'INTERNAL_ERROR'), created);
    const attempts = createSubmitAttempts();

    await expect(attempts.submit(DRAFT_A)).rejects.toBeDefined();
    attempts.reset(DRAFT_A);
    await attempts.submit(DRAFT_A);

    expect(new Set(sentKeys()).size).toBe(2);
  });

  it('ROC-49: 성공한 뒤 같은 등록 건을 다시 요청(반려 후 재요청)하면 새 키를 쓴다', async () => {
    installReplies(created);
    const attempts = createSubmitAttempts();

    await attempts.submit(DRAFT_A);
    await attempts.submit(DRAFT_A);

    expect(new Set(sentKeys()).size).toBe(2);
  });

  it('ROC-49: 수정본을 새로 저장했다면(reset) 응답을 못 받은 키도 버리고 새 키를 쓴다', async () => {
    installReplies('network-error', created);
    const attempts = createSubmitAttempts();

    await expect(attempts.submit(DRAFT_A)).rejects.toBeDefined();
    attempts.reset(DRAFT_A);
    await attempts.submit(DRAFT_A);

    expect(new Set(sentKeys()).size).toBe(2);
  });

  it('ROC-49: 키는 등록 건마다 따로 둔다', async () => {
    installReplies('network-error', 'network-error', created);
    const attempts = createSubmitAttempts();

    await expect(attempts.submit(DRAFT_A)).rejects.toBeDefined();
    await expect(attempts.submit(DRAFT_B)).rejects.toBeDefined();
    await attempts.submit(DRAFT_A);

    const [a1, b1, a2] = sentKeys();
    expect(a1).not.toBe(b1);
    expect(a2).toBe(a1);
  });
});
