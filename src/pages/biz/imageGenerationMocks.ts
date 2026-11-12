import { imageInputSignature } from './imageGenerationForm';
import type {
  GeneratedImage,
  ImageGenerationJobResult,
  ImageGenerationRequest,
} from './imageGenerationTypes';
import type { ImageGenerationApi, ImageGenerationState } from './useImageGeneration';

/*
 * 대표 이미지 생성 목(화면 상태 미리보기용, src/pages/dev). 실제 API 대신 쓴다.
 * 상태는 Figma "SCR-019 … 대표 이미지 AI 생성" 프레임 12가지(데스크톱 1440·모바일 390)에 맞춘다. 운영 화면은 api/imageGenerations.ts를 쓴다.
 */

/** 접수만 받고 끝나지 않는 API. 미리보기에서 "AI로 만들기"를 누르면 계속 생성 중이다. */
export const NEVER_FINISHING_IMAGE_GENERATION_API: ImageGenerationApi = {
  submit: () =>
    Promise.resolve({
      jobId: 'job-mock-image-generation',
      type: 'image_draft',
      status: 'CREATED',
      statusUrl: '/api/v1/ai-jobs/job-mock-image-generation',
      attemptNo: 1,
      remainingRetries: 2,
    }),
  getJob: () =>
    Promise.resolve({
      jobId: 'job-mock-image-generation',
      type: 'image_draft',
      status: 'RUNNING',
    }),
};

export const MOCK_GENERATION_GROUP_ID = '3f2b6c1e-0000-4000-8000-0000000000aa';

export type MockImageGenerationScenario =
  /** 생성 중(Figma 생성 중). */
  | 'running'
  /** 결과 카드, 입력을 고쳐 다시 만들 수 있다(Figma 결과). */
  | 'result'
  /** 결과 카드, 입력이 그대로라 다시 만들기가 막힌다(Figma 다시 만들기 막힘). */
  | 'unchanged'
  /** 이미지를 적용한 뒤(Figma 적용 후). 카드는 닫혔고 마지막 완료 생성만 남았다. */
  | 'applied'
  /** 작업 FAILED(Figma 오류 · 생성 실패). */
  | 'failed'
  /** 그룹 3번을 다 썼다(Figma 오류 · 횟수 소진). 마지막 결과 카드가 남는다. */
  | 'limit'
  /** 하루 상한(Figma 오류 · 하루 상한). */
  | 'daily-limit'
  /** AI 연결 실패(Figma 오류 · AI 사용 불가). */
  | 'unavailable'
  /** AI 월 예산 상한(Figma 오류 · 예산 초과). */
  | 'budget';

/**
 * 시나리오별 처음 상태. 같은 입력이라는 비교값은 미리보기 화면의 입력(request)에서 만든다.
 * result·limit은 입력이 달라진 채라 다시 만들 수 있는 모양(다른 비교값)으로 둔다.
 */
export function mockImageGenerationState(
  scenario: MockImageGenerationScenario,
  imageUrl: string,
  request: ImageGenerationRequest,
): ImageGenerationState {
  const image: GeneratedImage = { id: 'img-mock-1', url: imageUrl, mimeType: 'image/webp' };
  const sameInput = imageInputSignature(request);
  const editedInput = imageInputSignature({
    ...request,
    keyFeatures: `${request.keyFeatures} (수정)`,
  });
  const candidate = (attemptNo: number, remainingRetries: number): ImageGenerationJobResult => ({
    image,
    attemptNo,
    remainingRetries,
  });
  switch (scenario) {
    case 'running':
      return { isRunning: true };
    case 'result':
      return {
        isRunning: false,
        candidate: candidate(1, 2),
        lastCompleted: { signature: editedInput, attemptNo: 1, remainingRetries: 2 },
      };
    case 'unchanged':
      return {
        isRunning: false,
        candidate: candidate(1, 2),
        lastCompleted: { signature: sameInput, attemptNo: 1, remainingRetries: 2 },
      };
    case 'applied':
      return {
        isRunning: false,
        lastCompleted: { signature: sameInput, attemptNo: 1, remainingRetries: 2 },
      };
    case 'failed':
      return {
        isRunning: false,
        failure: { kind: 'failed', error: { code: 'IMAGE_GENERATION_FAILED', message: '' } },
      };
    case 'limit':
      return {
        isRunning: false,
        candidate: candidate(3, 0),
        lastCompleted: { signature: editedInput, attemptNo: 3, remainingRetries: 0 },
        failure: {
          kind: 'limit',
          error: { code: 'IMAGE_GENERATION_LIMIT', message: '' },
        },
      };
    case 'daily-limit':
      return {
        isRunning: false,
        failure: {
          kind: 'daily-limit',
          error: { code: 'IMAGE_GENERATION_DAILY_LIMIT', message: '' },
        },
      };
    case 'unavailable':
      return {
        isRunning: false,
        failure: { kind: 'unavailable', error: { code: 'AI_UNAVAILABLE', message: '' } },
      };
    case 'budget':
      return {
        isRunning: false,
        failure: { kind: 'budget', error: { code: 'AI_BUDGET_EXCEEDED', message: '' } },
      };
  }
}
