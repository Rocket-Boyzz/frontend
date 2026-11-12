import type { AiJobError, AiJobStatus } from './ideaAnalysisTypes';

/*
 * 대표 이미지 AI 생성(SCR-019 "✧ AI로 만들기", ROC-306)이 쓰는 서버 응답 모양.
 * 출처: backend origin/develop ImageGenerationController·ImageDraftResultHandler(ROC-303),
 * 공통 ADR-072, backend ADR 2026-11-12-product-image-generation.
 * 응답의 check·style은 화면이 읽지도 보이지도 않는다(사용자 결정 2026-11-12: 자동 검사 흐름은 화면에 없고 운영자 심사로만 확인한다).
 */

/** POST /product-image-generations 본문. keywords는 비어 있으면 보내지 않는다. */
export interface ImageGenerationRequest {
  /** 상품 작성 한 번에 하나. 프론트가 uuid로 만들고, 다시 만들기 횟수(처음 1회 + 다시 만들기 2회)를 이 그룹 단위로 센다. */
  generationGroupId: string;
  name: string;
  /** 소분류(depth 3) id. JSON 정수. */
  categoryId: number;
  /** 서버는 문자열 하나로 받는다. */
  keyFeatures: string;
  keywords?: string[];
}

/** 202 접수 응답. status가 이미 FAILED일 수 있다. */
export interface ImageGenerationAccepted {
  jobId: string;
  type: 'image_draft';
  status: AiJobStatus;
  statusUrl: string;
  /** 이 그룹에서 몇 번째 시도인지(1~3). */
  attemptNo: number;
  /** 남은 다시 만들기 횟수. */
  remainingRetries: number;
}

/** 생성한 이미지. 적용하면 id가 수정본의 mainProductImageId가 된다. */
export interface GeneratedImage {
  id: string;
  url: string;
  mimeType: string;
}

/** 완료한 작업의 결과(화면이 읽는 부분만). */
export interface ImageGenerationJobResult {
  image: GeneratedImage;
  attemptNo: number;
  remainingRetries: number;
}

/** GET /ai-jobs/{jobId} 응답(type: image_draft). 값이 없는 키는 빠진다. */
export interface ImageGenerationJob {
  jobId: string;
  type: 'image_draft';
  status: AiJobStatus;
  traceId?: string;
  createdAt?: string;
  result?: ImageGenerationJobResult;
  error?: AiJobError;
}
