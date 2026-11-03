import { useState } from 'react';
import type { CreateRoute } from './createFlow';
import { IdeaInputPage, type IdeaInputAnalysis } from './IdeaInputPage';
import {
  createMockIdeaAnalysisApi,
  mockAgentStatuses,
  mockRetryKeywordTrend,
} from './ideaAnalysisMocks';
import {
  loadIdeaAnalysis,
  loadIdeaDraft,
  saveIdeaAnalysis,
  saveIdeaDraft,
} from './ideaAnalysisStorage';
import { agentStatusesForError, loadedAnalysisNotice, toProductPrefill } from './ideaAnalysisText';
import type { IdeaAnalysisResult } from './ideaAnalysisTypes';
import { IdeaResultPage } from './IdeaResultPage';
import { toPriceReferenceState } from './priceReferenceText';
import { MOCK_CATEGORIES, MOCK_PRICE_STATS, mockUploadProductImage } from './productCreateMocks';
import type { ProductCreateValues } from './productCreateForm';
import { ProductCreatePage } from './ProductCreatePage';
import type { PriceReferenceState } from './productCreateTypes';
import { type IdeaAnalysisApi, type IdeaAnalysisState, useIdeaAnalysis } from './useIdeaAnalysis';
import { useProductImageUpload } from './useProductImageUpload';

const IDLE: PriceReferenceState = { status: 'idle' };

/** 1차 경로 안의 화면. input = SCR-017, result = SCR-018, product = SCR-019~021. */
type IdeaStage = 'input' | 'result' | 'product';

/** 1차 결과로 채운 SCR-019 시작 값. */
interface ProductPrefill {
  values: Partial<ProductCreateValues>;
  notice: string;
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

export interface ProductCreateContainerProps {
  /** 1차 분석 접수·작업 조회. 기본은 목(ROC-41). ROC-42에서 실제 API로 바꾼다. */
  ideaAnalysisApi?: IdeaAnalysisApi;
}

/**
 * 상품 생성 도우미(/biz/create, SCR-017~021) 화면 연결. API를 부르지 않고 목데이터로 그린다.
 * - 시작 방식: 1차 아이디어 사전 분석(기본, SCR-017 → 018 → 019) / 2차 바로 만들기(SCR-019)
 * - 1차 분석: POST 접수 + GET /api/v1/ai-jobs/{jobId} 2초 조회(ROC-42. ideaAnalysisApi만 바꿈)
 * - 1차 결과: 브라우저(localStorage)에만 두고 SCR-019 분류·키워드 칸에 채운다(ADR-007)
 * - 분류 목록·가격 참고: GET /categories·price-stats(ROC-44), 대표 이미지: POST /product-images(ROC-46)
 */
export function ProductCreateContainer({ ideaAnalysisApi }: ProductCreateContainerProps) {
  const [mockApi] = useState(createMockIdeaAnalysisApi);
  const analysis = useIdeaAnalysis(ideaAnalysisApi ?? mockApi);
  const [route, setRoute] = useState<CreateRoute>('idea');
  const [ideaStage, setIdeaStage] = useState<IdeaStage>('input');
  const [oneLiner, setOneLiner] = useState(() => loadIdeaDraft()?.oneLiner ?? '');
  const [draftSavedAt, setDraftSavedAt] = useState<string>();
  const [ideaResult, setIdeaResult] = useState<IdeaAnalysisResult | null>(null);
  const [retryingKeywords, setRetryingKeywords] = useState<ReadonlySet<string>>(new Set());
  const [prefill, setPrefill] = useState<ProductPrefill | null>(null);
  // SCR-019를 새로 그릴 때마다 늘려 처음 값(initialValues)을 다시 적용한다.
  const [productEntry, setProductEntry] = useState(0);
  const [subCategoryId, setSubCategoryId] = useState<number | null>(null);
  const image = useProductImageUpload(mockUploadProductImage);

  // 고른 소분류에서 계산할 수 있어 상태로 따로 두지 않는다.
  const priceReference =
    subCategoryId === null ? IDLE : toPriceReferenceState(MOCK_PRICE_STATS[subCategoryId]);

  function openProductPage(nextPrefill: ProductPrefill | null) {
    setPrefill(nextPrefill);
    const prefilledSub = nextPrefill?.values.subCategoryId;
    setSubCategoryId(prefilledSub ? Number(prefilledSub) : null);
    image.remove();
    setProductEntry((entry) => entry + 1);
  }

  function handleRouteChange(next: CreateRoute) {
    analysis.cancel();
    setRoute(next);
    if (next === 'idea') {
      setIdeaStage('input');
      return;
    }
    openProductPage(null);
  }

  async function handleStart(text: string) {
    const result = await analysis.start(text);
    if (!result) return;
    // 새 분석이 이전 결과를 덮어쓴다(보관 기간·삭제 시점은 문서에 없음).
    saveIdeaAnalysis(result);
    setIdeaResult(result);
    setIdeaStage('result');
  }

  function handleSaveDraft() {
    setDraftSavedAt(saveIdeaDraft(oneLiner));
  }

  function handleEditInput() {
    analysis.cancel();
    setIdeaStage('input');
  }

  function handleContinue() {
    // SCR-019 입력칸은 브라우저에 둔 1차 결과로 채운다. 저장소를 쓸 수 없으면 지금 화면의 결과를 쓴다.
    const stored = loadIdeaAnalysis() ?? ideaResult;
    openProductPage(
      stored && {
        values: toProductPrefill(stored, MOCK_CATEGORIES.items),
        notice: loadedAnalysisNotice(stored),
      },
    );
    setIdeaStage('product');
  }

  async function handleRetryKeyword(keyword: string) {
    setRetryingKeywords((previous) => new Set(previous).add(keyword));
    try {
      const trend = await mockRetryKeywordTrend(keyword);
      setIdeaResult((previous) => {
        if (!previous) return previous;
        const next = {
          ...previous,
          trends: previous.trends.map((item) => (item.keyword === keyword ? trend : item)),
        };
        saveIdeaAnalysis(next);
        return next;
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

  if (route === 'idea' && ideaStage === 'input') {
    return (
      <IdeaInputPage
        oneLiner={oneLiner}
        onOneLinerChange={setOneLiner}
        onStart={(text) => void handleStart(text)}
        onSaveDraft={handleSaveDraft}
        draftSavedAt={draftSavedAt}
        analysis={toIdeaInputAnalysis(analysis.state)}
        onRouteChange={handleRouteChange}
        onStartDirect={() => handleRouteChange('direct')}
      />
    );
  }

  if (route === 'idea' && ideaStage === 'result' && ideaResult) {
    return (
      <IdeaResultPage
        result={ideaResult}
        onRouteChange={handleRouteChange}
        onEditInput={handleEditInput}
        onContinue={handleContinue}
        onRetryKeyword={(keyword) => void handleRetryKeyword(keyword)}
        retryingKeywords={retryingKeywords}
      />
    );
  }

  return (
    <ProductCreatePage
      key={`${route}-${productEntry}`}
      route={route}
      onRouteChange={handleRouteChange}
      routeNotice={route === 'idea' ? prefill?.notice : undefined}
      initialValues={route === 'idea' ? prefill?.values : undefined}
      categories={MOCK_CATEGORIES.items}
      priceReference={priceReference}
      onSubCategoryChange={setSubCategoryId}
      image={image.state}
      onSelectImage={(file) => void image.select(file)}
      onRemoveImage={image.remove}
      onRetryImageUpload={() => void image.retry()}
    />
  );
}
