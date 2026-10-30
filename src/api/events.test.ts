import { afterEach, describe, expect, it } from 'vitest';
import { errorBody, mockApi } from '../test/mockApi';
import { ApiError, CLIENT_ERROR_CODES } from './apiError';
import { createBehaviorEvent, sendBehaviorEvents } from './events';

const UUID_V4_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;
/** ISO 8601에 시간대(Z)가 붙은 형식. 백엔드는 오프셋 없는 시각을 거부한다. */
const ISO_UTC_PATTERN = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d{3})?Z$/;

let server: ReturnType<typeof mockApi> | undefined;

afterEach(() => {
  server?.restore();
  server = undefined;
});

describe('행동 이벤트 API (ROC-32)', () => {
  it('ROC-32: 이벤트는 브라우저가 만든 uuid v4 id와 시간대가 있는 발생 시각을 가진다', () => {
    const event = createBehaviorEvent('product_view', 'p-1', 4500);

    expect(event).toMatchObject({
      eventType: 'product_view',
      productId: 'p-1',
      presentedPrice: 4500,
    });
    expect(event.id).toMatch(UUID_V4_PATTERN);
    expect(event.occurredAt).toMatch(ISO_UTC_PATTERN);
    expect(createBehaviorEvent('product_view', 'p-1', 4500).id).not.toBe(event.id);
  });

  it('ROC-32: POST /events 로 events 배열만 보내고(서버가 채우는 필드 없음) 202의 saved·duplicates를 돌려준다', async () => {
    const event = createBehaviorEvent('product_view', 'p-1', 4500);
    server = mockApi(() => ({ status: 202, data: { saved: [event.id], duplicates: [] } }));

    const response = await sendBehaviorEvents([event]);

    expect(server.calls[0]).toMatchObject({ method: 'POST', url: '/events' });
    expect(server.calls[0].body).toEqual({
      events: [
        {
          id: event.id,
          eventType: 'product_view',
          productId: 'p-1',
          presentedPrice: 4500,
          occurredAt: event.occurredAt,
        },
      ],
    });
    expect(response).toEqual({ saved: [event.id], duplicates: [] });
  });

  it('ROC-32: 다시 보낸 이벤트가 duplicates에 들어와도 성공으로 본다', async () => {
    const event = createBehaviorEvent('product_view', 'p-1', 4500);
    server = mockApi(() => ({ status: 202, data: { saved: [], duplicates: [event.id] } }));

    await expect(sendBehaviorEvents([event])).resolves.toEqual({
      saved: [],
      duplicates: [event.id],
    });
  });

  it('ROC-32: 202 응답이 약속한 모양이 아니면 UNEXPECTED_RESPONSE로 실패한다', async () => {
    server = mockApi(() => ({ status: 202, data: { saved: 'p-1' } }));

    await expect(
      sendBehaviorEvents([createBehaviorEvent('product_view', 'p-1', 4500)]),
    ).rejects.toMatchObject({ code: CLIENT_ERROR_CODES.unexpectedResponse });
  });

  it('ROC-32: 소비자가 아니면(403 CONSUMER_ONLY) ApiError로 바꿔 던진다', async () => {
    server = mockApi(() => ({
      status: 403,
      data: errorBody('CONSUMER_ONLY', '소비자만 보낼 수 있어요.'),
    }));

    const result = sendBehaviorEvents([createBehaviorEvent('product_view', 'p-1', 4500)]);

    await expect(result).rejects.toBeInstanceOf(ApiError);
    await expect(result).rejects.toMatchObject({ status: 403, code: 'CONSUMER_ONLY' });
  });
});
