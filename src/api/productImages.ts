import type { ProductImageResponse } from '../pages/biz/productCreateTypes';
import { unexpectedResponseError } from './apiError';
import { postJson } from './client';

/*
 * 대표 이미지 업로드 API(backend ADR 2026-10-29-product-image-upload). 기업만 부른다.
 * multipart/form-data 파트 이름 `file` 1개. JPG·PNG·WebP, 최대 5MB는 화면이 먼저 확인하고(productImageRules),
 * 서버도 400 UNSUPPORTED_IMAGE_TYPE·IMAGE_TOO_LARGE, 502 UPLOAD_FAILED로 다시 확인한다.
 */

export const PRODUCT_IMAGES_PATH = '/product-images';

/**
 * 업로드 요청의 시간 제한(ms). 이미지는 최대 5MB라 느린 망(약 1Mbps)에서는 40초 남짓 걸려
 * 전역 기본값(10초, client.ts)으로는 끝나기 전에 실패할 수 있다. 이 요청에만 적용한다.
 */
export const PRODUCT_IMAGE_UPLOAD_TIMEOUT_MS = 60_000;

/** multipart 파트 이름. 서버는 이 파트 하나만 읽는다. */
const IMAGE_PART_NAME = 'file';

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

function parseProductImage(data: unknown, status: number): ProductImageResponse {
  if (
    !isRecord(data) ||
    typeof data.id !== 'string' ||
    data.id.length === 0 ||
    data.imageType !== 'upload' ||
    typeof data.mimeType !== 'string' ||
    typeof data.byteSize !== 'number' ||
    typeof data.url !== 'string' ||
    typeof data.createdAt !== 'string'
  ) {
    throw unexpectedResponseError(status);
  }
  return {
    id: data.id,
    imageType: 'upload',
    mimeType: data.mimeType,
    byteSize: data.byteSize,
    url: data.url,
    createdAt: data.createdAt,
  };
}

/**
 * 대표 이미지를 올린다. 응답 id가 수정본 저장의 mainProductImageId다.
 * Content-Type은 직접 넣지 않는다(브라우저가 multipart 경계를 붙여 보낸다).
 */
export function uploadProductImage(file: File): Promise<ProductImageResponse> {
  const form = new FormData();
  form.append(IMAGE_PART_NAME, file);
  return postJson(PRODUCT_IMAGES_PATH, form, parseProductImage, {
    timeout: PRODUCT_IMAGE_UPLOAD_TIMEOUT_MS,
  });
}
