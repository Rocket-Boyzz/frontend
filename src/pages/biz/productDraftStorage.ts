import { toProductValues } from './ideaAnalysisStorage';
import type { ProductCreateValues } from './productCreateForm';

/*
 * SCR-019 "임시 저장"은 서버에 두지 않고 브라우저(localStorage)에만 둔다(공통 ADR-005).
 * 입력값(전체 중량 포함)과 저장 시각, 대표 이미지 생성 그룹 id(ROC-306)만 담는다. 이미지 파일은 브라우저에 남길 수 없어 담지 않는다.
 * 그룹 id를 함께 두는 이유: 임시 저장을 다시 열어도 같은 상품 작성으로 보고 다시 만들기 횟수(그룹당 3번)를 이어 세기 위해서다.
 * 탭 전환 자동 보관(naeil.biz.createRouteDraft)과는 따로 둔다: 그쪽은 사용자 조작 없이 떠날 때 담고 꺼내면 지우지만,
 * 이 값은 사용자가 누른 저장이라 꺼내도 남고 새로 저장하거나 로그아웃·세션 만료·새 로그인 때만 지워진다
 * (저장소 ADR 2026-11-03-idea-analysis-storage-and-start-route).
 */
export const PRODUCT_DRAFT_STORAGE_KEY = 'naeil.biz.productDraft';

/** 접근 자체가 예외를 던질 수 있다(사생활 보호 모드, 저장소 차단). */
type GetStorage = () => Storage;
const defaultStorage: GetStorage = () => window.localStorage;

export interface ProductDraft {
  values: ProductCreateValues;
  /** ISO 8601 UTC */
  savedAt: string;
  /** 대표 이미지 생성 그룹 id(uuid). 없으면 새로 만든다(이 기능 이전에 저장한 값). */
  generationGroupId?: string;
}

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

/** 입력값을 임시 저장하고 저장 시각(ISO)을 돌려준다. 저장하지 못했으면 null(저장 안내를 띄우지 않는다). */
export function saveProductDraft(
  values: ProductCreateValues,
  now: () => Date = () => new Date(),
  getStorage = defaultStorage,
  generationGroupId?: string,
): string | null {
  const savedAt = now().toISOString();
  // 입력 칸 밖의 값이 섞여 들어오지 않게 아는 칸만 골라 담는다.
  const draft: ProductDraft = {
    values: toProductValues(values) ?? values,
    savedAt,
    ...(generationGroupId && { generationGroupId }),
  };
  try {
    getStorage().setItem(PRODUCT_DRAFT_STORAGE_KEY, JSON.stringify(draft));
    return savedAt;
  } catch (error) {
    console.warn('[product-draft] 임시 저장을 브라우저에 저장하지 못했습니다.', error);
    return null;
  }
}

/** 임시 저장한 값. 없거나 읽을 수 없으면 null. 다른 버전이 저장한 값일 수 있어 아는 칸만 읽고 빠진 칸은 빈 값으로 채운다. */
export function loadProductDraft(getStorage = defaultStorage): ProductDraft | null {
  try {
    const raw = getStorage().getItem(PRODUCT_DRAFT_STORAGE_KEY);
    if (raw === null) return null;
    const stored: unknown = JSON.parse(raw);
    if (!isRecord(stored) || typeof stored.savedAt !== 'string') return null;
    const values = toProductValues(stored.values);
    if (!values) return null;
    const { generationGroupId } = stored;
    return {
      values,
      savedAt: stored.savedAt,
      // uuid 모양이 아니면 서버가 400으로 거절하므로 버리고 새로 만든다.
      ...(typeof generationGroupId === 'string' &&
        UUID_PATTERN.test(generationGroupId) && { generationGroupId }),
    };
  } catch (error) {
    console.warn('[product-draft] 임시 저장을 읽지 못해 없는 것으로 봅니다.', error);
    return null;
  }
}

/** 로그아웃·세션 만료·새 로그인 때 부른다(main.tsx에서 등록). 새로고침·세션 복원 때는 부르지 않는다. */
export function clearProductDraft(getStorage = defaultStorage) {
  try {
    getStorage().removeItem(PRODUCT_DRAFT_STORAGE_KEY);
  } catch (error) {
    console.warn('[product-draft] 임시 저장을 지우지 못했습니다.', error);
  }
}
