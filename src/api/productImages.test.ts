import { afterEach, describe, expect, it } from 'vitest';
import { errorBody, mockApi } from '../test/mockApi';
import { CLIENT_ERROR_CODES } from './apiError';
import { apiClient } from './client';
import { PRODUCT_IMAGE_UPLOAD_TIMEOUT_MS, uploadProductImage } from './productImages';

let server: ReturnType<typeof mockApi> | undefined;

afterEach(() => {
  server?.restore();
  server = undefined;
});

const CREATED = {
  id: '6f1c2a10-0000-4000-8000-000000000001',
  imageType: 'upload',
  mimeType: 'image/png',
  byteSize: 3,
  url: 'https://images.example/product-images/6f1c2a10.png',
  createdAt: '2026-11-03T01:00:00Z',
};

describe('대표 이미지 업로드 API (ROC-44)', () => {
  it('ROC-44: POST /product-images 에 multipart 파트 file 하나로 보내고 201 응답을 받는다', async () => {
    server = mockApi(() => ({ status: 201, data: CREATED }));
    const file = new File(['png'], 'butter_squid.png', { type: 'image/png' });

    const image = await uploadProductImage(file);

    expect(server.calls[0]).toMatchObject({ method: 'POST', url: '/product-images' });
    const body = server.calls[0].body;
    expect(body).toBeInstanceOf(FormData);
    expect([...(body as FormData).keys()]).toEqual(['file']);
    expect(((body as FormData).get('file') as File).name).toBe('butter_squid.png');
    expect(image).toEqual(CREATED);
  });

  it('ROC-46: 업로드 요청에만 60초 시간 제한을 주고, 다른 요청은 기본 시간 제한을 쓴다', async () => {
    server = mockApi(() => ({ status: 201, data: CREATED }));

    await uploadProductImage(new File(['png'], 'a.png', { type: 'image/png' }));
    await apiClient.get('/categories');

    expect(PRODUCT_IMAGE_UPLOAD_TIMEOUT_MS).toBe(60_000);
    expect(server.calls[0].timeout).toBe(60_000);
    expect(server.calls[1].timeout).toBe(10_000);
  });

  it('ROC-44: 응답 모양이 다르면 UNEXPECTED_RESPONSE로 실패한다', async () => {
    server = mockApi(() => ({ status: 201, data: { ...CREATED, id: undefined } }));

    await expect(uploadProductImage(new File(['x'], 'a.png'))).rejects.toMatchObject({
      code: CLIENT_ERROR_CODES.unexpectedResponse,
    });
  });

  it('ROC-44: 502 UPLOAD_FAILED·400 IMAGE_TOO_LARGE는 서버 message를 담은 ApiError로 던진다', async () => {
    server = mockApi(() => ({
      status: 502,
      data: errorBody('UPLOAD_FAILED', '이미지를 저장하지 못했습니다. 잠시 후 다시 시도해 주세요.'),
    }));
    await expect(uploadProductImage(new File(['x'], 'a.png'))).rejects.toMatchObject({
      status: 502,
      code: 'UPLOAD_FAILED',
      message: '이미지를 저장하지 못했습니다. 잠시 후 다시 시도해 주세요.',
    });

    server.restore();
    server = mockApi(() => ({
      status: 400,
      data: errorBody('IMAGE_TOO_LARGE', '이미지는 최대 5MB까지 올릴 수 있습니다.', {
        maxBytes: 5242880,
      }),
    }));
    await expect(uploadProductImage(new File(['x'], 'a.png'))).rejects.toMatchObject({
      status: 400,
      code: 'IMAGE_TOO_LARGE',
    });
  });
});
