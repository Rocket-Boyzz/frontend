import type { ReactNode } from 'react';
import { NEVER_FINISHING_IMAGE_GENERATION_API } from '../biz/imageGenerationMocks';
import {
  type ImageGenerationController,
  type ImageGenerationState,
  useImageGeneration,
} from '../biz/useImageGeneration';

/**
 * 대표 이미지 AI 생성(ROC-306) 상태 미리보기. 생성 상태(useImageGeneration)를 들고 화면을 그린다.
 * 처음 상태(결과 카드·진행·오류)를 넘길 수 있고, 미리보기에서 "AI로 만들기"를 누르면 계속 생성 중이다.
 */
export function GenerationPreview({
  initialState,
  render,
}: {
  initialState?: ImageGenerationState;
  render: (imageGeneration: ImageGenerationController) => ReactNode;
}) {
  const imageGeneration = useImageGeneration(NEVER_FINISHING_IMAGE_GENERATION_API, initialState);
  return render(imageGeneration);
}
