import { act, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { ProductImageResponse } from './productCreateTypes';
import { useProductImageUpload } from './useProductImageUpload';

const RESPONSE: ProductImageResponse = {
  id: 'img-1',
  imageType: 'upload',
  mimeType: 'image/png',
  byteSize: 3,
  url: 'https://images.example/product-images/img-1.png',
  createdAt: '2026-11-02T00:00:00Z',
};

function pngFile(name = 'butter_squid.png') {
  return new File(['png'], name, { type: 'image/png' });
}

let urlCount = 0;
const createObjectURL = vi.fn(() => `blob:preview-${++urlCount}`);
const revokeObjectURL = vi.fn();

beforeEach(() => {
  urlCount = 0;
  vi.stubGlobal('URL', Object.assign(URL, { createObjectURL, revokeObjectURL }));
});

afterEach(() => {
  createObjectURL.mockClear();
  revokeObjectURL.mockClear();
});

describe('ROC-45 대표 이미지 업로드 상태', () => {
  it('파일을 고르면 로컬 미리보기 주소로 업로드 중이 되고, 끝나면 응답을 가진 업로드됨이 된다', async () => {
    let resolveUpload: (value: ProductImageResponse) => void = () => {};
    const upload = vi.fn(
      () => new Promise<ProductImageResponse>((resolve) => (resolveUpload = resolve)),
    );
    const { result } = renderHook(() => useProductImageUpload(upload));

    act(() => {
      void result.current.select(pngFile());
    });
    expect(result.current.state).toMatchObject({
      status: 'uploading',
      selected: { name: 'butter_squid.png', byteSize: 3, previewUrl: 'blob:preview-1' },
    });

    await act(async () => resolveUpload(RESPONSE));
    expect(result.current.state).toMatchObject({ status: 'uploaded', image: RESPONSE });
  });

  it('업로드가 실패하면 실패 상태가 되고 다시 시도할 수 있다', async () => {
    const upload = vi
      .fn<(file: File) => Promise<ProductImageResponse>>()
      .mockRejectedValueOnce(new Error('network'))
      .mockResolvedValueOnce(RESPONSE);
    const { result } = renderHook(() => useProductImageUpload(upload));

    await act(async () => result.current.select(pngFile()));
    expect(result.current.state.status).toBe('failed');

    await act(async () => result.current.retry());
    expect(upload).toHaveBeenCalledTimes(2);
    expect(result.current.state.status).toBe('uploaded');
  });

  it('다른 파일로 바꾸거나 지우거나 화면을 떠나면 이전 로컬 미리보기 주소를 해제한다', async () => {
    const upload = vi.fn(async () => RESPONSE);
    const { result, unmount } = renderHook(() => useProductImageUpload(upload));

    await act(async () => result.current.select(pngFile()));
    await act(async () => result.current.select(pngFile('second.png')));
    expect(revokeObjectURL).toHaveBeenLastCalledWith('blob:preview-1');

    act(() => result.current.remove());
    expect(result.current.state).toEqual({ status: 'empty' });
    expect(revokeObjectURL).toHaveBeenLastCalledWith('blob:preview-2');

    await act(async () => result.current.select(pngFile('third.png')));
    unmount();
    expect(revokeObjectURL).toHaveBeenLastCalledWith('blob:preview-3');
  });

  it('업로드 중에 지우면 늦게 온 응답을 무시한다', async () => {
    let resolveUpload: (value: ProductImageResponse) => void = () => {};
    const upload = vi.fn(
      () => new Promise<ProductImageResponse>((resolve) => (resolveUpload = resolve)),
    );
    const { result } = renderHook(() => useProductImageUpload(upload));

    act(() => {
      void result.current.select(pngFile());
    });
    act(() => result.current.remove());
    await act(async () => resolveUpload(RESPONSE));
    expect(result.current.state).toEqual({ status: 'empty' });
  });
});

describe('ROC-306 AI로 만든 이미지 적용', () => {
  const GENERATED = {
    id: 'img-gen-1',
    url: 'https://images.example/product-images/img-gen-1.webp',
    mimeType: 'image/webp',
  };

  it('올리지 않고 바로 올라간 상태로 두고 id·주소를 대표 이미지로 쓴다', () => {
    const upload = vi.fn();
    const { result } = renderHook(() => useProductImageUpload(upload));

    act(() => result.current.applyGenerated(GENERATED));

    expect(upload).not.toHaveBeenCalled();
    expect(result.current.state).toEqual({
      status: 'uploaded',
      selected: { name: 'AI로 만든 대표 이미지', byteSize: 0, isGenerated: true },
      image: {
        id: 'img-gen-1',
        imageType: 'generated',
        mimeType: 'image/webp',
        url: GENERATED.url,
      },
    });
  });

  it('올린 사진이 있으면 그 사진의 로컬 미리보기 주소를 해제하고 생성 이미지로 바꾼다', async () => {
    const upload = vi.fn().mockResolvedValue(RESPONSE);
    const { result } = renderHook(() => useProductImageUpload(upload));
    await act(async () => result.current.select(pngFile()));

    act(() => result.current.applyGenerated(GENERATED));

    expect(revokeObjectURL).toHaveBeenCalledWith('blob:preview-1');
    expect(result.current.state).toMatchObject({ status: 'uploaded', image: { id: 'img-gen-1' } });
  });

  it('올리는 중에 적용하면 늦게 온 업로드 응답은 무시한다', async () => {
    let resolveUpload: (value: ProductImageResponse) => void = () => {};
    const upload = vi.fn(
      () => new Promise<ProductImageResponse>((resolve) => (resolveUpload = resolve)),
    );
    const { result } = renderHook(() => useProductImageUpload(upload));
    act(() => {
      void result.current.select(pngFile());
    });

    act(() => result.current.applyGenerated(GENERATED));
    await act(async () => resolveUpload(RESPONSE));

    expect(result.current.state).toMatchObject({ status: 'uploaded', image: { id: 'img-gen-1' } });
  });
});
