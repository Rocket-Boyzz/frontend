import { describeFeature, loadFeature } from '@amiceli/vitest-cucumber';
import { QueryClientProvider } from '@tanstack/react-query';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { type ReactElement, useState } from 'react';
import { MemoryRouter } from 'react-router';
import { expect, type Mock, type MockInstance, vi } from 'vitest';
import { CATEGORIES_QUERY_KEY } from '../api/categories';
import { MOCK_IDEA_ANALYSIS_RESULT } from '../pages/biz/ideaAnalysisMocks';
import type {
  ElementTrendCard,
  IdeaAnalysisJob,
  IdeaAnalysisResult,
  TrendShare,
} from '../pages/biz/ideaAnalysisTypes';
import { IdeaInputPage } from '../pages/biz/IdeaInputPage';
import { IdeaResultPage } from '../pages/biz/IdeaResultPage';
import { MOCK_CATEGORIES } from '../pages/biz/productCreateMocks';
import {
  EMPTY_PRODUCT_CREATE_VALUES,
  type ProductCreateValues,
} from '../pages/biz/productCreateForm';
import type { ProductImageState } from '../pages/biz/productCreateTypes';
import { ProductCreateContainer } from '../pages/biz/ProductCreateContainer';
import { ProductCreatePage } from '../pages/biz/ProductCreatePage';
import { type ImageGenerationApi, useImageGeneration } from '../pages/biz/useImageGeneration';
import { useProductImageUpload } from '../pages/biz/useProductImageUpload';
import type { IdeaAnalysisApi } from '../pages/biz/useIdeaAnalysis';
import { errorBody, mockApi } from '../test/mockApi';
import { renderInRouter } from '../test/renderInRouter';
import { createTestQueryClient } from '../test/renderWithRoute';
import { shortenPollInterval } from '../test/shortenPollInterval';

const feature = await loadFeature('./ai-register.feature');

const NAVER_SECTION = '네이버 쇼핑인사이트 조회 결과';
/** 네이버 쇼핑인사이트 조회 결과 영역의 안내(IdeaNaverSection DESCRIPTION)에서 판매량·구매자 비율이 아니라고 밝히는 부분. */
const NOT_SALES_NOTICE = '실제 클릭 수·구매자 비율·판매량이 아니며';

/** `.feature`의 소개 칸 상태 → 칸에 들어 있는 값 */
const ONE_LINER_STATES: Record<string, string> = { '빈 칸': '', 공백뿐: '   ' };

/** 시나리오가 따옴표째 넘기는 값("트러플")에서 따옴표를 벗긴다. */
function unquote(value: string): string {
  return value.replace(/^"|"$/g, '');
}

/** 1차 분석 결과에서 그 요소 카드를 바꾼다(요소 카드만. 이 상품과 함께 카드는 그대로 둔다). */
function updateElementCard(
  result: IdeaAnalysisResult,
  keyword: string,
  update: (card: ElementTrendCard) => ElementTrendCard,
): IdeaAnalysisResult {
  if (!result.trend) throw new Error('목에 trend가 없습니다.');
  return {
    ...result,
    trend: {
      ...result.trend,
      cards: result.trend.cards.map((card) =>
        card.groupScope === 'elements' && card.term === keyword ? update(card) : card,
      ),
    },
  };
}

/** 1차 분석 결과에서 그 요소 카드의 한 주 지수를 비운다(값이 없는 주는 null이다). */
function withEmptyWeek(
  result: IdeaAnalysisResult,
  keyword: string,
  week: string,
): IdeaAnalysisResult {
  return updateElementCard(result, keyword, (card) => ({
    ...card,
    weekly: card.weekly.map((point) => (point.period === week ? { ...point, ratio: null } : point)),
  }));
}

/**
 * 값이 없거나 조회에 실패한 요소 카드. 서버처럼 수치(facts)는 null이고 문장은 고정 문장이다.
 * 조회에 실패하면 주별 값 자체가 없고, 값이 없으면 주는 있되 값이 모두 null이다.
 */
function withCardStatus(
  result: IdeaAnalysisResult,
  keyword: string,
  status: 'failed' | 'no_data',
): IdeaAnalysisResult {
  return updateElementCard(result, keyword, (card) => ({
    ...card,
    status,
    facts: null,
    weekly: status === 'failed' ? [] : card.weekly.map((point) => ({ ...point, ratio: null })),
    trend:
      status === 'failed'
        ? '트렌드 조회 불가: 다시 시도해 주세요.'
        : '조회 기간에 클릭 값이 없습니다.',
  }));
}

/** 요소 카드의 성별·연령 비중을 바꾼다. */
function withShares(
  result: IdeaAnalysisResult,
  keyword: string,
  shares: { genderShare?: TrendShare; ageShare?: TrendShare },
): IdeaAnalysisResult {
  return updateElementCard(result, keyword, (card) => {
    if (!card.facts) throw new Error(`값이 있는 카드가 아닙니다: ${keyword}`);
    return { ...card, facts: { ...card.facts, ...shares } };
  });
}

/** 목 결과의 요소(트러플·짜장·상품 낱말) 이름을 시나리오의 키워드로 바꾼다. 첫째·둘째는 같고 상품 낱말만 이름이 다르다. */
function withElementTerms(
  result: IdeaAnalysisResult,
  terms: readonly string[],
): IdeaAnalysisResult {
  const renamed = new Map(result.elements.map((element, index) => [element.term, terms[index]]));
  const rename = (term: string) => renamed.get(term) ?? term;
  if (!result.trend) throw new Error('목에 trend가 없습니다.');
  return {
    ...result,
    elements: result.elements.map((element) => ({ ...element, term: rename(element.term) })),
    keywords: result.keywords.map(rename),
    trend: {
      ...result.trend,
      cards: result.trend.cards.map((card) =>
        card.groupScope === 'elements'
          ? { ...card, term: rename(card.term), queriedTerm: rename(card.queriedTerm) }
          : card,
      ),
    },
  };
}

/** 키워드가 이 이름들뿐인 결과. 키워드는 요소(카드) 이름과 같은 값이다. */
function withOnlyKeywords(result: IdeaAnalysisResult, keywords: readonly string[]) {
  if (!result.trend) throw new Error('목에 trend가 없습니다.');
  const isKept = (term: string) => keywords.includes(term);
  return {
    ...result,
    keywords: [...keywords],
    elements: result.elements.filter((element) => isKept(element.term)),
    trend: {
      ...result.trend,
      cards: result.trend.cards.filter(
        (card) => card.groupScope === 'elements' && isKept(card.term),
      ),
    },
  };
}

/** "10대 5%, 20대 15%, …, 60대 이상 10%" → { '10대': 5, … } */
function parseShares(text: string): TrendShare {
  return Object.fromEntries(
    text.split(', ').map((entry) => {
      const match = /^(.+) (\d+)%$/.exec(entry);
      if (!match) throw new Error(`비중을 읽을 수 없습니다: ${entry}`);
      return [match[1], Number(match[2])];
    }),
  );
}

/** 한 줄 소개 입력 화면. 입력값은 화면이 아니라 부모가 들고 있어 시나리오처럼 칸을 채울 수 있다. */
function ControlledInputPage({
  initialOneLiner,
  onStart,
}: {
  initialOneLiner: string;
  onStart: (oneLiner: string) => void;
}) {
  const [oneLiner, setOneLiner] = useState(initialOneLiner);
  return (
    <IdeaInputPage
      analysis={{ status: 'idle' }}
      oneLiner={oneLiner}
      onOneLinerChange={setOneLiner}
      onStart={onStart}
      onSaveDraft={vi.fn()}
    />
  );
}

/** 한 줄 소개를 그대로 결과에 싣는 1차 분석 API(받은 소개가 결과 제목이 되는지 보려고 요청을 따라간다). */
function echoingAnalysisApi(): IdeaAnalysisApi {
  let submitted = '';
  return {
    submit: async (oneLiner) => {
      submitted = oneLiner;
      return {
        jobId: 'job-1',
        type: 'idea_analysis',
        status: 'CREATED',
        statusUrl: '/api/v1/ai-jobs/job-1',
      };
    },
    getJob: async (): Promise<IdeaAnalysisJob> => ({
      jobId: 'job-1',
      type: 'idea_analysis',
      status: 'COMPLETED',
      result: { ...MOCK_IDEA_ANALYSIS_RESULT, oneLiner: submitted },
    }),
  };
}

function renderCreateFlow(ui: ReactElement) {
  const queryClient = createTestQueryClient();
  queryClient.setQueryData(CATEGORIES_QUERY_KEY, MOCK_CATEGORIES);
  return render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter>{ui}</MemoryRouter>
    </QueryClientProvider>,
  );
}

/** 상품 페이지 작성 화면에 채워 둔 입력(대표 이미지 생성에 필요한 상품명·소분류·핵심 특징이 모두 있다). */
const FILLED_PRODUCT_VALUES: ProductCreateValues = {
  ...EMPTY_PRODUCT_CREATE_VALUES,
  name: '버터풍미 오징어채',
  midCategoryId: '10',
  subCategoryId: '101',
  price: '4,900',
  keywords: '오징어채, 버터',
  unitLabel: '200g · 1개',
  totalAmount: '200',
  keyFeatures: '버터 풍미 / 부드러운 식감',
};

const RESULT_CARD_NAME = 'AI가 만든 대표 이미지';
const UPLOADED_URL = 'https://images.example/product-images/I1.jpg';
const GENERATED_URL = 'https://images.example/product-images/N1.webp';

/** `.feature`의 "대표 이미지가 <…>" → 화면에 들어 있는 대표 이미지 */
const IMAGE_STATES: Record<string, ProductImageState> = {
  없다: { status: 'empty' },
  '기업이 올린 사진이다': {
    status: 'uploaded',
    selected: { name: 'I1.jpg', byteSize: 2048 },
    image: {
      id: 'I1',
      imageType: 'upload',
      mimeType: 'image/jpeg',
      byteSize: 2048,
      url: UPLOADED_URL,
      createdAt: '2026-11-12T00:00:00Z',
    },
  },
  '생성 이미지이다': {
    status: 'uploaded',
    selected: { name: 'AI로 만든 대표 이미지', byteSize: 0, isGenerated: true },
    image: { id: 'N0', imageType: 'generated', mimeType: 'image/webp', url: GENERATED_URL },
  },
};

interface GenerationHarness {
  api: { submit: Mock<ImageGenerationApi['submit']>; getJob: ImageGenerationApi['getJob'] };
  /** 접수한 작업을 끝낸다(작업 조회가 완료 응답을 돌려준다). */
  finish: () => void;
}

/** 접수는 바로 되고, 작업 조회는 finish를 부를 때까지 진행 중이다. 끝나면 N1 이미지를 돌려준다. */
function createGenerationHarness(remainingRetries: number): GenerationHarness {
  let isFinished = false;
  const submit = vi.fn<ImageGenerationApi['submit']>().mockResolvedValue({
    jobId: 'job-img-1',
    type: 'image_draft',
    status: 'CREATED',
    statusUrl: '/api/v1/ai-jobs/job-img-1',
    attemptNo: 3 - remainingRetries,
    remainingRetries,
  });
  const getJob: ImageGenerationApi['getJob'] = async () =>
    isFinished
      ? {
          jobId: 'job-img-1',
          type: 'image_draft',
          status: 'COMPLETED',
          result: {
            image: { id: 'N1', url: GENERATED_URL, mimeType: 'image/webp' },
            attemptNo: 3 - remainingRetries,
            remainingRetries,
          },
        }
      : { jobId: 'job-img-1', type: 'image_draft', status: 'RUNNING' };
  return {
    api: { submit, getJob },
    finish: () => {
      isFinished = true;
    },
  };
}

/** 상품 페이지 작성 화면과 대표 이미지 상태를 함께 둔다(적용하면 미리보기에 반영된다). */
function ProductPageHarness({
  values,
  initialImage,
  imageGenerationApi,
}: {
  values: ProductCreateValues;
  initialImage?: ProductImageState;
  imageGenerationApi: ImageGenerationApi;
}) {
  const image = useProductImageUpload(vi.fn(), initialImage);
  const imageGeneration = useImageGeneration(imageGenerationApi);
  return (
    <ProductCreatePage
      categories={MOCK_CATEGORIES.items}
      priceReference={{ status: 'idle' }}
      initialValues={values}
      image={image.state}
      onRemoveImage={image.remove}
      imageGeneration={imageGeneration}
      generationGroupId={GENERATION_GROUP_ID}
      onApplyGeneratedImage={image.applyGenerated}
    />
  );
}

const GENERATION_GROUP_ID = '3f2b6c1e-0000-4000-8000-000000000001';

describeFeature(feature, ({ AfterEachScenario, Scenario, ScenarioOutline }) => {
  let generation: GenerationHarness | undefined;
  let result: IdeaAnalysisResult = MOCK_IDEA_ANALYSIS_RESULT;
  let keyword = '';
  let ageShareInput: TrendShare = {};
  let onStart = vi.fn();
  let server: ReturnType<typeof mockApi> | undefined;
  let timerSpy: MockInstance<typeof setTimeout> | undefined;
  let scrollSpy: MockInstance<typeof window.scrollTo> | undefined;

  AfterEachScenario(() => {
    cleanup();
    result = MOCK_IDEA_ANALYSIS_RESULT;
    keyword = '';
    ageShareInput = {};
    onStart = vi.fn();
    server?.restore();
    server = undefined;
    timerSpy?.mockRestore();
    timerSpy = undefined;
    scrollSpy?.mockRestore();
    scrollSpy = undefined;
    // 1차 분석 결과·입력은 브라우저(localStorage)에만 둔다. 시나리오가 끝나면 비운다.
    window.localStorage.clear();
    generation = undefined;
  });

  function openResultScreen() {
    renderInRouter(<IdeaResultPage result={result} onEditInput={vi.fn()} onContinue={vi.fn()} />);
  }

  function cardOf(name: string) {
    const section = screen.getByRole('region', { name: NAVER_SECTION });
    return within(section).getByRole('region', { name: unquote(name) });
  }

  /** 결과에 그 이름의 요소 카드가 있는지 확인하고 이후 확인할 키워드로 기억한다. */
  function expectCardInResult(_: unknown, name: string) {
    const card = MOCK_IDEA_ANALYSIS_RESULT.trend?.cards.find((item) => item.term === unquote(name));
    expect(card).toBeDefined();
    keyword = unquote(name);
  }

  /** 클릭 지수가 판매량·구매자 비율이 아니라는 안내(조회 결과 영역의 설명) */
  function expectNotSalesNotice() {
    expect(screen.getByRole('region', { name: NAVER_SECTION })).toHaveTextContent(NOT_SALES_NOTICE);
  }

  /** 상품 등록 도우미를 열어 한 줄 소개로 1차 분석을 끝내고 결과 화면까지 간다. */
  async function analyzeOneLiner(oneLiner: string) {
    // jsdom은 scrollTo를 구현하지 않는다. 화면이 바뀔 때 맨 위로 올리는 호출만 막는다.
    scrollSpy = vi.spyOn(window, 'scrollTo').mockImplementation(() => {});
    timerSpy = shortenPollInterval();
    server = mockApi((call) => {
      if (call.method === 'GET' && call.url === '/categories') {
        return { status: 200, data: MOCK_CATEGORIES };
      }
      return { status: 404, data: errorBody('NOT_FOUND', '없는 요청이에요.') };
    });
    renderCreateFlow(<ProductCreateContainer ideaAnalysisApi={echoingAnalysisApi()} />);
    fireEvent.change(screen.getByLabelText(/상품 한 줄 소개/), { target: { value: oneLiner } });
    fireEvent.click(screen.getByRole('button', { name: '1차 분석 시작' }));
    await screen.findByRole('heading', { level: 2, name: oneLiner });
  }

  Scenario(
    '트렌드 카드에 키워드·조회 기간·출처·주별 추이가 보인다',
    ({ Given, When, Then, And }) => {
      Given('1차 분석 결과에 {string} 트렌드 카드가 있고', expectCardInResult);

      When('기업이 1차 분석 결과 화면을 보면', () => {
        openResultScreen();
      });

      Then('{string} 카드에 키워드·조회 기간·출처가 보인다', (_, name: string) => {
        const card = cardOf(name);
        // 키워드: 카드 제목, 조회 기간: 주별 그래프 양 끝 주(기간의 처음·마지막 주)
        expect(within(card).getByRole('heading', { name: unquote(name) })).toBeVisible();
        expect(card).toHaveTextContent('09/07 주');
        expect(card).toHaveTextContent('10/26 주');
        // 출처: 카드가 속한 조회 결과 영역의 제목이 네이버 쇼핑인사이트다
        expect(screen.getByRole('region', { name: NAVER_SECTION })).toContainElement(card);
      });

      And('{string} 카드에 주별 추이 그래프가 보인다', (_, name: string) => {
        const card = cardOf(name);
        expect(within(card).getByText('주별 클릭 지수 · 값 있는 주 8/8')).toBeVisible();
        expect(within(card).getAllByText(/^\d\d\/\d\d 주 \d/)).toHaveLength(8);
      });
    },
  );

  Scenario('값이 없는 주는 주별 추이 그래프에서 0으로 그리지 않는다', ({ Given, When, Then }) => {
    Given('{string} 트렌드 카드의 {any} 지수가 비어 있고', (_, name: string, week: string) => {
      keyword = unquote(name);
      result = withEmptyWeek(MOCK_IDEA_ANALYSIS_RESULT, keyword, week);
    });

    When('기업이 1차 분석 결과 화면을 보면', () => {
      openResultScreen();
    });

    Then('주별 추이 그래프에서 {any}은 0으로 그려지지 않는다', (_, week: string) => {
      const card = cardOf(keyword);
      // 날짜 2026-09-21 → 그래프 주 이름 "09/21 주"
      const weekName = `${week.slice(5).replace('-', '/')} 주`;
      // 비운 주는 "값 없음"으로 읽히고 지수 0으로 읽히는 주는 없다.
      expect(within(card).getByText(`${weekName} 값 없음`)).toBeInTheDocument();
      expect(within(card).queryByText(`${weekName} 0`)).not.toBeInTheDocument();
      // 점은 값이 읽히는 주에만 찍힌다(비운 주에는 점이 없다).
      const weeks = within(card).getAllByText(/^\d\d\/\d\d 주 /);
      const valuedWeeks = within(card).getAllByText(/^\d\d\/\d\d 주 \d/);
      expect(valuedWeeks).toHaveLength(weeks.length - 1);
      expect(card.querySelectorAll('[data-sparkline-dot]')).toHaveLength(valuedWeeks.length);
    });
  });

  ScenarioOutline(
    '한 줄 소개 칸이 비어 있으면 분석을 시작하지 않고 입력 안내를 보인다',
    ({ Given, When, Then, And }, variables) => {
      Given('기업이 한 줄 소개 입력 화면에서 한 줄 소개 칸을 <소개 상태>로 두었고', () => {
        renderInRouter(
          <ControlledInputPage
            initialOneLiner={ONE_LINER_STATES[variables['소개 상태']]}
            onStart={onStart}
          />,
        );
      });

      When('기업이 1차 분석 시작을 누르면', () => {
        fireEvent.click(screen.getByRole('button', { name: '1차 분석 시작' }));
      });

      Then('한 줄 소개 칸에 {string} 안내가 보이고', (_, message: string) => {
        expect(screen.getByLabelText(/상품 한 줄 소개/)).toHaveAccessibleDescription(
          expect.stringContaining(message),
        );
      });

      And('1차 분석은 시작되지 않는다', () => {
        expect(onStart).not.toHaveBeenCalled();
      });
    },
  );

  Scenario('한 줄 소개 입력 화면에는 원가·가격·용량 입력 칸이 없다', ({ When, Then, And }) => {
    When('기업이 한 줄 소개 입력 화면을 열면', () => {
      renderInRouter(<ControlledInputPage initialOneLiner="" onStart={onStart} />);
    });

    Then('상품 한 줄 소개 칸이 보이고', () => {
      expect(screen.getByLabelText(/상품 한 줄 소개/)).toBeVisible();
    });

    And('{any} 입력 칸은 보이지 않는다', (_, names: string) => {
      const form = within(screen.getByRole('form', { name: '아이디어 입력' }));
      // 입력 칸은 한 줄 소개 하나뿐이고, 원가·가격·용량 이름의 칸은 없다.
      expect(form.getAllByRole('textbox')).toHaveLength(1);
      for (const name of names.split('·')) {
        expect(form.queryByLabelText(name, { exact: false })).not.toBeInTheDocument();
      }
    });
  });

  Scenario(
    '1차 분석 결과 화면에 분석에 쓴 키워드가 카드 이름으로 보인다',
    ({ Given, When, Then }) => {
      Given(
        '1차 분석 결과의 키워드가 {string}·{string}이고',
        (_, first: string, second: string) => {
          result = withOnlyKeywords(MOCK_IDEA_ANALYSIS_RESULT, [unquote(first), unquote(second)]);
        },
      );

      When('기업이 1차 분석 결과 화면을 보면', () => {
        openResultScreen();
      });

      Then('{string} 카드와 {string} 카드가 보인다', (_, first: string, second: string) => {
        expect(cardOf(first)).toBeVisible();
        expect(cardOf(second)).toBeVisible();
      });
    },
  );

  Scenario(
    '1차 분석 결과 화면은 외부 관심도임을 밝히고 판매량·구매자 비율이 아니라고 안내한다',
    ({ Given, When, Then, And }) => {
      Given('1차 분석 결과에 {string} 트렌드 카드가 있고', expectCardInResult);

      When('기업이 1차 분석 결과 화면을 보면', () => {
        openResultScreen();
      });

      Then('결과가 외부 관심도라는 표시가 보이고', () => {
        expect(screen.getByText('1차 분석 결과 · 외부 관심도')).toBeVisible();
      });

      And('클릭 지수가 실제 판매량·구매자 비율이 아니라는 안내가 보인다', () => {
        expectNotSalesNotice();
      });
    },
  );

  ScenarioOutline(
    '값이 없거나 조회에 실패한 카드에는 수치 없이 안내만 보인다',
    ({ Given, When, Then, And }, variables) => {
      Given('{string} 트렌드 카드의 상태가 <상태>이고', (_, name: string) => {
        keyword = unquote(name);
        result = withCardStatus(
          MOCK_IDEA_ANALYSIS_RESULT,
          keyword,
          variables['상태'] as 'failed' | 'no_data',
        );
      });

      When('기업이 1차 분석 결과 화면을 보면', () => {
        openResultScreen();
      });

      Then('{string} 카드에 "<안내>"가 보이고', (_, name: string) => {
        expect(within(cardOf(name)).getByText(variables['안내'])).toBeVisible();
      });

      And('{string} 카드에 클릭 지수 수치는 보이지 않는다', (_, name: string) => {
        const card = cardOf(name);
        // 평균·4주 비교·월 검색 수 칸과 주별 그래프, 성별·연령 비중이 없고 숫자 자체가 하나도 없다.
        for (const label of ['기간 평균 지수', '월 검색 수', '주별 클릭 지수']) {
          expect(card).not.toHaveTextContent(label);
        }
        expect(card).not.toHaveTextContent(/\d/);
      });
    },
  );

  Scenario(
    '1차 분석 결과 화면에 요소별 결과가 따로 보이고 합친 점수는 보이지 않는다',
    ({ Given, When, Then, And }) => {
      Given(
        '1차 분석 결과에 {string}·{string}·{string} 트렌드 카드가 있고',
        (_, first: string, second: string, third: string) => {
          // 목은 상품 낱말 요소를 소분류 이름(봉지라면)으로 두어, 시나리오의 이름(라면)으로 맞춘다.
          result = withElementTerms(MOCK_IDEA_ANALYSIS_RESULT, [
            unquote(first),
            unquote(second),
            unquote(third),
          ]);
        },
      );

      When('기업이 1차 분석 결과 화면을 보면', () => {
        openResultScreen();
      });

      Then(
        '{string}·{string}·{string}의 지표가 따로 보이고',
        (_, first: string, second: string, third: string) => {
          const table = within(screen.getByRole('region', { name: '요소별 지표' }));
          const rows = [first, second, third].map((name) =>
            table.getByRole('listitem', { name: unquote(name) }),
          );
          // 요소마다 자기 지표 줄이 있고, 각 줄은 자기 이름만 가진다.
          expect(new Set(rows).size).toBe(3);
          for (const row of rows) expect(row).toHaveTextContent(/\d/);
        },
      );

      And('요소를 합친 수요 점수는 보이지 않는다', () => {
        for (const label of ['수요 점수', '종합 점수', '구매력']) {
          expect(screen.queryByText(label, { exact: false })).not.toBeInTheDocument();
        }
      });
    },
  );

  Scenario(
    '트렌드 카드에 성별 클릭 비중이 보이고 구매자 비율이 아니라는 안내가 보인다',
    ({ Given, When, Then, And }) => {
      Given(
        '{string} 트렌드 카드의 성별 클릭 비중이 여 {int}%, 남 {int}%이고',
        (_, name: string, female: number, male: number) => {
          keyword = unquote(name);
          result = withShares(MOCK_IDEA_ANALYSIS_RESULT, keyword, {
            genderShare: { 여: female, 남: male },
          });
        },
      );

      When('기업이 1차 분석 결과 화면을 보면', () => {
        openResultScreen();
      });

      Then(
        '{string} 카드에 성별 클릭 비중 여 {int}%·남 {int}%가 보이고',
        (_, name: string, female: number, male: number) => {
          const card = within(cardOf(name));
          expect(card.getByRole('heading', { name: '성별 클릭 비중' })).toBeVisible();
          expect(card.getByText(`여 ${female}%`)).toBeVisible();
          expect(card.getByText(`남 ${male}%`)).toBeVisible();
        },
      );

      And('클릭 지수가 실제 판매량·구매자 비율이 아니라는 안내가 보인다', () => {
        expectNotSalesNotice();
      });
    },
  );

  Scenario(
    '트렌드 카드에 연령별 클릭 비중이 보이고 구매자 비율이 아니라는 안내가 보인다',
    ({ Given, When, Then, And }) => {
      Given(
        '{string} 트렌드 카드의 연령별 클릭 비중이 {any}이고',
        (_, name: string, shares: string) => {
          keyword = unquote(name);
          ageShareInput = parseShares(shares);
          result = withShares(MOCK_IDEA_ANALYSIS_RESULT, keyword, { ageShare: ageShareInput });
        },
      );

      When('기업이 1차 분석 결과 화면을 보면', () => {
        openResultScreen();
      });

      Then(
        // 괄호가 든 문장이라 구간 범위 "(10대~60+)"는 매개변수로 받는다.
        '{string} 카드에 연령 6구간{any}의 클릭 비중이 막대와 숫자로 보이고',
        (_, name: string, range: string) => {
          const card = within(cardOf(name));
          expect(card.getByRole('heading', { name: '연령별 클릭 비중' })).toBeVisible();
          // 구간 이름은 마지막 구간만 "60+"로 줄여 쓴다. 숫자는 비중(%)이고 막대는 구간마다 하나씩 있다.
          const expected = Object.entries(ageShareInput).map(
            ([label, value]) => `${label === '60대 이상' ? '60+' : label} ${value}`,
          );
          expect(expected).toHaveLength(6);
          expect(range).toBe(`(${expected[0].split(' ')[0]}~${expected[5].split(' ')[0]})`);
          const bars = expected.map((label) => card.getByRole('listitem', { name: label }));
          for (const bar of bars) {
            expect(bar.querySelector('[style*="height"]')).not.toBeNull();
          }
        },
      );

      And('클릭 지수가 실제 판매량·구매자 비율이 아니라는 안내가 보인다', () => {
        expectNotSalesNotice();
      });
    },
  );

  Scenario('한 줄 소개를 고쳐 다시 분석하면 고친 소개의 결과가 보인다', ({ Given, When, Then }) => {
    Given(
      '한 줄 소개 {string}의 1차 분석 결과를 본 뒤 한 줄 소개를 {string}으로 고쳤고',
      async (_, before: string, after: string) => {
        await analyzeOneLiner(before);
        fireEvent.click(screen.getByRole('button', { name: '입력 수정' }));
        fireEvent.change(screen.getByLabelText(/상품 한 줄 소개/), { target: { value: after } });
      },
    );

    When('기업이 1차 분석 시작을 누르면', () => {
      fireEvent.click(screen.getByRole('button', { name: '1차 분석 시작' }));
    });

    Then('분석이 끝나면 결과 제목에 한 줄 소개 {string}이 보인다', async (_, oneLiner: string) => {
      // 결과는 고친 소개로 받은 것이라 먼저 본 결과의 제목이 남아 있으면 이 확인이 실패한다.
      expect(await screen.findByRole('heading', { level: 2, name: oneLiner })).toBeVisible();
    });
  });

  Scenario(
    '1차 분석 결과에서 입력 수정으로 돌아가면 입력한 한 줄 소개가 그대로 있다',
    ({ Given, When, Then, And }) => {
      Given('한 줄 소개 {string}의 1차 분석 결과 화면에 있고', async (_, oneLiner: string) => {
        await analyzeOneLiner(oneLiner);
      });

      When('기업이 {string}을 누르면', (_, name: string) => {
        fireEvent.click(screen.getByRole('button', { name }));
      });

      Then('한 줄 소개 입력 화면이 보이고', () => {
        expect(screen.getByRole('form', { name: '아이디어 입력' })).toBeVisible();
      });

      And('한 줄 소개 칸에 {string}이 그대로 있다', (_, oneLiner: string) => {
        expect(screen.getByLabelText(/상품 한 줄 소개/)).toHaveValue(oneLiner);
      });
    },
  );

  Scenario(
    '1차 분석 결과로 상품 페이지 작성에 넘어가면 결과와 연결된 한 줄 소개와 키워드가 보인다',
    ({ Given, When, Then, And }) => {
      Given('한 줄 소개 {string}의 1차 분석 결과 화면에 있고', async (_, oneLiner: string) => {
        await analyzeOneLiner(oneLiner);
      });

      When('기업이 {string}를 누르면', (_, name: string) => {
        fireEvent.click(screen.getByRole('button', { name }));
      });

      Then('상품 페이지 작성 화면이 보이고', () => {
        expect(screen.getByRole('form', { name: '상품 정보 입력' })).toBeVisible();
      });

      And(
        '1차 분석 결과를 불러왔다는 안내에 한 줄 소개 {string}이 보이고',
        (_, oneLiner: string) => {
          expect(
            screen.getByText('1차 분석 결과를 불러왔어요', { exact: false }),
          ).toHaveTextContent(oneLiner);
        },
      );

      And('키워드 칸에 1차 분석 키워드가 채워져 있다', () => {
        expect(screen.getByLabelText(/검색 키워드/)).toHaveValue(
          MOCK_IDEA_ANALYSIS_RESULT.keywords.join(', '),
        );
      });
    },
  );
  // ── 대표 이미지 AI 생성 (ROC-306) ──
  // 화면(ProductCreatePage)에 가짜 생성 API를 넣어 확인한다. 응답의 check·style은 화면이 읽지 않으므로 목에 넣지 않는다.
  // TC-AIREG-024(경고 칸·경고 확인)는 사용자 결정(2026-11-12)으로 자동 검사 흐름이 화면에 없어 구현하지 않았다.

  /** 상품 페이지 작성 화면. 가짜 생성 API와 대표 이미지(올린 사진·생성 이미지)를 시나리오가 정한다. */
  function openProductPage(options: {
    values?: Partial<ProductCreateValues>;
    image?: ProductImageState;
    remainingRetries?: number;
  }) {
    generation = createGenerationHarness(options.remainingRetries ?? 2);
    renderInRouter(
      <ProductPageHarness
        values={{ ...FILLED_PRODUCT_VALUES, ...options.values }}
        initialImage={options.image}
        imageGenerationApi={generation.api}
      />,
    );
  }

  function imageSection() {
    return screen.getByRole('region', { name: '대표 이미지' });
  }

  function aiButton() {
    return within(imageSection()).getByRole('button', { name: /AI로 만들기|만드는 중/ });
  }

  function clickAiButton() {
    fireEvent.click(aiButton());
  }

  function resultCard() {
    return screen.getByRole('region', { name: RESULT_CARD_NAME });
  }

  /** 접수한 요청이 끝나도록 작업 조회를 풀어 주고 결과 카드가 뜰 때까지 기다린다. */
  async function finishGeneration() {
    generation?.finish();
    return screen.findByRole('region', { name: RESULT_CARD_NAME });
  }

  function previewImageUrls() {
    const preview = screen.getByRole('region', { name: /미리보기/ });
    return Array.from(preview.querySelectorAll('img')).map((img) => img.getAttribute('src') ?? '');
  }

  /** 눌러도 새 요청이 나가지 않는 상태(aria-disabled)인지 확인한다. */
  function expectNotPressable(button: HTMLElement) {
    expect(button).toHaveAttribute('aria-disabled', 'true');
    const before = generation?.api.submit.mock.calls.length;
    fireEvent.click(button);
    expect(generation?.api.submit.mock.calls.length).toBe(before);
  }

  /** 상품명·카테고리·특징을 "비어 있는" 값으로 바꾸는 패치. */
  const BLANK_FIELDS: Record<string, Partial<ProductCreateValues>> = {
    상품명: { name: '' },
    카테고리: { subCategoryId: '' },
    특징: { keyFeatures: '' },
  };

  ScenarioOutline(
    '상품명·카테고리·특징 중 하나라도 비어 있으면 AI로 만들기를 누를 수 없다',
    ({ Given, And, When, Then }, variables) => {
      Given('기업 K가 상품 페이지 작성 화면에 있고', () => {});

      And('<빈 칸>이 비어 있고 나머지 필수 칸은 채워져 있고', () => {
        openProductPage({ values: BLANK_FIELDS[variables['빈 칸']] });
      });

      When('기업 K가 대표 이미지 영역을 보면', () => {
        expect(imageSection()).toBeVisible();
      });

      Then('{string} 버튼은 누를 수 없다', (_, name: string) => {
        expect(unquote(name)).toBe('AI로 만들기');
        expectNotPressable(aiButton());
        // 이유를 안내로 알린다(버튼 설명과 연결).
        expect(within(imageSection()).getByText(/입력하면 AI로 만들 수 있어요/)).toBeVisible();
      });
    },
  );

  Scenario(
    'AI로 만들기를 누르면 생성 중 진행 표시가 보이고 끝나면 결과 카드가 보인다',
    ({ Given, And, When, Then }) => {
      Given('기업 K가 상품명·카테고리·특징을 채운 상품 페이지 작성 화면에 있고', () => {});

      And('대표 이미지 생성이 남은 재시도 2회로 끝나도록 준비돼 있고', () => {
        openProductPage({ remainingRetries: 2 });
      });

      When('기업 K가 {string}를 누르면', (_, name: string) => {
        expect(unquote(name)).toBe('AI로 만들기');
        clickAiButton();
      });

      Then('생성 중 진행 표시가 보이고', async () => {
        const agent = await within(imageSection()).findByRole('listitem');
        expect(agent).toHaveTextContent('대표 이미지 에이전트');
        expect(agent).toHaveTextContent('진행 중');
        expect(screen.getByRole('status')).toHaveTextContent('대표 이미지를 만드는 중이에요.');
      });

      And(
        '생성이 끝나면 생성 이미지와 {string} 버튼이 있는 결과 카드가 보이고',
        async (_, name: string) => {
          const card = within(await finishGeneration());
          expect(card.getByRole('img', { name: /AI가 만든 대표 이미지/ })).toHaveAttribute(
            'src',
            GENERATED_URL,
          );
          expect(card.getByRole('button', { name: unquote(name) })).toBeVisible();
        },
      );

      And('결과 카드에 {string} 버튼과 남은 횟수 2회가 보인다', (_, name: string) => {
        expect(
          within(resultCard()).getByRole('button', { name: `${unquote(name)} (남은 2회)` }),
        ).toBeVisible();
      });
    },
  );

  ScenarioOutline(
    '대표 이미지 영역에는 사진이 있든 없든 같은 두 버튼과 안내가 보인다',
    ({ Given, And, When, Then }, variables) => {
      Given('기업 K가 상품 페이지 작성 화면에 있고', () => {});

      And('대표 이미지가 <대표 이미지>', () => {
        openProductPage({ image: IMAGE_STATES[variables['대표 이미지']] });
      });

      When('기업 K가 대표 이미지 영역을 보면', () => {
        expect(imageSection()).toBeVisible();
      });

      Then('{string}와 {string} 버튼만 보이고', (_, photo: string, ai: string) => {
        const section = within(imageSection());
        expect(section.getByRole('button', { name: unquote(photo) })).toBeVisible();
        expect(section.getByRole('button', { name: unquote(ai) })).toBeVisible();
        // 옛 탭 칩(이미지 업로드 / AI 이미지 생성 (예시))은 두 버튼으로 바뀌어 없다.
        expect(section.queryByRole('button', { name: /이미지 업로드|AI 이미지 생성/ })).toBeNull();
      });

      And('{string} 안내가 보인다', (_, text: string) => {
        expect(within(imageSection()).getByText(unquote(text))).toBeVisible();
      });
    },
  );

  Scenario(
    '올린 사진이 있을 때 생성 이미지를 적용하면 대표 이미지가 생성 이미지로 바뀐다',
    ({ Given, And, When, Then }) => {
      Given('기업 K가 올린 사진 I1이 대표 이미지 미리보기에 보이고', () => {});

      And('검사 결과가 pass인 생성 이미지 N1의 결과 카드가 보이고', async () => {
        openProductPage({ image: IMAGE_STATES['기업이 올린 사진이다'] });
        expect(previewImageUrls()).toContain(UPLOADED_URL);
        clickAiButton();
        await finishGeneration();
      });

      When('기업 K가 {string}을 누르면', (_, name: string) => {
        fireEvent.click(within(resultCard()).getByRole('button', { name: unquote(name) }));
      });

      Then('대표 이미지 미리보기에 N1이 보이고', () => {
        expect(previewImageUrls()).toContain(GENERATED_URL);
      });

      And('대표 이미지 미리보기에 I1은 보이지 않는다', () => {
        expect(previewImageUrls()).not.toContain(UPLOADED_URL);
      });
    },
  );

  ScenarioOutline('결과 카드에 남은 재시도 횟수가 보인다', ({ Given, When, Then }, variables) => {
    Given('생성 이미지 N1의 결과에서 남은 재시도가 <남은 재시도>회이고', async () => {
      openProductPage({ remainingRetries: Number(variables['남은 재시도']) });
      clickAiButton();
      await finishGeneration();
    });

    When('기업 K가 N1의 결과 카드를 보면', () => {
      expect(resultCard()).toBeVisible();
    });

    Then('결과 카드에 {string} 버튼과 남은 횟수 <남은 재시도>회가 보인다', (_, name: string) => {
      expect(
        within(resultCard()).getByRole('button', {
          name: `${unquote(name)} (남은 ${variables['남은 재시도']}회)`,
        }),
      ).toBeVisible();
    });
  });

  /** 결과 카드가 보이고 입력이 N1을 만들 때와 같은 상태까지 간다(다시 만들기 시나리오 둘이 함께 쓴다). */
  async function showResultWithSameInput() {
    openProductPage({ remainingRetries: 2 });
    clickAiButton();
    await finishGeneration();
  }

  Scenario(
    '마지막 생성 때와 입력이 같으면 다시 만들기를 누를 수 없고 안내가 보인다',
    ({ Given, And, When, Then }) => {
      Given('생성 이미지 N1의 결과 카드가 보이고 남은 재시도가 1회 이상이고', async () => {
        await showResultWithSameInput();
      });

      And('상품명·카테고리·특징·키워드가 N1을 만들 때와 같고', () => {
        // 입력칸은 N1을 만들 때 그대로다(칸 값은 시나리오가 건드리지 않았다).
        expect(screen.getByLabelText(/핵심 특징/)).toHaveValue(FILLED_PRODUCT_VALUES.keyFeatures);
      });

      When('기업 K가 N1의 결과 카드를 보면', () => {
        expect(resultCard()).toBeVisible();
      });

      Then('{string} 버튼은 누를 수 없고', (_, name: string) => {
        expectNotPressable(
          within(resultCard()).getByRole('button', { name: new RegExp(`^${unquote(name)}`) }),
        );
      });

      And('{string} 안내가 보인다', (_, text: string) => {
        expect(within(resultCard()).getByText(unquote(text), { exact: false })).toBeVisible();
      });
    },
  );

  Scenario(
    '마지막 생성 뒤 특징을 고치면 다시 만들기를 누를 수 있다',
    ({ Given, And, When, Then }) => {
      Given('생성 이미지 N1의 결과 카드가 보이고 남은 재시도가 1회 이상이고', async () => {
        await showResultWithSameInput();
      });

      And('상품명·카테고리·특징·키워드가 N1을 만들 때와 같고', () => {
        // 입력칸은 N1을 만들 때 그대로다(칸 값은 시나리오가 건드리지 않았다).
        expect(screen.getByLabelText(/핵심 특징/)).toHaveValue(FILLED_PRODUCT_VALUES.keyFeatures);
      });

      When('기업 K가 특징을 {string}로 고치면', (_, text: string) => {
        fireEvent.change(screen.getByLabelText(/핵심 특징/), { target: { value: unquote(text) } });
      });

      Then('{string} 버튼을 누를 수 있다', (_, name: string) => {
        const retry = within(resultCard()).getByRole('button', {
          name: new RegExp(`^${unquote(name)}`),
        });
        expect(retry).not.toHaveAttribute('aria-disabled', 'true');
      });
    },
  );
});
