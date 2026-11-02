/*
 * 대표 이미지 선택 규칙(ROC-45). 백엔드 ADR(2026-10-29-product-image-upload)과 같은 형식·크기로 먼저 막는다.
 * 백엔드는 파일 내용으로 형식을 판정하므로, 브라우저가 알려 주는 MIME 형식으로 통과한 파일도 서버가 거절할 수 있다.
 * 가로·세로(px)는 검사하지 않는다(백엔드도 검사하지 않음).
 */
export const IMAGE_ALLOWED_TYPES = ['image/jpeg', 'image/png', 'image/webp'] as const;
/** 최대 5MB(백엔드 rocket.product-image.max-bytes, 잠정). */
export const IMAGE_MAX_BYTES = 5 * 1024 * 1024;
/** 파일 선택 창 필터. */
export const IMAGE_ACCEPT = IMAGE_ALLOWED_TYPES.join(',');

/** 사용자 결정: 백엔드 기준 문구. Figma Upload Box 문구 구조를 유지하고 HEIC·10MB·px 안내는 뺐다. */
export const IMAGE_GUIDE_TEXT =
  'JPG·PNG·WebP · 최대 5MB · 1:1 권장 · 브랜드명·로고가 보이지 않는 이미지';

export type ImageSelectionError = 'type' | 'size';

/*
 * 문구는 요구사항 §8(위반 사유·허용 형식·최대 크기 안내, 실패와 재시도 안내)을 따른다.
 * 원문이 없어 백엔드 메시지("이미지는 최대 5MB까지 올릴 수 있습니다.")를 해요체로 옮겼다.
 */
const SELECTION_ERROR_MESSAGES: Record<ImageSelectionError, string> = {
  type: 'JPG·PNG·WebP 이미지만 올릴 수 있어요. 다른 이미지를 선택해 주세요.',
  size: '이미지는 최대 5MB까지 올릴 수 있어요. 다른 이미지를 선택해 주세요.',
};
/** 업로드 실패(502 UPLOAD_FAILED)에 서버 message가 없을 때. */
export const IMAGE_UPLOAD_FAILED_MESSAGE =
  '이미지를 저장하지 못했어요. 잠시 후 다시 시도해 주세요.';
/** 최종 미리보기 때 대표 이미지가 없을 때. Figma 50:537 문구. */
export const IMAGE_MISSING_MESSAGE =
  '대표 이미지가 없으면 진열 요청을 할 수 없어요. 이미지를 올려 주세요.';
export const IMAGE_UPLOADING_MESSAGE = '대표 이미지를 올리는 중이에요. 끝나면 다시 눌러 주세요.';

interface FileLike {
  type: string;
  size: number;
}

/** 크기를 형식보다 먼저 본다(백엔드 검사 순서와 같게). */
export function validateImageFile(file: FileLike): ImageSelectionError | null {
  if (file.size > IMAGE_MAX_BYTES) return 'size';
  if (!(IMAGE_ALLOWED_TYPES as readonly string[]).includes(file.type)) return 'type';
  return null;
}

export function imageSelectionErrorMessage(error: ImageSelectionError): string {
  return SELECTION_ERROR_MESSAGES[error];
}

const BYTES_PER_KB = 1024;
const BYTES_PER_MB = 1024 * 1024;

/** 2.1MB · 512KB. 1MB 미만은 KB로 올림해 보인다. */
export function formatByteSize(bytes: number): string {
  if (bytes >= BYTES_PER_MB) {
    const mb = Math.round((bytes / BYTES_PER_MB) * 10) / 10;
    return `${mb}MB`;
  }
  return `${Math.max(1, Math.ceil(bytes / BYTES_PER_KB))}KB`;
}
