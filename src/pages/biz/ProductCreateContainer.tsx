import { useQuery, type UseQueryResult } from '@tanstack/react-query';
import { type ReactNode, useEffect, useRef, useState } from 'react';
import { ApiError } from '../../api/apiError';
import {
  CATEGORIES_QUERY_KEY,
  CATEGORIES_STALE_TIME_MS,
  categoryPriceStatsQueryKey,
  getCategories,
  getCategoryPriceStats,
} from '../../api/categories';
import { createProductDraft, saveProductRevision } from '../../api/productDrafts';
import { createSubmitAttempts } from '../../api/productSubmitAttempts';
import { uploadProductImage } from '../../api/productImages';
import { toLoadError } from '../../components/shop/loadError';
import type { CreateRoute } from './createFlow';
import { IdeaInputPage, type IdeaInputAnalysis } from './IdeaInputPage';
import {
  createMockIdeaAnalysisApi,
  mockAgentStatuses,
  mockRetryKeywordTrend,
} from './ideaAnalysisMocks';
import {
  discardProductRouteSwitchDraft,
  loadIdeaAnalysis,
  loadInitialOneLiner,
  saveIdeaAnalysis,
  saveIdeaDraft,
  saveRouteSwitchDraft,
  takeProductRouteSwitchDraft,
} from './ideaAnalysisStorage';
import {
  agentStatusesForError,
  loadedAnalysisNotice,
  productDraftRestoredText,
  toProductPrefill,
} from './ideaAnalysisText';
import type { IdeaAnalysisResult } from './ideaAnalysisTypes';
import { IdeaResultPage } from './IdeaResultPage';
import { toPriceReferenceErrorState, toPriceReferenceState } from './priceReferenceText';
import { EMPTY_PRODUCT_CREATE_VALUES, type ProductCreateValues } from './productCreateForm';
import {
  type PreviewSaveOutcome,
  ProductCreatePage,
  type SubmitOutcome,
} from './ProductCreatePage';
import type {
  PriceReferenceState,
  PriceStatsResponse,
  ProductDraftInput,
} from './productCreateTypes';
import { DRAFT_NOT_FOUND_CODE, toSaveFailure } from './productDraftErrors';
import { clearProductDraft, loadProductDraft, saveProductDraft } from './productDraftStorage';
import { toSubmitFailure } from './productSubmitErrors';
import { type IdeaAnalysisApi, type IdeaAnalysisState, useIdeaAnalysis } from './useIdeaAnalysis';
import { useProductImageUpload } from './useProductImageUpload';

const IDLE: PriceReferenceState = { status: 'idle' };
const LOADING: PriceReferenceState = { status: 'loading' };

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
        agents: mockAgentStatuses(state.runningPollCount),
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

/** 가격 참고 조회 상태를 화면 상태로 바꾼다. 소분류를 고르기 전이면 idle이다. */
function toPriceReferenceOf(
  subCategoryId: number | null,
  query: UseQueryResult<PriceStatsResponse>,
): PriceReferenceState {
  if (subCategoryId === null) return IDLE;
  if (query.isError) return toPriceReferenceErrorState(query.error);
  if (query.isPending) return LOADING;
  return toPriceReferenceState(query.data);
}

export interface ProductCreateContainerProps {
  /** 1차 분석 접수·작업 조회. 기본은 목(ROC-41). ROC-42에서 실제 API로 바꾼다. */
  ideaAnalysisApi?: IdeaAnalysisApi;
}

/**
 * 상품 생성 도우미(/biz/create, SCR-017~021) 화면 연결. 1차 분석은 아직 목(ROC-42), 상품 작성(SCR-019)은 실제 API(ROC-44)다.
 * - 시작 방식: 1차 아이디어 사전 분석(기본, SCR-017 → 018 → 019) / 2차 바로 만들기(SCR-019)
 * - 1차 분석: POST 접수 + GET /api/v1/ai-jobs/{jobId} 2초 조회(ROC-42. ideaAnalysisApi만 바꿈)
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
export function ProductCreateContainer({ ideaAnalysisApi }: ProductCreateContainerProps) {
  const [mockApi] = useState(createMockIdeaAnalysisApi);
  const analysis = useIdeaAnalysis(ideaAnalysisApi ?? mockApi);
  const [route, setRoute] = useState<CreateRoute>('idea');
  const [ideaStage, setIdeaStage] = useState<IdeaStage>('input');
  const [oneLiner, setOneLiner] = useState(() => loadInitialOneLiner());
  const [draftSavedAt, setDraftSavedAt] = useState<string>();
  const [ideaResult, setIdeaResult] = useState<IdeaAnalysisResult | null>(null);
  const [retryingKeywords, setRetryingKeywords] = useState<ReadonlySet<string>>(new Set());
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
  // 지금 결과와 결과 번호. 키워드 재조회처럼 기다린 뒤 이어서 고칠 때 최신 결과를 읽는다(이벤트 처리에서만 읽고 쓴다).
  const ideaResultRef = useRef<IdeaAnalysisResult | null>(null);
  const ideaResultVersionRef = useRef(0);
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

  // 고른 소분류의 가격 참고. 고른 소분류에서 계산할 수 있어 상태로 따로 두지 않는다.
  const priceStatsQuery = useQuery({
    queryKey: categoryPriceStatsQueryKey(subCategoryId ?? 0),
    queryFn: () => getCategoryPriceStats(subCategoryId as number),
    enabled: subCategoryId !== null,
  });
  const priceReference = toPriceReferenceOf(subCategoryId, priceStatsQuery);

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

  /** 화면의 결과를 바꾸고 브라우저에도 저장한다. 저장에 실패해도 화면은 이 값을 쓴다. */
  function updateIdeaResult(next: IdeaAnalysisResult) {
    ideaResultRef.current = next;
    setIdeaResult(next);
    // 새 분석이 이전 결과를 덮어쓴다. 로그아웃하면 지운다(clearIdeaAnalysisStorage).
    saveIdeaAnalysis(next);
  }

  async function handleStart(text: string) {
    const result = await analysis.start(text);
    if (!result) return;
    ideaResultVersionRef.current += 1;
    updateIdeaResult(result);
    setIdeaStage('result');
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
  }

  async function handleRetryKeyword(keyword: string) {
    const version = ideaResultVersionRef.current;
    setRetryingKeywords((previous) => new Set(previous).add(keyword));
    try {
      const trend = await mockRetryKeywordTrend(keyword);
      const current = ideaResultRef.current;
      // 기다리는 사이 새로 분석했으면 이전 결과의 키워드라 반영하지 않는다.
      if (!current || version !== ideaResultVersionRef.current) return;
      updateIdeaResult({
        ...current,
        trends: current.trends.map((item) => (item.keyword === keyword ? trend : item)),
      });
    } catch (error) {
      // 다시 조회도 실패하면 조회 실패 상태를 그대로 둔다(수치를 만들지 않음).
      console.warn(`[idea-analysis] '${keyword}' 키워드를 다시 조회하지 못했습니다.`, error);
    } finally {
      setRetryingKeywords((previous) => {
        const next = new Set(previous);
        next.delete(keyword);
        return next;
      });
    }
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
        onRetryKeyword={(keyword) => void handleRetryKeyword(keyword)}
        retryingKeywords={retryingKeywords}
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
      onRetryPriceReference={() => void priceStatsQuery.refetch()}
      onSubCategoryChange={setSubCategoryId}
      onRequestPreview={handleRequestPreview}
      onSubmit={handleSubmit}
      onSaveDraft={(values) => saveProductDraft(values)}
      onNewProduct={handleNewProduct}
      image={image.state}
      onSelectImage={(file) => void image.select(file)}
      onRemoveImage={image.remove}
      onRetryImageUpload={() => void image.retry()}
    />,
  );
}
