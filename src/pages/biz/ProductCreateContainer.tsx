import { useQuery } from '@tanstack/react-query';
import { type ReactNode, useCallback, useEffect, useRef, useState } from 'react';
import { ApiError } from '../../api/apiError';
import {
  CATEGORIES_QUERY_KEY,
  CATEGORIES_STALE_TIME_MS,
  getCategories,
} from '../../api/categories';
import { ideaAnalysisApi as defaultIdeaAnalysisApi } from '../../api/ideaAnalyses';
import { imageGenerationApi as defaultImageGenerationApi } from '../../api/imageGenerations';
import { introDraftApi as defaultIntroDraftApi } from '../../api/introDrafts';
import { createProductDraft, saveProductRevision } from '../../api/productDrafts';
import { createSubmitAttempts } from '../../api/productSubmitAttempts';
import { uploadProductImage } from '../../api/productImages';
import { toLoadError } from '../../components/shop/loadError';
import { createUuidV4 } from '../../utils/uuid';
import type { CreateRoute } from './createFlow';
import { IdeaInputPage, type IdeaInputAnalysis } from './IdeaInputPage';
import {
  discardProductRouteSwitchDraft,
  loadIdeaAnalysis,
  loadIdeaJob,
  loadInitialOneLiner,
  saveIdeaAnalysis,
  saveIdeaDraft,
  saveRouteSwitchDraft,
  takeProductRouteSwitchDraft,
} from './ideaAnalysisStorage';
import {
  agentStatusesForError,
  agentStatusesForRunning,
  loadedAnalysisNotice,
  productDraftRestoredText,
  toProductPrefill,
} from './ideaAnalysisText';
import type { IdeaAnalysisResult } from './ideaAnalysisTypes';
import { IdeaResultPage } from './IdeaResultPage';
import { EMPTY_PRODUCT_CREATE_VALUES, type ProductCreateValues } from './productCreateForm';
import {
  type PreviewSaveOutcome,
  ProductCreatePage,
  type SubmitOutcome,
} from './ProductCreatePage';
import type { ProductDraftInput } from './productCreateTypes';
import { DRAFT_NOT_FOUND_CODE, toSaveFailure } from './productDraftErrors';
import { clearProductDraft, loadProductDraft, saveProductDraft } from './productDraftStorage';
import { toSubmitFailure } from './productSubmitErrors';
import { type IdeaAnalysisApi, type IdeaAnalysisState, useIdeaAnalysis } from './useIdeaAnalysis';
import { type ImageGenerationApi, useImageGeneration } from './useImageGeneration';
import type { IntroDraftApi } from './useIntroDraft';
import { usePriceReference } from './usePriceReference';
import { useProductImageUpload } from './useProductImageUpload';

/** 1차 경로 안의 화면. input = SCR-017, result = SCR-018, product = SCR-019~021. */
type IdeaStage = 'input' | 'result' | 'product';

/** SCR-019 처음 값. 1차 결과 채움·탭 전환 자동 보관에서 온다. notice는 1차 결과를 불러왔을 때만 있다. */
interface ProductStart {
  values?: Partial<ProductCreateValues>;
  notice?: string;
}

function toIdeaInputAnalysis(state: IdeaAnalysisState): IdeaInputAnalysis {
  switch (state.status) {
    case 'running':
      return {
        status: 'running',
        agents: agentStatusesForRunning(state.jobStatus),
        ...(state.traceId && { traceId: state.traceId }),
      };
    case 'failed':
      return {
        status: 'failed',
        error: state.error,
        agents: agentStatusesForError(state.error.code),
      };
    default:
      // 완료되면 곧바로 SCR-018로 넘어가므로 SCR-017에는 처음 상태로 둔다.
      return { status: 'idle' };
  }
}

export interface ProductCreateContainerProps {
  /** 1차 분석 접수·작업 조회. 기본은 실제 API(src/api/ideaAnalyses.ts)다. 테스트·미리보기만 바꿔 넣는다. */
  ideaAnalysisApi?: IdeaAnalysisApi;
  /** 설명 초안 접수·작업 조회. 기본은 실제 API(api/introDrafts.ts). 테스트만 바꿔 넣는다. */
  introDraftApi?: IntroDraftApi;
  /** 대표 이미지 생성 접수·작업 조회. 기본은 실제 API(api/imageGenerations.ts). 테스트만 바꿔 넣는다. */
  imageGenerationApi?: ImageGenerationApi;
}

/**
 * 상품 생성 도우미(/biz/create, SCR-017~021) 화면 연결. 1차 분석(ROC-42)과 상품 작성(SCR-019, ROC-44)은 실제 API를 부른다.
 * - 시작 방식: 1차 아이디어 사전 분석(기본, SCR-017 → 018 → 019) / 2차 바로 만들기(SCR-019)
 * - 1차 분석: POST /idea-analyses 접수 + GET /ai-jobs/{jobId} 2초 조회(ROC-42). 조회 중인 작업은 naeil.biz.ideaJob에 보관해
 *   화면을 다시 열면(새로고침 포함) 그 jobId로 이어 조회한다. 네이버 조회가 작업 조회로 진행돼 조회가 멈추면 30분 뒤 WAIT_EXPIRED가 된다.
 * - 1차 결과: 브라우저(localStorage)에만 두고 SCR-019 분류·키워드 칸에 채운다(ADR-007)
 * - 시작 방식 탭을 바꾸면 한 줄 소개·SCR-019 텍스트·선택 입력을 자동으로 담고 돌아오면 채운다. 이미지는 지운다.
 *   (저장소 ADR 2026-11-03-idea-analysis-storage-and-start-route)
 * - 분류 목록·가격 참고: GET /categories·GET /categories/{id}/price-stats, 대표 이미지: POST /product-images (ROC-44)
 * - 등록 건: 처음 "최종 미리보기"에서 POST /product-drafts로 만들고 이어서 POST …/revisions로 수정본을 저장한다.
 *   그 뒤에는 같은 등록 건에 수정본만 저장한다. 등록 건 id는 화면 메모리에만 두어, 새로고침하면 다음 저장에서 새로 만든다.
 * - 진열 요청(SCR-020 "확정 및 진열 요청", ROC-49): 저장해 둔 최신 수정본으로 POST …/submit을 보낸다.
 *   Idempotency-Key는 시도마다 새로 만들고 서버 처리 여부를 모를 때(연결 실패·5xx 등)만 같은 키로 다시 보낸다(api/productSubmitAttempts.ts).
 * - 임시 저장은 브라우저(naeil.biz.productDraft)에만 두고, 바로 만들기를 열 때 채운다(탭 전환 자동 보관이 있으면 그것이 먼저).
 */
export function ProductCreateContainer({
  ideaAnalysisApi,
  introDraftApi,
  imageGenerationApi,
}: ProductCreateContainerProps) {
  const analysis = useIdeaAnalysis(ideaAnalysisApi ?? defaultIdeaAnalysisApi);
  const [route, setRoute] = useState<CreateRoute>('idea');
  const [ideaStage, setIdeaStage] = useState<IdeaStage>('input');
  // 이어 조회할 작업이 있으면 그 작업을 접수한 한 줄 소개를 채운다(분석 중에는 입력칸이 읽기 전용이다).
  const [oneLiner, setOneLiner] = useState(() => loadIdeaJob()?.oneLiner ?? loadInitialOneLiner());
  const [draftSavedAt, setDraftSavedAt] = useState<string>();
  const [ideaResult, setIdeaResult] = useState<IdeaAnalysisResult | null>(null);
  // 지금 SCR-019의 처음 값과, 1차 결과로 시작한 SCR-019의 처음 값(탭을 바꿨다 돌아올 때 다시 쓴다).
  const [productStart, setProductStart] = useState<ProductStart>({});
  const [ideaProductStart, setIdeaProductStart] = useState<ProductStart | null>(null);
  // SCR-019가 알린 지금 입력. 탭을 떠날 때 담는다(이벤트 처리에서만 읽고 쓴다).
  const productValuesRef = useRef<ProductCreateValues | null>(null);
  // 탭을 떠날 때 담은 SCR-019 입력의 메모리 사본(브라우저 저장 실패 대비).
  const keptProductValuesRef = useRef<Partial<Record<CreateRoute, ProductCreateValues>>>({});
  // SCR-019를 새로 그릴 때마다 늘려 처음 값(initialValues)을 다시 적용한다.
  const [productEntry, setProductEntry] = useState(0);
  const [subCategoryId, setSubCategoryId] = useState<number | null>(null);
  const image = useProductImageUpload(uploadProductImage);
  /*
   * 대표 이미지 생성 그룹 id와 생성 상태(결과 카드·남은 횟수·진행 중 작업, ROC-306). 시작 방식별로 상품 작성 한 번에 하나이고,
   * 다시 만들기 횟수(그룹당 3번)를 서버가 그룹 단위로 센다. 상태는 그룹 id와 같은 범위로 이 컨테이너가 들고 있어,
   * 탭을 바꿨다 돌아와 SCR-019를 새로 그려도 결과 카드와 남은 횟수가 남는다(진행 중이던 작업도 이어 조회한다).
   * 새 상품 만들기·1차 결과로 새로 시작하거나 다른 그룹의 임시 저장을 열면 id를 바꾸고 상태를 비운다. 임시 저장에는 id를 함께 담는다.
   */
  const [generationGroupIds, setGenerationGroupIds] = useState<Record<CreateRoute, string>>(() => ({
    idea: createUuidV4(),
    direct: createUuidV4(),
  }));
  const resolvedImageGenerationApi = imageGenerationApi ?? defaultImageGenerationApi;
  const imageGenerations = {
    idea: useImageGeneration(resolvedImageGenerationApi),
    direct: useImageGeneration(resolvedImageGenerationApi),
  };
  function renewGenerationGroupId(target: CreateRoute, next: string = createUuidV4()) {
    setGenerationGroupIds((previous) => ({ ...previous, [target]: next }));
    imageGenerations[target].reset();
  }
  // 시작 방식별로 만든 등록 건 id. 이벤트 처리에서만 읽고 쓴다(화면에 그리지 않는다).
  const draftIdsRef = useRef<Partial<Record<CreateRoute, string>>>({});
  // 진열 요청 Idempotency-Key(등록 건별). 서버 처리 여부를 모를 때만 같은 키로 다시 보낸다(api/productSubmitAttempts.ts).
  const [submitAttempts] = useState(createSubmitAttempts);
  const categoriesQuery = useQuery({
    queryKey: CATEGORIES_QUERY_KEY,
    queryFn: getCategories,
    staleTime: CATEGORIES_STALE_TIME_MS,
  });
  const categories = categoriesQuery.data?.items;
  // 지금 결과. SCR-019로 넘어갈 때 방금 본 결과를 읽는다(이벤트 처리에서만 읽고 쓴다).
  const ideaResultRef = useRef<IdeaAnalysisResult | null>(null);
  const screenRef = useRef<HTMLDivElement>(null);
  const screenKey =
    route === 'direct' ? `direct-${productEntry}` : `idea-${ideaStage}-${productEntry}`;
  const shownScreenKeyRef = useRef(screenKey);

  /*
   * 같은 주소 안에서 화면(SCR-017·018·019, 시작 방식)이 바뀌면 맨 위로 올리고 새 화면 제목으로 포커스를 옮긴다.
   * 누른 버튼이 사라져 포커스가 body로 가고 스크롤 위치가 남는 것을 막는다(처음 그릴 때는 하지 않는다).
   */
  useEffect(() => {
    if (shownScreenKeyRef.current === screenKey) return;
    shownScreenKeyRef.current = screenKey;
    window.scrollTo(0, 0);
    const root = screenRef.current;
    const heading =
      root?.querySelector<HTMLElement>('h1') ?? root?.querySelector<HTMLElement>('h2');
    if (!heading) return;
    if (!heading.hasAttribute('tabindex')) heading.setAttribute('tabindex', '-1');
    heading.focus({ preventScroll: true });
  }, [screenKey]);

  /**
   * 분석이 끝났으면 결과를 화면에 두고 브라우저에도 저장한 뒤 SCR-018로 간다(저장에 실패해도 화면은 이 값을 쓴다).
   * 새 분석이 이전 결과를 덮어쓰고, 로그아웃하면 지운다(clearIdeaAnalysisStorage). 실패·취소(null)이면 SCR-017에 머문다.
   * 화면 상태를 바꾸는 함수뿐이라 처음 열 때 이어 조회하는 효과가 의존성 경고 없이 쓸 수 있게 useCallback으로 둔다.
   */
  const showAnalysisResult = useCallback((result: IdeaAnalysisResult | null) => {
    if (!result) return;
    ideaResultRef.current = result;
    setIdeaResult(result);
    saveIdeaAnalysis(result);
    setIdeaStage('result');
  }, []);

  /*
   * 화면을 처음 열 때 조회하던 1차 분석이 있으면 이어 간다(새로고침·다른 화면에서 돌아옴).
   * 네이버 조회는 작업 조회가 와야 진행돼, 조회를 멈춘 채 30분이 지나면 작업이 WAIT_EXPIRED로 끝난다.
   * resume은 안정된 함수라 이 효과는 화면을 처음 그릴 때만 돈다(StrictMode의 두 번째 실행은 첫 실행을 대신한다).
   */
  const { resume } = analysis;
  useEffect(() => {
    const saved = loadIdeaJob();
    if (!saved) return;
    void resume(saved).then(showAnalysisResult);
  }, [resume, showAnalysisResult]);

  // 고른 소분류의 가격 참고. 고른 소분류에서 계산할 수 있어 상태로 따로 두지 않는다.
  const { priceReference, retry: retryPriceReference } = usePriceReference(subCategoryId);

  /**
   * SCR-019를 새로 그린다. 대표 이미지는 브라우저에 남길 수 없어 지운다.
   * 처음 값(1차 결과 채움·복원한 입력)을 지금 입력으로 둬서, 고치지 않고 탭을 떠나도 그대로 담긴다.
   */
  function openProductPage(start: ProductStart) {
    setProductStart(start);
    const startSub = start.values?.subCategoryId;
    setSubCategoryId(startSub ? Number(startSub) : null);
    image.remove();
    productValuesRef.current = start.values
      ? { ...EMPTY_PRODUCT_CREATE_VALUES, ...start.values }
      : null;
    setProductEntry((entry) => entry + 1);
  }

  /**
   * 시작 방식 탭을 떠날 때 입력을 자동으로 담는다(사용자 결정 2026-11-03, 확인 창 없음).
   * 한 줄 소개와 SCR-019 텍스트·선택 값만 브라우저에 담는다. 사용자가 누른 "임시 저장" 안내와는 따로 둔다.
   * SCR-019 값은 메모리에도 둬서, 브라우저 저장이 실패해도(용량 초과 등) 이 화면 안에서는 다시 채운다.
   */
  function keepInputOnLeave() {
    const productValues = productValuesRef.current;
    const isOnProductPage = route === 'direct' || ideaStage === 'product';
    const shouldKeepProduct = isOnProductPage && productValues !== null;
    if (shouldKeepProduct) keptProductValuesRef.current[route] = productValues;
    saveRouteSwitchDraft({
      ...(route === 'idea' && { oneLiner }),
      ...(shouldKeepProduct && { product: { route, values: productValues } }),
    });
  }

  /** 그 시작 방식으로 돌아올 때 담아 둔 SCR-019 입력. 이 화면 안의 최신 값(메모리)을 먼저, 없으면 브라우저 값을 쓴다. */
  function takeKeptProductValues(next: CreateRoute): ProductCreateValues | null {
    const stored = takeProductRouteSwitchDraft(next);
    return keptProductValuesRef.current[next] ?? stored;
  }

  /**
   * 바로 만들기 SCR-019의 처음 값. 탭을 떠날 때 자동으로 담은 값이 있으면 그것을, 없으면 사용자가 임시 저장한 값을 쓴다.
   * 탭 전환 보관은 방금 떠난 같은 시작 방식 화면이라 임시 저장(꺼내도 남아 있는 값)보다 나중에 담긴 값이다.
   */
  function startOfDirect(): ProductStart {
    const kept = takeKeptProductValues('direct');
    if (kept) return { values: kept };
    const draft = loadProductDraft();
    if (!draft) return {};
    // 임시 저장에 그룹 id가 있으면 이어 쓴다(같은 상품 작성의 생성 횟수를 이어 센다).
    if (draft.generationGroupId && draft.generationGroupId !== generationGroupIds.direct) {
      renewGenerationGroupId('direct', draft.generationGroupId);
    }
    return { values: draft.values, notice: productDraftRestoredText(draft.savedAt) };
  }

  function handleRouteChange(next: CreateRoute) {
    if (next === route) return;
    keepInputOnLeave();
    // 분석 중에 탭을 바꾸면 분석은 취소한다.
    analysis.cancel();
    setRoute(next);
    if (next === 'direct') {
      openProductPage(startOfDirect());
      return;
    }
    // 1차 경로는 떠난 화면으로 돌아간다. 상품 작성이었으면 1차 결과 채움 위에 담아 둔 입력을 다시 채운다.
    if (ideaStage === 'product') {
      const kept = takeKeptProductValues('idea');
      openProductPage({
        values: { ...ideaProductStart?.values, ...kept },
        notice: ideaProductStart?.notice,
      });
    }
  }

  async function handleStart(text: string) {
    showAnalysisResult(await analysis.start(text));
  }

  function handleSaveDraft() {
    // 저장하지 못했으면 저장 안내를 띄우지 않는다(실패는 저장소 모듈이 경고 로그로 남긴다).
    setDraftSavedAt(saveIdeaDraft(oneLiner) ?? undefined);
  }

  function handleEditInput() {
    analysis.cancel();
    setIdeaStage('input');
  }

  function handleContinue() {
    // 방금 본 결과(브라우저에 저장한 값과 같다)를 먼저 쓴다. 저장에 실패했을 때 남아 있던 이전 결과를 채우지 않기 위해서다.
    const result = ideaResultRef.current ?? loadIdeaAnalysis();
    const start: ProductStart = result
      ? {
          values: toProductPrefill(result, categories ?? []),
          notice: loadedAnalysisNotice(result),
        }
      : {};
    // 결과로 새로 시작하므로 이전에 탭을 떠나며 담아 둔 1차 경로 상품 입력은 버린다.
    discardProductRouteSwitchDraft('idea');
    delete keptProductValuesRef.current.idea;
    // 새 시작이라 이전 1차 경로의 등록 건과 임시 저장 값은 이어 쓰지 않는다(임시 저장 값은 지우지 않고 남긴다).
    delete draftIdsRef.current.idea;
    renewGenerationGroupId('idea');
    setIdeaProductStart(start);
    openProductPage(start);
    setIdeaStage('product');
  }

  /**
   * 최종 미리보기: 처음에는 등록 건을 만들고(entryPath: 1차 결과에서 왔으면 analysis, 바로 만들기면 direct)
   * 이어서 수정본을 저장한다. 등록 건을 만든 뒤 수정본 저장이 실패해도 id는 남겨 다음에는 수정본만 저장한다.
   * 금지어가 있어도 저장은 성공(201)이라 검사 결과를 그대로 돌려준다. 실패는 칸별·화면 수준 오류로 나눠 돌려준다.
   */
  async function handleRequestPreview(draft: ProductDraftInput): Promise<PreviewSaveOutcome> {
    const entryRoute = route;
    try {
      let draftId = draftIdsRef.current[entryRoute];
      if (!draftId) {
        const created = await createProductDraft(entryRoute === 'idea' ? 'analysis' : 'direct');
        draftId = created.id;
        draftIdsRef.current[entryRoute] = draftId;
      }
      const saved = await saveProductRevision(draftId, draft);
      // 새 수정본이 최신이 됐다. 결과를 모르는 채 남은 이전 진열 요청 키로 다시 보내면 처음 요청의 결과가 재생되므로 버린다.
      submitAttempts.reset(draftId);
      return { status: 'saved', productCheck: saved.productCheck };
    } catch (error) {
      const failure = toSaveFailure(error);
      // 서버에 등록 건이 없다고 하면 id를 버려 다음 저장에서 새로 만든다.
      if (failure.isDraftMissing) delete draftIdsRef.current[entryRoute];
      return { status: 'failed', failure };
    }
  }

  /**
   * 확정 및 진열 요청(SCR-020): 저장해 둔 최신 수정본으로 POST …/submit을 보낸다. 접수되면 SCR-021로 간다.
   * 실패는 오류 안내로 나눠 돌려주고(금지어 검사 미통과는 검사 상태로), 화면은 SCR-020에 머문다.
   * Idempotency-Key는 submitAttempts가 정한다: 서버 처리 여부를 모를 때(연결 실패·5xx 등)만 같은 키로 다시 보낸다.
   */
  async function handleSubmit(): Promise<SubmitOutcome> {
    const entryRoute = route;
    const draftId = draftIdsRef.current[entryRoute];
    try {
      // 수정본을 저장해야 SCR-020에 올 수 있으므로 등록 건 id는 있다. 없으면(404 뒤 등) 없는 등록 건과 같게 안내한다.
      if (!draftId) throw new ApiError({ status: 404, code: DRAFT_NOT_FOUND_CODE, message: '' });
      await submitAttempts.submit(draftId);
      return { status: 'submitted' };
    } catch (error) {
      const failure = toSubmitFailure(error);
      // 서버에 등록 건이 없다고 하면 id를 버려 다음 저장에서 새로 만든다.
      if (failure.isDraftMissing) delete draftIdsRef.current[entryRoute];
      return { status: 'failed', failure };
    }
  }

  /** 새 상품 만들기(SCR-021): 진열 요청을 마친 등록 건과 임시 저장은 이어 쓰지 않는다. */
  function handleNewProduct() {
    delete draftIdsRef.current[route];
    clearProductDraft();
    renewGenerationGroupId(route);
  }

  const screen = (page: ReactNode) => (
    <div ref={screenRef} className="contents">
      {page}
    </div>
  );

  if (route === 'idea' && ideaStage === 'input') {
    return screen(
      <IdeaInputPage
        oneLiner={oneLiner}
        onOneLinerChange={setOneLiner}
        onStart={(text) => void handleStart(text)}
        onSaveDraft={handleSaveDraft}
        draftSavedAt={draftSavedAt}
        analysis={toIdeaInputAnalysis(analysis.state)}
        onRouteChange={handleRouteChange}
        onStartDirect={() => handleRouteChange('direct')}
      />,
    );
  }

  if (route === 'idea' && ideaStage === 'result' && ideaResult) {
    return screen(
      <IdeaResultPage
        result={ideaResult}
        onRouteChange={handleRouteChange}
        onEditInput={handleEditInput}
        onContinue={handleContinue}
      />,
    );
  }

  return screen(
    <ProductCreatePage
      key={`${route}-${productEntry}`}
      route={route}
      onRouteChange={handleRouteChange}
      routeNotice={productStart.notice}
      initialValues={productStart.values}
      onValuesChange={(values) => {
        productValuesRef.current = values;
      }}
      categories={categories}
      isCategoryLoading={categoriesQuery.isPending}
      categoryLoadError={categoriesQuery.isError ? toLoadError(categoriesQuery.error) : undefined}
      onRetryCategories={() => void categoriesQuery.refetch()}
      priceReference={priceReference}
      onRetryPriceReference={retryPriceReference}
      onSubCategoryChange={setSubCategoryId}
      onRequestPreview={handleRequestPreview}
      onSubmit={handleSubmit}
      onSaveDraft={(values) =>
        saveProductDraft(values, undefined, undefined, generationGroupIds[route])
      }
      introDraftApi={introDraftApi ?? defaultIntroDraftApi}
      imageGeneration={imageGenerations[route]}
      generationGroupId={generationGroupIds[route]}
      onApplyGeneratedImage={image.applyGenerated}
      onNewProduct={handleNewProduct}
      image={image.state}
      onSelectImage={(file) => void image.select(file)}
      onRemoveImage={image.remove}
      onRetryImageUpload={() => void image.retry()}
    />,
  );
}
