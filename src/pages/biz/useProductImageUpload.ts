import { useEffect, useRef, useState } from 'react';
import { toLoadError } from '../../components/shop/loadError';
import { GENERATED_IMAGE_NAME } from './imageGenerationText';
import type { GeneratedImage } from './imageGenerationTypes';
import type {
  ProductImageResponse,
  ProductImageState,
  SelectedProductImage,
} from './productCreateTypes';

export type UploadProductImage = (file: File) => Promise<ProductImageResponse>;

/**
 * 대표 이미지 선택·업로드 상태(ROC-45). 업로드 함수만 바꿔 쓴다(ROC-44부터 POST /product-images).
 * - 고르면 바로 로컬 미리보기 주소를 만들어 업로드 중에도 미리보기에 보인다.
 * - 다른 파일로 바꾸거나, 지우거나, 화면을 떠나면 이전 로컬 주소를 해제한다.
 * - 바꾸거나 지운 뒤 늦게 온 응답은 무시한다.
 */
export function useProductImageUpload(
  upload: UploadProductImage,
  /** 처음 상태. 반려 상품 재요청(SCR-022)이 이전에 올린 대표 이미지로 시작할 때 넘긴다. 기본은 비어 있음. */
  initialState: ProductImageState = { status: 'empty' },
) {
  const [state, setState] = useState<ProductImageState>(initialState);
  // 지금 쓰는 로컬 주소와 마지막 요청 번호. 화면에 그리지 않는 값이라 ref에 둔다.
  const previewUrlRef = useRef<string | null>(null);
  const requestIdRef = useRef(0);

  function replacePreviewUrl(next: string | null) {
    if (previewUrlRef.current) URL.revokeObjectURL(previewUrlRef.current);
    previewUrlRef.current = next;
  }

  useEffect(() => {
    const previewUrls = previewUrlRef;
    return () => {
      if (previewUrls.current) URL.revokeObjectURL(previewUrls.current);
      previewUrls.current = null;
    };
  }, []);

  async function start(selected: SelectedProductImage & { file: File }) {
    const requestId = ++requestIdRef.current;
    setState({ status: 'uploading', selected });
    try {
      const image = await upload(selected.file);
      if (requestId !== requestIdRef.current) return;
      setState({ status: 'uploaded', selected, image });
    } catch (error) {
      if (requestId !== requestIdRef.current) return;
      setState({ status: 'failed', selected, error: toLoadError(error) ?? {} });
    }
  }

  function select(file: File) {
    const previewUrl = URL.createObjectURL(file);
    replacePreviewUrl(previewUrl);
    return start({ name: file.name, byteSize: file.size, previewUrl, file });
  }

  function retry() {
    if (state.status !== 'failed' || !state.selected.file) return;
    return start({ ...state.selected, file: state.selected.file });
  }

  /**
   * AI로 만든 이미지를 대표 이미지로 적용한다(ROC-306). 이미 서버에 있는 이미지라 올리지 않고 바로 올라간 상태로 둔다.
   * 진행 중인 업로드의 늦은 응답은 무시하고, 이전 로컬 미리보기 주소는 해제한다.
   */
  function applyGenerated(image: GeneratedImage) {
    requestIdRef.current += 1;
    replacePreviewUrl(null);
    setState({
      status: 'uploaded',
      selected: { name: GENERATED_IMAGE_NAME, byteSize: 0, isGenerated: true },
      image: { id: image.id, imageType: 'generated', mimeType: image.mimeType, url: image.url },
    });
  }

  function remove() {
    requestIdRef.current += 1;
    replacePreviewUrl(null);
    setState({ status: 'empty' });
  }

  return { state, select, retry, remove, applyGenerated };
}
