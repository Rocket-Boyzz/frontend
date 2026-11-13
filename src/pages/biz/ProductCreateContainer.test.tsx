import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { QueryClientProvider } from '@tanstack/react-query';
import type { ReactElement } from 'react';
import { MemoryRouter } from 'react-router';
import { CATEGORIES_QUERY_KEY } from '../../api/categories';
import { errorBody, mockApi, type MockApiCall, type MockApiReply } from '../../test/mockApi';
import { createTestQueryClient } from '../../test/renderWithRoute';
import {
  CREATE_ROUTE_DRAFT_STORAGE_KEY,
  IDEA_ANALYSIS_STORAGE_KEY,
  IDEA_DRAFT_STORAGE_KEY,
  IDEA_JOB_STORAGE_KEY,
  loadIdeaAnalysis,
} from './ideaAnalysisStorage';
import { MOCK_IDEA_ANALYSIS_RESULT } from './ideaAnalysisMocks';
import type { IdeaAnalysisJob, IdeaAnalysisResult } from './ideaAnalysisTypes';
import { EMPTY_PRODUCT_CREATE_VALUES } from './productCreateForm';
import { MOCK_CATEGORIES } from './productCreateMocks';
import { ProductCreateContainer } from './ProductCreateContainer';
import { PRODUCT_DRAFT_STORAGE_KEY } from './productDraftStorage';
import { AI_JOB_POLL_INTERVAL_MS, type IdeaAnalysisApi } from './useIdeaAnalysis';

let scrollTo: ReturnType<typeof vi.spyOn>;
let activeServer: ReturnType<typeof mockApi> | undefined;

beforeEach(() => {
  // 화면이 부르는 API는 가짜 서버로 대신한다(테스트마다 installApi로 덮어쓸 수 있다).
  installApi();
  // jsdom은 scrollTo를 구현하지 않는다. 화면이 바뀔 때 맨 위로 올리는지 호출로 확인한다.
  scrollTo = vi.spyOn(window, 'scrollTo').mockImplementation(() => {});
});

afterEach(() => {
  activeServer?.restore();
  activeServer = undefined;
  window.localStorage.clear();
  vi.useRealTimers();
  vi.restoreAllMocks();
});

const DRAFT_ID = '5f6d3e1a-8b2c-4d7e-9a10-3c4b5d6e7f80';
const CATEGORIES_BODY = {
  items: [
    ...MOCK_CATEGORIES.items,
    {
      id: 105,
      parentCategoryId: 10,
      depth: 3,
      name: '아이스크림',
      isOpen: true,
      sortOrder: 5,
      naverCategoryCode: '50023080',
      amountUnit: 'ml',
    },
  ],
};
const IMAGE_BODY = {
  id: '6f1c2a10-0000-4000-8000-000000000001',
  imageType: 'upload',
  mimeType: 'image/png',
  byteSize: 3,
  url: '',
  createdAt: '2026-11-03T01:00:00Z',
};
const SUBMITTED_BODY = {
  productReviewId: '9a1d2c3b-0000-4000-8000-000000000002',
  productDraftId: DRAFT_ID,
  status: 'pending',
  message: '운영자 승인 후 장보기에 진열됩니다.',
};
const PASS_CHECK = { result: 'pass', hits: [], checkedAt: '2026-11-03T01:00:01Z' };

/** 소분류별 가격 참고 응답. 101은 정상(g), 105는 정상(ml), 102는 표본 2개, 그 밖은 표본 0개다. */
function priceStatsBody(id: number) {
  const base = {
    categoryId: id,
    methodVersion: 'v1-per100-median-iqr',
    computedAt: '2026-11-03T01:02:03Z',
    amountUnit: 'g',
  };
  const insufficient = { medianPrice: null, p25Price: null, p75Price: null };
  switch (id) {
    case 101:
      return {
        ...base,
        status: 'ok',
        sampleCount: 13,
        medianPrice: 1863,
        p25Price: 1370,
        p75Price: 1888,
      };
    case 105:
      return {
        ...base,
        amountUnit: 'ml',
        status: 'ok',
        sampleCount: 8,
        medianPrice: 2500,
        p25Price: 2000,
        p75Price: 3000,
      };
    case 111:
      return {
        ...base,
        status: 'ok',
        sampleCount: 12,
        medianPrice: 2100,
        p25Price: 1800,
        p75Price: 2600,
      };
    case 102:
      return { ...base, status: 'insufficient', sampleCount: 2, ...insufficient };
    default:
      return { ...base, status: 'insufficient', sampleCount: 0, ...insufficient };
  }
}

/** 응답을 돌려주지 않는(undefined) 덮어쓰기는 기본 응답을 쓴다. */
type ReplyOverride<Args extends unknown[] = []> = (...args: Args) => MockApiReply | undefined;
interface ApiOverrides {
  categories?: MockApiReply | (() => MockApiReply);
  priceStats?: ReplyOverride<[number]>;
  upload?: ReplyOverride<[MockApiCall]>;
  createDraft?: ReplyOverride<[MockApiCall]>;
  revision?: ReplyOverride<[MockApiCall]>;
  submit?: ReplyOverride<[MockApiCall]>;
  /** POST /idea-analyses(1차 분석 접수, ROC-42) */
  ideaSubmit?: ReplyOverride<[MockApiCall]>;
  /** GET /ai-jobs/{jobId}(작업 조회, ROC-42) */
  aiJob?: ReplyOverride<[MockApiCall]>;
}

/** 기업 화면이 부르는 API를 가짜 서버로 대신한다. 테스트가 끝나면 afterEach가 되돌린다. */
function installApi(overrides: ApiOverrides = {}) {
  let revisionNo = 0;
  activeServer?.restore();
  activeServer = mockApi((call): MockApiReply => {
    const { method, url } = call;
    if (method === 'GET' && url === '/categories') {
      const { categories } = overrides;
      if (typeof categories === 'function') return categories();
      return categories ?? { status: 200, data: CATEGORIES_BODY };
    }
    const stats = /^\/categories\/(\d+)\/price-stats$/.exec(url);
    if (method === 'GET' && stats) {
      const id = Number(stats[1]);
      return overrides.priceStats?.(id) ?? { status: 200, data: priceStatsBody(id) };
    }
    if (method === 'POST' && url === '/idea-analyses')
      return overrides.ideaSubmit?.(call) ?? 'no-response';
    if (method === 'GET' && url.startsWith('/ai-jobs/'))
      return overrides.aiJob?.(call) ?? 'no-response';
    if (method === 'POST' && url === '/product-images') {
      return overrides.upload?.(call) ?? { status: 201, data: IMAGE_BODY };
    }
    if (method === 'POST' && url === '/product-drafts') {
      return (
        overrides.createDraft?.(call) ?? {
          status: 201,
          data: { id: DRAFT_ID, entryPath: 'direct', status: 'draft' },
        }
      );
    }
    if (method === 'POST' && /^\/product-drafts\/[^/]+\/revisions$/.test(url)) {
      revisionNo += 1;
      return (
        overrides.revision?.(call) ?? {
          status: 201,
          data: {
            id: `rev-${revisionNo}`,
            revisionNo,
            productCheck: PASS_CHECK,
            createdAt: '2026-11-03T01:00:01Z',
          },
        }
      );
    }
    if (method === 'POST' && /^\/product-drafts\/[^/]+\/submit$/.test(url)) {
      return overrides.submit?.(call) ?? { status: 201, data: SUBMITTED_BODY };
    }
    return { status: 404, data: errorBody('NOT_FOUND', '없는 요청이에요.') };
  });
  return activeServer;
}

/**
 * 컨테이너를 조회 캐시·라우터 안에 그린다. 분류 목록은 기본으로 캐시에 미리 채워(부르기는 한다) 첫 화면부터 고를 수 있게 한다.
 * 불러오는 중·실패 상태는 seedCategories: false로 본다.
 */
function renderContainer(ui: ReactElement, { seedCategories = true } = {}) {
  const queryClient = createTestQueryClient();
  if (seedCategories) queryClient.setQueryData(CATEGORIES_QUERY_KEY, CATEGORIES_BODY);
  return render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter>{ui}</MemoryRouter>
    </QueryClientProvider>,
  );
}

function choose(label: RegExp, value: string) {
  fireEvent.change(screen.getByLabelText(label), { target: { value } });
}

/** /biz/create는 1차(SCR-017)로 시작한다. 바로 만들기(SCR-019)는 시작 방식 탭으로 간다. */
function renderDirect(options?: { seedCategories?: boolean }) {
  const view = renderContainer(<ProductCreateContainer />, options);
  fireEvent.click(screen.getByRole('button', { name: '2차 · 상품 페이지 바로 만들기' }));
  return view;
}

/** 접수 후 첫 조회에서 바로 끝나는 분석 API. */
function completingApi(result: IdeaAnalysisResult = MOCK_IDEA_ANALYSIS_RESULT): IdeaAnalysisApi {
  return {
    submit: vi.fn(async () => ({
      jobId: 'job-1',
      type: 'idea_analysis' as const,
      status: 'CREATED' as const,
      statusUrl: '/api/v1/ai-jobs/job-1',
    })),
    getJob: vi.fn(async (): Promise<IdeaAnalysisJob> => ({
      jobId: 'job-1',
      type: 'idea_analysis',
      status: 'COMPLETED',
      result,
    })),
  };
}

async function runAnalysis(oneLiner: string) {
  fireEvent.change(screen.getByLabelText(/상품 한 줄 소개/), { target: { value: oneLiner } });
  fireEvent.click(screen.getByRole('button', { name: /1차 분석 시작|다시 시도/ }));
  await act(async () => {
    await vi.advanceTimersByTimeAsync(AI_JOB_POLL_INTERVAL_MS);
  });
}

describe('ROC-41 /biz/create 1차 흐름(SCR-017 → 018 → 019)', () => {
  it('분석이 끝나면 결과를 보이고 브라우저에만 저장한다', async () => {
    vi.useFakeTimers();
    const api = completingApi();
    const { container } = renderContainer(<ProductCreateContainer ideaAnalysisApi={api} />);
    expect(container.querySelector('[data-screen-id="SCR-017"]')).toBeInTheDocument();

    await runAnalysis('매콤 닭가슴살 컵밥');

    expect(api.submit).toHaveBeenCalledWith('매콤 닭가슴살 컵밥');
    expect(container.querySelector('[data-screen-id="SCR-018"]')).toBeInTheDocument();
    expect(JSON.parse(window.localStorage.getItem(IDEA_ANALYSIS_STORAGE_KEY) ?? 'null')).toEqual(
      MOCK_IDEA_ANALYSIS_RESULT,
    );
  });

  it('입력 수정으로 돌아가면 입력한 한 줄 소개가 그대로다', async () => {
    vi.useFakeTimers();
    const { container } = renderContainer(
      <ProductCreateContainer ideaAnalysisApi={completingApi()} />,
    );
    await runAnalysis('매콤 닭가슴살 컵밥');

    fireEvent.click(screen.getByRole('button', { name: '입력 수정' }));

    expect(container.querySelector('[data-screen-id="SCR-017"]')).toBeInTheDocument();
    expect(screen.getByLabelText(/상품 한 줄 소개/)).toHaveValue('매콤 닭가슴살 컵밥');
    expect(screen.getByRole('button', { name: '1차 분석 시작' })).toBeEnabled();
  });

  it('상품 작성으로 가면 1차 결과의 분류·키워드를 채우고 가격은 비워 둔다', async () => {
    vi.useFakeTimers();
    const { container } = renderContainer(
      <ProductCreateContainer ideaAnalysisApi={completingApi()} />,
    );
    await runAnalysis('매콤 닭가슴살 컵밥');

    fireEvent.click(screen.getByRole('button', { name: '이 정보로 상품 페이지 만들기' }));

    expect(container.querySelector('[data-screen-id="SCR-019"]')).toBeInTheDocument();
    expect(screen.getByLabelText(/중분류/)).toHaveValue('11');
    expect(screen.getByLabelText(/소분류/)).toHaveValue('111');
    expect(screen.getByLabelText(/검색 키워드/)).toHaveValue('트러플, 짜장, 봉지라면');
    expect(screen.getByLabelText(/테스트 가격/)).toHaveValue('');
    expect(screen.getByText(/^1차 분석 결과를 불러왔어요/)).toHaveTextContent(
      '테스트 가격을 직접 입력해 주세요.',
    );
    // 분류 목록을 불러온 뒤 같은 조회로 가격 참고를 가져온다(가짜 서버 응답).
    await act(async () => {
      await vi.advanceTimersByTimeAsync(0);
    });
    expect(
      screen.getByText(/^가격 참고\(같은 소분류 기준\): 100g당 중앙값 2,100원/),
    ).toBeInTheDocument();
    expect(screen.getByRole('button', { name: '1차 · 아이디어 사전 분석' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    expect(screen.getByRole('listitem', { current: 'step' })).toHaveTextContent(
      '2차 · 상품 페이지 생성',
    );
  });

  it('한 줄 소개가 비면 분석을 접수하지 않는다', () => {
    const api = completingApi();
    renderContainer(<ProductCreateContainer ideaAnalysisApi={api} />);

    fireEvent.click(screen.getByRole('button', { name: '1차 분석 시작' }));

    expect(api.submit).not.toHaveBeenCalled();
  });

  it('임시 저장한 한 줄 소개를 다시 열면 채워 둔다', () => {
    const first = renderContainer(<ProductCreateContainer ideaAnalysisApi={completingApi()} />);
    fireEvent.change(screen.getByLabelText(/상품 한 줄 소개/), {
      target: { value: '저당 초콜릿 그래놀라바' },
    });
    fireEvent.click(screen.getByRole('button', { name: '임시 저장' }));

    // 1차 분석 진행 알림 영역(비어 있음)도 status라 문구로 찾는다.
    expect(screen.getByText(/^임시 저장했어요/).closest('[role="status"]')).toHaveTextContent(
      /^임시 저장했어요/,
    );
    expect(window.localStorage.getItem(IDEA_DRAFT_STORAGE_KEY)).toContain('저당 초콜릿 그래놀라바');
    first.unmount();

    renderContainer(<ProductCreateContainer ideaAnalysisApi={completingApi()} />);
    expect(screen.getByLabelText(/상품 한 줄 소개/)).toHaveValue('저당 초콜릿 그래놀라바');
  });
});

describe('ROC-41 리뷰 반영', () => {
  it('브라우저 저장에 실패해도 이전에 저장된 결과가 아니라 방금 받은 결과로 채운다', async () => {
    vi.useFakeTimers();
    const stale = { ...MOCK_IDEA_ANALYSIS_RESULT, oneLiner: '이전 상품', keywords: ['이전키워드'] };
    window.localStorage.setItem(IDEA_ANALYSIS_STORAGE_KEY, JSON.stringify(stale));
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('quota');
    });
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    renderContainer(<ProductCreateContainer ideaAnalysisApi={completingApi()} />);
    await runAnalysis('매콤 닭가슴살 컵밥');

    fireEvent.click(screen.getByRole('button', { name: '이 정보로 상품 페이지 만들기' }));

    expect(screen.getByLabelText(/검색 키워드/)).toHaveValue('트러플, 짜장, 봉지라면');
    expect(screen.getByText(/^1차 분석 결과를 불러왔어요/)).toHaveTextContent(
      '트러플 향을 더한 짜장 봉지라면',
    );
  });

  it('화면이 바뀌면 새 화면 제목으로 포커스를 옮기고 맨 위로 올린다', async () => {
    vi.useFakeTimers();
    const { container } = renderContainer(
      <ProductCreateContainer ideaAnalysisApi={completingApi()} />,
    );
    const heading = () => screen.getByRole('heading', { level: 1, name: '상품 생성 도우미' });
    expect(heading()).not.toHaveFocus();
    expect(scrollTo).not.toHaveBeenCalled();

    await runAnalysis('매콤 닭가슴살 컵밥');
    expect(container.querySelector('[data-screen-id="SCR-018"]')).toBeInTheDocument();
    expect(heading()).toHaveFocus();
    expect(scrollTo).toHaveBeenLastCalledWith(0, 0);

    scrollTo.mockClear();
    fireEvent.click(screen.getByRole('button', { name: '이 정보로 상품 페이지 만들기' }));
    expect(container.querySelector('[data-screen-id="SCR-019"]')).toBeInTheDocument();
    expect(heading()).toHaveFocus();
    expect(scrollTo).toHaveBeenCalledWith(0, 0);

    scrollTo.mockClear();
    fireEvent.click(screen.getByRole('button', { name: '2차 · 상품 페이지 바로 만들기' }));
    expect(screen.getByRole('button', { name: '2차 · 상품 페이지 바로 만들기' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    expect(heading()).toHaveFocus();
    expect(scrollTo).toHaveBeenCalledWith(0, 0);
  });
});

describe('ROC-41 시작 방식 탭을 바꿀 때 입력 자동 보관(사용자 결정 2026-11-03)', () => {
  const directTab = () => screen.getByRole('button', { name: '2차 · 상품 페이지 바로 만들기' });
  const ideaTab = () => screen.getByRole('button', { name: '1차 · 아이디어 사전 분석' });

  it('바로 만들기 입력은 탭을 떠날 때 담고 돌아오면 다시 채운다(이미지는 지운다)', async () => {
    Object.assign(URL, { createObjectURL: vi.fn(() => 'blob:keep'), revokeObjectURL: vi.fn() });
    renderDirect();
    fireEvent.change(screen.getByLabelText(/상품명/), { target: { value: '버터풍미 오징어채' } });
    choose(/중분류/, '10');
    choose(/소분류/, '101');
    fireEvent.change(screen.getByLabelText(/테스트 가격/), { target: { value: '4,900' } });
    const file = new File(['png'], 'butter_squid.png', { type: 'image/png' });
    fireEvent.change(screen.getByLabelText('대표 이미지 파일'), { target: { files: [file] } });
    await waitFor(() => expect(screen.queryByText(/올리는 중이에요/)).not.toBeInTheDocument());

    fireEvent.click(ideaTab());
    expect(window.localStorage.getItem(CREATE_ROUTE_DRAFT_STORAGE_KEY)).toContain(
      '버터풍미 오징어채',
    );
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();

    fireEvent.click(directTab());
    expect(screen.getByLabelText(/상품명/)).toHaveValue('버터풍미 오징어채');
    expect(screen.getByLabelText(/중분류/)).toHaveValue('10');
    expect(screen.getByLabelText(/소분류/)).toHaveValue('101');
    expect(screen.getByLabelText(/테스트 가격/)).toHaveValue('4,900');
    expect(
      await screen.findByText(/^가격 참고\(같은 소분류 기준\): 100g당 중앙값 1,863원/),
    ).toBeInTheDocument();
    expect(screen.queryByText('butter_squid.png')).not.toBeInTheDocument();
  });

  it('한 줄 소개는 탭을 떠날 때 임시 저장 안내 없이 담고, 다시 열면 채운다', () => {
    const first = renderContainer(<ProductCreateContainer ideaAnalysisApi={completingApi()} />);
    fireEvent.change(screen.getByLabelText(/상품 한 줄 소개/), {
      target: { value: '저당 초콜릿 그래놀라바' },
    });

    fireEvent.click(directTab());

    expect(window.localStorage.getItem(IDEA_DRAFT_STORAGE_KEY)).toBeNull();
    expect(window.localStorage.getItem(CREATE_ROUTE_DRAFT_STORAGE_KEY)).toContain(
      '저당 초콜릿 그래놀라바',
    );
    fireEvent.click(ideaTab());
    expect(screen.queryByText(/^임시 저장했어요/)).not.toBeInTheDocument();
    first.unmount();

    renderContainer(<ProductCreateContainer ideaAnalysisApi={completingApi()} />);
    expect(screen.getByLabelText(/상품 한 줄 소개/)).toHaveValue('저당 초콜릿 그래놀라바');
  });

  it('1차 결과로 시작한 상품 작성에서 탭을 바꿨다 돌아오면 그 화면과 고친 입력이 그대로다', async () => {
    vi.useFakeTimers();
    const { container } = renderContainer(
      <ProductCreateContainer ideaAnalysisApi={completingApi()} />,
    );
    await runAnalysis('매콤 닭가슴살 컵밥');
    fireEvent.click(screen.getByRole('button', { name: '이 정보로 상품 페이지 만들기' }));
    fireEvent.change(screen.getByLabelText(/테스트 가격/), { target: { value: '4,500' } });

    fireEvent.click(directTab());
    expect(screen.getByLabelText(/테스트 가격/)).toHaveValue('');
    fireEvent.click(ideaTab());

    expect(container.querySelector('[data-screen-id="SCR-019"]')).toBeInTheDocument();
    expect(screen.getByLabelText(/테스트 가격/)).toHaveValue('4,500');
    expect(screen.getByLabelText(/소분류/)).toHaveValue('111');
    expect(screen.getByText(/^1차 분석 결과를 불러왔어요/)).toBeInTheDocument();
  });

  it('고치지 않고 두 번 왕복해도 바로 만들기·1차 경로 입력이 유지된다', async () => {
    vi.useFakeTimers();
    renderContainer(<ProductCreateContainer ideaAnalysisApi={completingApi()} />);
    await runAnalysis('매콤 닭가슴살 컵밥');
    fireEvent.click(screen.getByRole('button', { name: '이 정보로 상품 페이지 만들기' }));
    fireEvent.change(screen.getByLabelText(/테스트 가격/), { target: { value: '4,500' } });

    fireEvent.click(directTab());
    fireEvent.change(screen.getByLabelText(/상품명/), { target: { value: '버터풍미 오징어채' } });

    // 1차 → 바로 만들기 → 1차 → 바로 만들기를 고치지 않고 오간다.
    fireEvent.click(ideaTab());
    expect(screen.getByLabelText(/테스트 가격/)).toHaveValue('4,500');
    fireEvent.click(directTab());
    expect(screen.getByLabelText(/상품명/)).toHaveValue('버터풍미 오징어채');
    fireEvent.click(ideaTab());
    expect(screen.getByLabelText(/테스트 가격/)).toHaveValue('4,500');
    expect(screen.getByLabelText(/소분류/)).toHaveValue('111');
    fireEvent.click(directTab());
    expect(screen.getByLabelText(/상품명/)).toHaveValue('버터풍미 오징어채');
  });

  it('브라우저 저장에 실패해도 같은 화면 안에서는 메모리 값으로 다시 채운다', () => {
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('QuotaExceededError');
    });
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    renderContainer(<ProductCreateContainer ideaAnalysisApi={completingApi()} />);
    fireEvent.change(screen.getByLabelText(/상품 한 줄 소개/), {
      target: { value: '저당 초콜릿 그래놀라바' },
    });

    fireEvent.click(directTab());
    fireEvent.change(screen.getByLabelText(/상품명/), { target: { value: '버터풍미 오징어채' } });
    fireEvent.click(ideaTab());
    expect(screen.getByLabelText(/상품 한 줄 소개/)).toHaveValue('저당 초콜릿 그래놀라바');
    fireEvent.click(directTab());

    expect(screen.getByLabelText(/상품명/)).toHaveValue('버터풍미 오징어채');
  });

  it('한 줄 소개 임시 저장에 실패하면 저장 안내를 띄우지 않는다', () => {
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('QuotaExceededError');
    });
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    renderContainer(<ProductCreateContainer ideaAnalysisApi={completingApi()} />);
    fireEvent.change(screen.getByLabelText(/상품 한 줄 소개/), {
      target: { value: '저당 초콜릿 그래놀라바' },
    });

    fireEvent.click(screen.getByRole('button', { name: '임시 저장' }));

    expect(screen.queryByText(/^임시 저장했어요/)).not.toBeInTheDocument();
    expect(warn).toHaveBeenCalled();
  });
});

describe('ROC-44 분류 목록(GET /categories)', () => {
  it('불러오는 중에는 분류 선택을 막는다', async () => {
    installApi({ categories: 'no-response' });
    renderDirect({ seedCategories: false });

    expect(screen.getByLabelText(/중분류/)).toBeDisabled();
    expect(screen.getByLabelText(/중분류/)).toHaveAttribute('aria-busy', 'true');
    expect(screen.getByLabelText(/소분류/)).toBeDisabled();
  });

  it('불러오면 중분류 선택지가 채워진다', async () => {
    installApi();
    renderDirect({ seedCategories: false });

    expect(await screen.findByRole('option', { name: '과자/떡/베이커리' })).toBeInTheDocument();
    expect(screen.getByLabelText(/중분류/)).toBeEnabled();
  });

  it('불러오지 못하면 서버 오류 안내와 다시 시도를 보이고, 다시 시도하면 불러온다', async () => {
    let reply: MockApiReply = {
      status: 500,
      data: errorBody('INTERNAL_ERROR', '서버 내부 오류'),
    };
    installApi({ categories: () => reply });
    renderDirect({ seedCategories: false });

    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent('서버와 연결하지 못했어요. 잠시 후 다시 시도해 주세요.');
    expect(alert).toHaveTextContent('req_test');
    expect(screen.getByLabelText(/중분류/)).toBeDisabled();

    reply = { status: 200, data: CATEGORIES_BODY };
    fireEvent.click(screen.getByRole('button', { name: '다시 시도' }));

    expect(await screen.findByRole('option', { name: '과자/떡/베이커리' })).toBeInTheDocument();
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  it('준비 중(isOpen=false) 분류는 고를 수 없고, 고른 소분류의 단위(g·ml)를 전체 중량에 보인다', async () => {
    installApi();
    renderDirect();
    choose(/중분류/, '10');

    expect(screen.getByRole('option', { name: '떡 (준비 중)' })).toBeDisabled();
    choose(/소분류/, '101');
    expect(screen.getByLabelText(/전체 중량/)).toHaveAccessibleDescription(/ g$/);
    choose(/소분류/, '105');
    expect(screen.getByLabelText(/전체 중량/)).toHaveAccessibleDescription(/ ml$/);
  });
});

describe('ROC-44 가격 참고(GET /categories/{id}/price-stats)', () => {
  it('소분류를 고르면 100g당 중앙값·25~75%·비교 상품 수·기준 시점을 보인다', async () => {
    const server = installApi();
    renderDirect();

    choose(/중분류/, '10');
    expect(
      screen.getByText('중분류·소분류를 고르면 같은 분류 상품의 가격 참고를 보여 드려요.'),
    ).toBeInTheDocument();
    choose(/소분류/, '101');
    // 대표 이미지 생성 영역의 진행 알림(빈 status)도 있어 문구로 찾는다.
    expect(screen.getByText(/가격 참고를 불러오는 중/).closest('[role="status"]')).not.toBeNull();

    expect(
      await screen.findByText(
        '가격 참고(같은 소분류 기준): 100g당 중앙값 1,863원 · 25~75% 1,370~1,888원 · 비교 상품 13개 · 기준 시점 2026. 11. 03.',
      ),
    ).toBeInTheDocument();
    expect(server.calls.some((call) => call.url === '/categories/101/price-stats')).toBe(true);
    // 참고 가격으로 테스트 가격을 채우지 않는다.
    expect(screen.getByLabelText(/테스트 가격/)).toHaveValue('');
  });

  it('ml 단위 카테고리는 100ml당으로 보인다', async () => {
    installApi();
    renderDirect();

    choose(/중분류/, '10');
    choose(/소분류/, '105');

    // 모바일·데스크톱 문구가 함께 있다(CSS로 하나만 보인다).
    expect(await screen.findAllByText(/100ml당 중앙값 2,500원/)).toHaveLength(2);
  });

  it('표본이 부족하면(insufficient, 표본 0개 포함) 직접 정하라는 안내를 보인다', async () => {
    installApi();
    renderDirect();

    choose(/중분류/, '10');
    choose(/소분류/, '102');
    expect(await screen.findByText(/같은 소분류 상품이 2개뿐이라/)).toBeInTheDocument();

    // 표본 0개도 insufficient로 같은 안내다.
    choose(/중분류/, '11');
    choose(/소분류/, '112');
    expect(await screen.findByText(/같은 소분류 상품이 0개뿐이라/)).toBeInTheDocument();
  });

  it('조회에 실패하면(400 NOT_LEAF_CATEGORY·404 NOT_FOUND·연결 실패) 서버 message와 요청 ID를 담은 오류 상태이고 다시 시도할 수 있다', async () => {
    let failing = true;
    installApi({
      priceStats: (id) => {
        if (!failing) return { status: 200, data: priceStatsBody(id) };
        if (id === 101) {
          return {
            status: 400,
            data: errorBody('NOT_LEAF_CATEGORY', '세부 카테고리(depth 3)가 아닙니다.'),
          };
        }
        if (id === 102) {
          return { status: 404, data: errorBody('NOT_FOUND', '카테고리를 찾을 수 없습니다.') };
        }
        return 'network-error';
      },
    });
    renderDirect();
    choose(/중분류/, '10');

    choose(/소분류/, '101');
    const first = await screen.findByText('세부 카테고리(depth 3)가 아닙니다.');
    expect(first.closest('[role="alert"]')).toHaveTextContent('req_test');

    choose(/소분류/, '102');
    expect(await screen.findByText('카테고리를 찾을 수 없습니다.')).toBeInTheDocument();
    expect(screen.queryByText(/아직 가격 참고 정보가 없어요/)).not.toBeInTheDocument();

    choose(/중분류/, '11');
    choose(/소분류/, '112');
    expect(await screen.findByText(/서버와 연결하지 못했어요/)).toBeInTheDocument();

    failing = false;
    fireEvent.click(screen.getByRole('button', { name: '다시 시도' }));
    expect(await screen.findByText(/같은 소분류 상품이 0개뿐이라/)).toBeInTheDocument();
    expect(screen.queryByText(/서버와 연결하지 못했어요/)).not.toBeInTheDocument();
  });

  it('응답 표에 남은 404 PRICE_STATS_NOT_FOUND만 통계 없음으로 안내한다', async () => {
    installApi({
      priceStats: () => ({
        status: 404,
        data: errorBody('PRICE_STATS_NOT_FOUND', '아직 계산된 통계가 없어요.'),
      }),
    });
    renderDirect();

    choose(/중분류/, '10');
    choose(/소분류/, '101');

    expect(await screen.findByText(/아직 가격 참고 정보가 없어요/)).toBeInTheDocument();
  });

  it('1차 결과로 시작해도 같은 조회로 그 소분류의 가격 참고를 보인다', async () => {
    vi.useFakeTimers();
    installApi();
    renderContainer(<ProductCreateContainer ideaAnalysisApi={completingApi()} />);
    await runAnalysis('매콤 닭가슴살 컵밥');

    fireEvent.click(screen.getByRole('button', { name: '이 정보로 상품 페이지 만들기' }));
    await act(async () => {
      await vi.advanceTimersByTimeAsync(0);
    });

    expect(screen.getByLabelText(/소분류/)).toHaveValue('111');
    expect(
      screen.getByText(/^가격 참고\(같은 소분류 기준\): 100g당 중앙값 2,100원/),
    ).toBeInTheDocument();
  });
});

describe('ROC-44 대표 이미지 업로드(POST /product-images)', () => {
  it('파일을 고르면 올리는 중을 거쳐 서버가 돌려준 이미지로 바뀌고 미리보기에 보인다', async () => {
    const createObjectURL = vi.fn(() => 'blob:mock-preview');
    const revokeObjectURL = vi.fn();
    Object.assign(URL, { createObjectURL, revokeObjectURL });
    const server = installApi();
    renderDirect();

    const file = new File(['png'], 'butter_squid.png', { type: 'image/png' });
    fireEvent.change(screen.getByLabelText('대표 이미지 파일'), { target: { files: [file] } });

    expect(screen.getByText(/올리는 중이에요/)).toBeInTheDocument();
    await waitFor(() => expect(screen.queryByText(/올리는 중이에요/)).not.toBeInTheDocument());
    const upload = server.calls.find((call) => call.url === '/product-images');
    expect(upload?.method).toBe('POST');
    expect([...(upload?.body as FormData).keys()]).toEqual(['file']);
    expect(screen.getByText('butter_squid.png')).toBeInTheDocument();
    expect(
      within(screen.getByRole('region', { name: /미리보기/ })).getByRole('img'),
    ).toHaveAttribute('src', 'blob:mock-preview');

    fireEvent.click(screen.getByRole('button', { name: '제거' }));
    expect(revokeObjectURL).toHaveBeenCalledWith('blob:mock-preview');
  });

  it('업로드에 실패하면(502 UPLOAD_FAILED) 다시 시도 안내를 보이고, 다시 시도하면 올린다', async () => {
    Object.assign(URL, { createObjectURL: vi.fn(() => 'blob:retry'), revokeObjectURL: vi.fn() });
    let failing = true;
    installApi({
      upload: () =>
        failing
          ? { status: 502, data: errorBody('UPLOAD_FAILED', '이미지를 저장하지 못했습니다.') }
          : { status: 201, data: IMAGE_BODY },
    });
    renderDirect();

    const file = new File(['png'], 'butter_squid.png', { type: 'image/png' });
    fireEvent.change(screen.getByLabelText('대표 이미지 파일'), { target: { files: [file] } });

    // 5xx는 서버 내부 문구 대신 다시 시도 문구를 보인다(공통 오류 규칙).
    expect((await screen.findAllByText(/서버와 연결하지 못했어요/)).length).toBeGreaterThan(0);
    failing = false;
    fireEvent.click(screen.getByRole('button', { name: '다시 시도' }));
    await waitFor(() => expect(screen.queryByText(/올리는 중이에요/)).not.toBeInTheDocument());
    expect(screen.queryAllByText(/서버와 연결하지 못했어요/)).toHaveLength(0);
  });
});

/** 입력을 모두 채우고 대표 이미지를 올린다(바로 만들기). */
async function fillDirectForm() {
  Object.assign(URL, { createObjectURL: vi.fn(() => 'blob:flow'), revokeObjectURL: vi.fn() });
  choose(/중분류/, '10');
  choose(/소분류/, '101');
  fireEvent.change(screen.getByLabelText(/상품명/), { target: { value: '버터풍미 오징어채' } });
  fireEvent.change(screen.getByLabelText(/테스트 가격/), { target: { value: '4900' } });
  fireEvent.change(screen.getByLabelText(/용량/), { target: { value: '200g · 1개' } });
  fireEvent.change(screen.getByLabelText(/전체 중량/), { target: { value: '600.50' } });
  fireEvent.change(screen.getByLabelText(/검색 키워드/), { target: { value: '오징어채, 버터' } });
  fireEvent.change(screen.getByLabelText(/핵심 특징/), { target: { value: '버터 풍미' } });
  fireEvent.change(screen.getByRole('textbox', { name: '상품 상세 설명' }), {
    target: { value: '고소한 오징어채.' },
  });
  const file = new File(['png'], 'butter_squid.png', { type: 'image/png' });
  fireEvent.change(screen.getByLabelText('대표 이미지 파일'), { target: { files: [file] } });
  await waitFor(() => expect(screen.queryByText(/올리는 중이에요/)).not.toBeInTheDocument());
}

const clickPreview = () => fireEvent.click(screen.getByRole('button', { name: '최종 미리보기' }));
const clickEdit = () => fireEvent.click(screen.getByRole('button', { name: '수정' }));

describe('ROC-174 /biz/create 단계 흐름(SCR-019 → 020 → 수정 → 019)', () => {
  it('최종 미리보기로 갔다가 수정으로 돌아오면 입력값과 대표 이미지가 그대로다', async () => {
    installApi();
    const { container } = renderDirect();
    await fillDirectForm();

    clickPreview();
    await waitFor(() =>
      expect(container.querySelector('[data-screen-id="SCR-020"]')).toBeInTheDocument(),
    );
    expect(screen.getByRole('heading', { name: '등록 전 마지막으로 확인해 주세요' })).toHaveFocus();

    clickEdit();
    expect(container.querySelector('[data-screen-id="SCR-019"]')).toBeInTheDocument();
    expect(screen.getByLabelText(/상품명/)).toHaveValue('버터풍미 오징어채');
    expect(screen.getByLabelText(/소분류/)).toHaveValue('101');
    expect(screen.getByLabelText(/전체 중량/)).toHaveValue('600.50');
    expect(screen.getByText('butter_squid.png')).toBeInTheDocument();
  });
});

describe('ROC-44 등록 건 생성·수정본 저장(POST /product-drafts, …/revisions)', () => {
  const REVISION_BODY = {
    name: '버터풍미 오징어채',
    categoryId: 101,
    price: 4900,
    totalAmount: 600.5,
    unitLabel: '200g · 1개',
    keyFeatures: '버터 풍미',
    keywords: ['오징어채', '버터'],
    description: '고소한 오징어채.',
    mainProductImageId: IMAGE_BODY.id,
  };

  // 등록 건 생성·수정본 저장 요청만 센다(진열 요청은 ROC-49 블록의 submits).
  const writes = (server: ReturnType<typeof installApi>) =>
    server.calls.filter(
      (call) =>
        call.method === 'POST' &&
        call.url.startsWith('/product-drafts') &&
        !call.url.endsWith('/submit'),
    );

  it('처음 최종 미리보기에서 등록 건(entryPath direct)을 만들고 이어서 수정본을 저장한다', async () => {
    const server = installApi();
    const { container } = renderDirect();
    await fillDirectForm();

    clickPreview();
    expect(await screen.findByRole('button', { name: /저장하는 중/ })).toHaveAttribute(
      'aria-disabled',
      'true',
    );
    await waitFor(() =>
      expect(container.querySelector('[data-screen-id="SCR-020"]')).toBeInTheDocument(),
    );

    const [create, revision] = writes(server);
    expect(create).toMatchObject({ url: '/product-drafts', body: { entryPath: 'direct' } });
    expect(revision).toMatchObject({
      url: `/product-drafts/${DRAFT_ID}/revisions`,
      body: REVISION_BODY,
    });
    // companyDescription·amountUnit은 보내지 않고, 생성·저장에는 Idempotency-Key를 붙이지 않는다.
    expect(Object.keys(revision.body as object).sort()).toEqual(Object.keys(REVISION_BODY).sort());
    expect(revision.headers.has('Idempotency-Key')).toBe(false);
    expect(create.headers.has('Idempotency-Key')).toBe(false);
  });

  it('그 뒤 최종 미리보기는 같은 등록 건에 수정본만 다시 저장한다', async () => {
    const server = installApi();
    const { container } = renderDirect();
    await fillDirectForm();
    clickPreview();
    await waitFor(() =>
      expect(container.querySelector('[data-screen-id="SCR-020"]')).toBeInTheDocument(),
    );

    clickEdit();
    fireEvent.change(screen.getByLabelText(/상품명/), { target: { value: '버터풍미 오징어채 2' } });
    clickPreview();
    await waitFor(() =>
      expect(container.querySelector('[data-screen-id="SCR-020"]')).toBeInTheDocument(),
    );

    const calls = writes(server);
    expect(calls.map((call) => call.url)).toEqual([
      '/product-drafts',
      `/product-drafts/${DRAFT_ID}/revisions`,
      `/product-drafts/${DRAFT_ID}/revisions`,
    ]);
    expect(calls[2].body).toMatchObject({ name: '버터풍미 오징어채 2' });
  });

  it('1차 결과로 들어온 상품 작성은 entryPath analysis로 등록 건을 만든다', async () => {
    vi.useFakeTimers();
    const server = installApi();
    renderContainer(<ProductCreateContainer ideaAnalysisApi={completingApi()} />);
    await runAnalysis('매콤 닭가슴살 컵밥');
    fireEvent.click(screen.getByRole('button', { name: '이 정보로 상품 페이지 만들기' }));
    vi.useRealTimers();
    Object.assign(URL, { createObjectURL: vi.fn(() => 'blob:a'), revokeObjectURL: vi.fn() });
    fireEvent.change(screen.getByLabelText(/상품명/), { target: { value: '매콤 컵밥' } });
    fireEvent.change(screen.getByLabelText(/테스트 가격/), { target: { value: '3900' } });
    fireEvent.change(screen.getByLabelText(/용량/), { target: { value: '250g · 1개' } });
    fireEvent.change(screen.getByLabelText(/전체 중량/), { target: { value: '250' } });
    fireEvent.change(screen.getByLabelText(/핵심 특징/), { target: { value: '간편 조리' } });
    fireEvent.change(screen.getByRole('textbox', { name: '상품 상세 설명' }), {
      target: { value: '든든한 컵밥.' },
    });
    fireEvent.change(screen.getByLabelText('대표 이미지 파일'), {
      target: { files: [new File(['png'], 'cup.png', { type: 'image/png' })] },
    });
    await waitFor(() => expect(screen.queryByText(/올리는 중이에요/)).not.toBeInTheDocument());

    clickPreview();

    await screen.findByRole('heading', { name: '등록 전 마지막으로 확인해 주세요' });
    expect(writes(server)[0]).toMatchObject({ body: { entryPath: 'analysis' } });
    expect(writes(server)[1].body).toMatchObject({ categoryId: 111 });
  });

  it('서버가 금지어를 감지하면(201) SCR-019에 머물고 해당 칸에 감지 단어를 보인다', async () => {
    installApi({
      revision: () => ({
        status: 201,
        data: {
          id: 'rev-1',
          revisionNo: 1,
          productCheck: {
            result: 'fail',
            hits: [
              { text: '비비고', field: 'description', start: 0, end: 3 },
              { text: '백설', field: 'keywords[1]', start: 0, end: 2 },
            ],
            checkedAt: '2026-11-03T01:00:00Z',
          },
          createdAt: '2026-11-03T01:00:00Z',
        },
      }),
    });
    const { container } = renderDirect();
    await fillDirectForm();

    clickPreview();

    expect(await screen.findByText(/금지어 감지: ‘비비고’/)).toBeInTheDocument();
    expect(container.querySelector('[data-screen-id="SCR-019"]')).toBeInTheDocument();
    expect(screen.getByText(/금지어 감지: ‘백설’/)).toBeInTheDocument();
    expect(screen.getByLabelText(/검색 키워드/)).toHaveAttribute('aria-invalid', 'true');
    expect(screen.getByLabelText(/상품명/)).toHaveValue('버터풍미 오징어채');
  });

  it('입력 오류(400)는 details.fields의 문구를 해당 입력칸에 보인다', async () => {
    installApi({
      revision: () => ({
        status: 400,
        data: errorBody('INVALID_INPUT', '입력 값을 확인해 주세요.', {
          fields: [
            {
              field: 'totalAmount',
              reason: '전체 중량은 0보다 크고 99999999.99 이하인 숫자로 입력해 주세요.',
            },
          ],
        }),
      }),
    });
    renderDirect();
    await fillDirectForm();

    clickPreview();

    expect(
      await screen.findByText('전체 중량은 0보다 크고 99999999.99 이하인 숫자로 입력해 주세요.'),
    ).toBeInTheDocument();
    expect(screen.getByLabelText(/전체 중량/)).toHaveAttribute('aria-invalid', 'true');
    expect(screen.getByLabelText(/전체 중량/)).toHaveFocus();
    expect(screen.getByRole('button', { name: '최종 미리보기' })).not.toHaveAttribute(
      'aria-disabled',
      'true',
    );
  });

  it.each([
    ['409 PRODUCT_LISTED', 409, 'PRODUCT_LISTED', '진열 중인 상품은 수정할 수 없어요.'],
    ['403 FORBIDDEN_COMPANY', 403, 'FORBIDDEN_COMPANY', '다른 기업의 등록 건이에요.'],
    ['details 없는 400', 400, 'INVALID_INPUT', '요청 본문을 읽을 수 없어요.'],
  ])('%s는 details가 없어 화면 수준 오류로 보인다', async (_name, status, code, message) => {
    installApi({ revision: () => ({ status, data: errorBody(code, message) }) });
    renderDirect();
    await fillDirectForm();

    clickPreview();

    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent(message);
    expect(alert).toHaveTextContent('req_test');
    expect(screen.getByLabelText(/상품명/)).toHaveValue('버터풍미 오징어채');
  });

  it('수정본 저장이 실패한 뒤 다시 누르면 이미 만든 등록 건에 저장한다(등록 건을 또 만들지 않는다)', async () => {
    let failing = true;
    const server = installApi({
      revision: () =>
        failing ? { status: 500, data: errorBody('INTERNAL_ERROR', '서버 내부 오류') } : undefined,
    });
    const { container } = renderDirect();
    await fillDirectForm();
    clickPreview();
    expect(await screen.findByRole('alert')).toHaveTextContent('다시 시도해 주세요');

    failing = false;
    clickPreview();
    await waitFor(() =>
      expect(container.querySelector('[data-screen-id="SCR-020"]')).toBeInTheDocument(),
    );

    expect(writes(server).map((call) => call.url)).toEqual([
      '/product-drafts',
      `/product-drafts/${DRAFT_ID}/revisions`,
      `/product-drafts/${DRAFT_ID}/revisions`,
    ]);
  });

  it('등록 건을 찾을 수 없다(404 DRAFT_NOT_FOUND)고 하면 다음 저장에서 등록 건을 새로 만든다', async () => {
    let missing = true;
    const server = installApi({
      revision: () =>
        missing
          ? { status: 404, data: errorBody('DRAFT_NOT_FOUND', '등록 건을 찾을 수 없어요.') }
          : undefined,
    });
    const { container } = renderDirect();
    await fillDirectForm();
    clickPreview();
    expect(await screen.findByRole('alert')).toHaveTextContent('등록 건을 찾을 수 없어요.');

    missing = false;
    clickPreview();
    await waitFor(() =>
      expect(container.querySelector('[data-screen-id="SCR-020"]')).toBeInTheDocument(),
    );

    expect(writes(server).map((call) => call.url)).toEqual([
      '/product-drafts',
      `/product-drafts/${DRAFT_ID}/revisions`,
      '/product-drafts',
      `/product-drafts/${DRAFT_ID}/revisions`,
    ]);
  });

  it('등록 건 생성이 실패하면 수정본은 저장하지 않고 오류를 보인다', async () => {
    const server = installApi({
      createDraft: () => ({
        status: 400,
        data: errorBody('INVALID_ENTRY_PATH', '시작 경로가 올바르지 않아요.'),
      }),
    });
    renderDirect();
    await fillDirectForm();

    clickPreview();

    expect(await screen.findByRole('alert')).toHaveTextContent('시작 경로가 올바르지 않아요.');
    expect(writes(server).map((call) => call.url)).toEqual(['/product-drafts']);
  });

  it('새 상품 만들기를 누른 뒤 다시 최종 미리보기를 누르면 등록 건을 새로 만든다', async () => {
    const server = installApi();
    const { container } = renderDirect();
    await fillDirectForm();
    clickPreview();
    await waitFor(() =>
      expect(container.querySelector('[data-screen-id="SCR-020"]')).toBeInTheDocument(),
    );
    fireEvent.click(
      screen.getByRole('checkbox', { name: '상품 정보와 테스트 가격을 확인했어요.' }),
    );
    fireEvent.click(screen.getByRole('button', { name: '확정 및 진열 요청' }));
    fireEvent.click(await screen.findByRole('button', { name: /새 상품 만들기/ }));

    await fillDirectForm();
    clickPreview();
    await waitFor(() =>
      expect(container.querySelector('[data-screen-id="SCR-020"]')).toBeInTheDocument(),
    );

    expect(writes(server).map((call) => call.url)).toEqual([
      '/product-drafts',
      `/product-drafts/${DRAFT_ID}/revisions`,
      '/product-drafts',
      `/product-drafts/${DRAFT_ID}/revisions`,
    ]);
  });
});

describe('ROC-44 SCR-019 임시 저장(브라우저 naeil.biz.productDraft)', () => {
  it('"임시 저장"을 누르면 입력값(전체 중량 포함)을 브라우저에 담고 이미지는 담지 않는다', async () => {
    installApi();
    renderDirect();
    await fillDirectForm();

    fireEvent.click(screen.getByRole('button', { name: '임시 저장' }));

    // 1차 분석 진행 알림 영역(비어 있음)도 status라 문구로 찾는다.
    expect(screen.getByText(/^임시 저장했어요/).closest('[role="status"]')).toHaveTextContent(
      /^임시 저장했어요/,
    );
    const stored = JSON.parse(window.localStorage.getItem(PRODUCT_DRAFT_STORAGE_KEY) ?? 'null');
    expect(stored.values).toMatchObject({
      name: '버터풍미 오징어채',
      subCategoryId: '101',
      totalAmount: '600.50',
    });
    expect(JSON.stringify(stored)).not.toContain('butter_squid');
    // 탭 전환 자동 보관 키에는 상품 입력을 담지 않는다(두 보관은 따로다).
    expect(window.localStorage.getItem(CREATE_ROUTE_DRAFT_STORAGE_KEY) ?? '').not.toContain(
      '버터풍미 오징어채',
    );
  });

  it('다시 들어와 바로 만들기를 열면 임시 저장한 값을 채우고 대표 이미지는 다시 올리라고 안내한다', async () => {
    installApi();
    const first = renderDirect();
    await fillDirectForm();
    fireEvent.click(screen.getByRole('button', { name: '임시 저장' }));
    first.unmount();

    renderDirect();

    expect(screen.getByLabelText(/상품명/)).toHaveValue('버터풍미 오징어채');
    expect(screen.getByLabelText(/중분류/)).toHaveValue('10');
    expect(screen.getByLabelText(/소분류/)).toHaveValue('101');
    expect(screen.getByLabelText(/전체 중량/)).toHaveValue('600.50');
    expect(screen.getByText(/^임시 저장한 내용을 불러왔어요/)).toHaveTextContent(
      '대표 이미지는 저장되지 않아 다시 올려 주세요.',
    );
    expect(screen.queryByText('butter_squid.png')).not.toBeInTheDocument();
    // 가격 참고도 채운 소분류로 다시 조회한다.
    expect(await screen.findByText(/^가격 참고\(같은 소분류 기준\)/)).toBeInTheDocument();
  });

  it('ROC-306: 임시 저장에 대표 이미지 생성 그룹 id를 함께 담고, 다시 열면 같은 그룹 id로 접수한다', async () => {
    installApi();
    const submit = vi.fn().mockResolvedValue({
      jobId: 'job-img-1',
      type: 'image_draft',
      status: 'CREATED',
      statusUrl: '/api/v1/ai-jobs/job-img-1',
      attemptNo: 1,
      remainingRetries: 2,
    });
    const imageGenerationApi = {
      submit,
      getJob: vi
        .fn()
        .mockResolvedValue({ jobId: 'job-img-1', type: 'image_draft', status: 'RUNNING' }),
    };
    const first = renderContainer(
      <ProductCreateContainer imageGenerationApi={imageGenerationApi} />,
    );
    fireEvent.click(screen.getByRole('button', { name: '2차 · 상품 페이지 바로 만들기' }));
    await fillDirectForm();
    fireEvent.click(screen.getByRole('button', { name: '임시 저장' }));
    const stored = JSON.parse(window.localStorage.getItem(PRODUCT_DRAFT_STORAGE_KEY) ?? 'null');
    expect(stored.generationGroupId).toMatch(
      /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/,
    );
    first.unmount();

    renderContainer(<ProductCreateContainer imageGenerationApi={imageGenerationApi} />);
    fireEvent.click(screen.getByRole('button', { name: '2차 · 상품 페이지 바로 만들기' }));
    await screen.findByText(/^임시 저장한 내용을 불러왔어요/);
    fireEvent.click(screen.getByRole('button', { name: /AI로 만들기/ }));

    await waitFor(() => expect(submit).toHaveBeenCalledTimes(1));
    expect(submit.mock.calls[0][0]).toMatchObject({
      generationGroupId: stored.generationGroupId,
      name: '버터풍미 오징어채',
      categoryId: 101,
    });
  });

  it('ROC-306: 시작 방식 탭을 바꿨다 돌아와도 결과 카드와 남은 횟수가 남는다(그룹 id와 같은 범위)', async () => {
    installApi();
    const imageGenerationApi = {
      submit: vi.fn().mockResolvedValue({
        jobId: 'job-img-1',
        type: 'image_draft',
        status: 'COMPLETED',
        statusUrl: '/api/v1/ai-jobs/job-img-1',
        attemptNo: 2,
        remainingRetries: 1,
      }),
      getJob: vi.fn().mockResolvedValue({
        jobId: 'job-img-1',
        type: 'image_draft',
        status: 'COMPLETED',
        result: {
          image: { id: 'N1', url: 'https://images.example/N1.webp', mimeType: 'image/webp' },
          attemptNo: 2,
          remainingRetries: 1,
        },
      }),
    };
    renderContainer(<ProductCreateContainer imageGenerationApi={imageGenerationApi} />);
    fireEvent.click(screen.getByRole('button', { name: '2차 · 상품 페이지 바로 만들기' }));
    await fillDirectForm();
    fireEvent.click(screen.getByRole('button', { name: /AI로 만들기/ }));
    await screen.findByRole('region', { name: 'AI가 만든 대표 이미지' });

    fireEvent.click(screen.getByRole('button', { name: '1차 · 아이디어 사전 분석' }));
    fireEvent.click(await screen.findByRole('button', { name: '2차 · 상품 페이지 바로 만들기' }));

    const card = await screen.findByRole('region', { name: 'AI가 만든 대표 이미지' });
    expect(within(card).getByRole('button', { name: '다시 만들기 (남은 1회)' })).toBeVisible();
    expect(imageGenerationApi.submit).toHaveBeenCalledTimes(1);
  });

  it('탭을 떠날 때 자동 보관한 값이 있으면 임시 저장 값보다 우선한다(방금 떠난 화면이 더 나중 것)', async () => {
    installApi();
    const first = renderDirect();
    fireEvent.change(screen.getByLabelText(/상품명/), { target: { value: '임시 저장한 상품' } });
    fireEvent.click(screen.getByRole('button', { name: '임시 저장' }));
    first.unmount();

    renderDirect();
    expect(screen.getByLabelText(/상품명/)).toHaveValue('임시 저장한 상품');
    fireEvent.change(screen.getByLabelText(/상품명/), { target: { value: '탭을 떠날 때 상품' } });
    fireEvent.click(screen.getByRole('button', { name: '1차 · 아이디어 사전 분석' }));
    fireEvent.click(screen.getByRole('button', { name: '2차 · 상품 페이지 바로 만들기' }));

    expect(screen.getByLabelText(/상품명/)).toHaveValue('탭을 떠날 때 상품');
    expect(screen.queryByText(/^임시 저장한 내용을 불러왔어요/)).not.toBeInTheDocument();
  });

  it('1차 결과로 시작한 상품 작성은 새 시작이라 임시 저장 값을 쓰지 않는다(저장 값은 남는다)', async () => {
    vi.useFakeTimers();
    installApi();
    window.localStorage.setItem(
      PRODUCT_DRAFT_STORAGE_KEY,
      JSON.stringify({
        values: { ...EMPTY_PRODUCT_CREATE_VALUES, name: '임시 저장한 상품' },
        savedAt: '2026-11-03T05:32:00.000Z',
      }),
    );
    renderContainer(<ProductCreateContainer ideaAnalysisApi={completingApi()} />);
    await runAnalysis('매콤 닭가슴살 컵밥');

    fireEvent.click(screen.getByRole('button', { name: '이 정보로 상품 페이지 만들기' }));

    expect(screen.getByLabelText(/상품명/)).toHaveValue('');
    expect(screen.getByLabelText(/검색 키워드/)).toHaveValue('트러플, 짜장, 봉지라면');
    expect(window.localStorage.getItem(PRODUCT_DRAFT_STORAGE_KEY)).toContain('임시 저장한 상품');
  });

  it('새 상품 만들기를 누르면 임시 저장도 지운다(진열 요청을 마친 상품이라)', async () => {
    installApi();
    const { container } = renderDirect();
    await fillDirectForm();
    fireEvent.click(screen.getByRole('button', { name: '임시 저장' }));
    clickPreview();
    await waitFor(() =>
      expect(container.querySelector('[data-screen-id="SCR-020"]')).toBeInTheDocument(),
    );
    fireEvent.click(
      screen.getByRole('checkbox', { name: '상품 정보와 테스트 가격을 확인했어요.' }),
    );
    fireEvent.click(screen.getByRole('button', { name: '확정 및 진열 요청' }));

    fireEvent.click(await screen.findByRole('button', { name: /새 상품 만들기/ }));

    expect(window.localStorage.getItem(PRODUCT_DRAFT_STORAGE_KEY)).toBeNull();
  });

  it('브라우저 저장에 실패하면 저장 안내 대신 오류를 보인다', async () => {
    installApi();
    renderDirect();
    fireEvent.change(screen.getByLabelText(/상품명/), { target: { value: '오징어채' } });
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('QuotaExceededError');
    });
    vi.spyOn(console, 'warn').mockImplementation(() => {});

    fireEvent.click(screen.getByRole('button', { name: '임시 저장' }));

    expect(screen.queryByText(/^임시 저장했어요/)).not.toBeInTheDocument();
    expect(screen.getByRole('alert')).toHaveTextContent('임시 저장하지 못했어요');
  });
});

describe('ROC-49 SCR-020 확정 및 진열 요청(POST /product-drafts/{id}/submit)', () => {
  const SUBMIT_URL = `/product-drafts/${DRAFT_ID}/submit`;
  const AGREE = { name: '상품 정보와 테스트 가격을 확인했어요.' };

  const submits = (server: ReturnType<typeof installApi>) =>
    server.calls.filter((call) => call.method === 'POST' && call.url === SUBMIT_URL);
  const keysOf = (server: ReturnType<typeof installApi>) =>
    submits(server).map((call) => call.headers.get('Idempotency-Key'));

  /** 입력을 채워 최종 미리보기(SCR-020)까지 간다. */
  async function renderFinal() {
    const view = renderDirect();
    await fillDirectForm();
    clickPreview();
    await waitFor(() =>
      expect(view.container.querySelector('[data-screen-id="SCR-020"]')).toBeInTheDocument(),
    );
    return view;
  }

  const clickSubmit = () =>
    fireEvent.click(screen.getByRole('button', { name: /확정 및 진열 요청|요청하는 중/ }));
  const agreeAndSubmit = () => {
    fireEvent.click(screen.getByRole('checkbox', AGREE));
    clickSubmit();
  };

  it('접수(201)되면 본문 없이 Idempotency-Key(submit-uuid)로 보내고 SCR-021로 이동한다', async () => {
    const server = installApi();
    const { container } = await renderFinal();

    agreeAndSubmit();

    await waitFor(() =>
      expect(container.querySelector('[data-screen-id="SCR-021"]')).toBeInTheDocument(),
    );
    expect(screen.getByRole('heading', { name: '진열 요청을 보냈어요' })).toBeInTheDocument();
    const [call] = submits(server);
    expect(call.body).toBeUndefined();
    expect(call.headers.get('Idempotency-Key')).toMatch(/^submit-[0-9a-f-]{36}$/);
    expect(submits(server)).toHaveLength(1);
  });

  it('요청하는 동안 버튼이 막히고 중복 클릭은 한 번만 보낸다', async () => {
    const server = installApi({
      submit: () => ({ status: 201, data: SUBMITTED_BODY, delayMs: 20 }),
    });
    const { container } = await renderFinal();

    fireEvent.click(screen.getByRole('checkbox', AGREE));
    clickSubmit();
    clickSubmit();
    const busy = await screen.findByRole('button', { name: /요청하는 중/ });
    expect(busy).toHaveAttribute('aria-busy', 'true');
    clickSubmit();

    await waitFor(() =>
      expect(container.querySelector('[data-screen-id="SCR-021"]')).toBeInTheDocument(),
    );
    expect(submits(server)).toHaveLength(1);
  });

  it.each([
    ['409 REVIEW_ALREADY_PENDING', 409, '이미 심사 대기 중인 진열 요청이 있습니다.'],
    ['409 PRODUCT_LISTED', 409, '승인된 상품은 내용을 바꾸거나 다시 진열 요청할 수 없습니다.'],
    ['409 CONFLICT', 409, '요청을 처리할 수 없는 상태입니다.'],
    ['400 NO_REVISION', 400, '저장된 수정본이 없습니다. 상품 정보를 먼저 저장해 주세요.'],
    ['403 FORBIDDEN_COMPANY', 403, '다른 기업의 등록 건입니다.'],
  ])('%s면 SCR-020에 머물며 서버 문구와 요청 ID를 보인다', async (label, status, message) => {
    const code = label.split(' ')[1];
    installApi({ submit: () => ({ status, data: errorBody(code, message) }) });
    const { container } = await renderFinal();

    agreeAndSubmit();

    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent(message);
    expect(alert).toHaveTextContent('req_test');
    expect(container.querySelector('[data-screen-id="SCR-020"]')).toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: '진열 요청을 보냈어요' })).not.toBeInTheDocument();
  });

  it('400 REQUIRED_FIELD_MISSING이면 빠진 항목을 안내한다', async () => {
    installApi({
      submit: () => ({
        status: 400,
        data: errorBody('REQUIRED_FIELD_MISSING', '필수 항목이 비어 있습니다.', {
          fields: [
            { field: 'name', reason: '상품명을 입력해 주세요.' },
            { field: 'mainProductImageId', reason: '대표 이미지를 올려 주세요.' },
          ],
        }),
      }),
    });
    await renderFinal();

    agreeAndSubmit();

    expect(await screen.findByRole('alert')).toHaveTextContent(
      '필수 항목이 비어 있습니다. 빠진 항목: 상품명, 대표 이미지. ‘수정’에서 채워 주세요.',
    );
  });

  it('400 CONTENT_CHECK_FAILED면 검사 미통과 상태로 바꿔 감지 표현을 보이고 요청을 막는다', async () => {
    const server = installApi({
      submit: () => ({
        status: 400,
        data: errorBody('CONTENT_CHECK_FAILED', '최신 수정본에 금지어가 남아 있습니다.', {
          hits: [{ text: '비비고', field: 'description', start: 0, end: 3 }],
        }),
      }),
    });
    const { container } = await renderFinal();

    agreeAndSubmit();

    expect(await screen.findByText('최신 수정본 금지어 검사 미통과')).toBeInTheDocument();
    expect(screen.getByText(/‘비비고’ 감지/)).toBeInTheDocument();
    expect(screen.getByRole('alert')).toHaveTextContent(
      '검사를 통과하지 못해 진열 요청을 보낼 수 없어요.',
    );
    expect(container.querySelector('[data-screen-id="SCR-020"]')).toBeInTheDocument();
    // 미통과 상태에서는 다시 눌러도 요청을 보내지 않는다. 고친 뒤 다시 저장해야 풀린다.
    clickSubmit();
    expect(submits(server)).toHaveLength(1);
  });

  it('연결 실패면 다시 시도 문구를 보이고, 다시 누르면 같은 키로 보낸다', async () => {
    let attempt = 0;
    const server = installApi({
      submit: () => (++attempt === 1 ? 'network-error' : { status: 201, data: SUBMITTED_BODY }),
    });
    const { container } = await renderFinal();

    agreeAndSubmit();
    expect(await screen.findByRole('alert')).toHaveTextContent(
      '서버와 연결하지 못했어요. 잠시 후 다시 시도해 주세요.',
    );
    clickSubmit();

    await waitFor(() =>
      expect(container.querySelector('[data-screen-id="SCR-021"]')).toBeInTheDocument(),
    );
    const [first, second] = keysOf(server);
    expect(first).toBeTruthy();
    expect(second).toBe(first);
  });

  it('업무 오류(409)를 받은 뒤 다시 누르면 새 키로 보낸다', async () => {
    let attempt = 0;
    const server = installApi({
      submit: () =>
        ++attempt === 1
          ? { status: 409, data: errorBody('CONFLICT', '요청을 처리할 수 없는 상태입니다.') }
          : { status: 201, data: SUBMITTED_BODY },
    });
    const { container } = await renderFinal();

    agreeAndSubmit();
    await screen.findByRole('alert');
    clickSubmit();

    await waitFor(() =>
      expect(container.querySelector('[data-screen-id="SCR-021"]')).toBeInTheDocument(),
    );
    const [first, second] = keysOf(server);
    expect(second).toBeTruthy();
    expect(second).not.toBe(first);
  });

  it('500을 받은 뒤 다시 누르면 같은 키로 보내고, 409 CONFLICT는 서버 문구 뒤에 행동 안내를 보인다', async () => {
    let attempt = 0;
    const server = installApi({
      submit: () =>
        ++attempt === 1
          ? { status: 500, data: errorBody('INTERNAL_ERROR', 'NullPointerException') }
          : { status: 409, data: errorBody('CONFLICT', '요청을 처리할 수 없는 상태입니다.') },
    });
    await renderFinal();

    agreeAndSubmit();
    expect(await screen.findByRole('alert')).toHaveTextContent(
      '서버와 연결하지 못했어요. 잠시 후 다시 시도해 주세요.',
    );
    clickSubmit();

    await waitFor(() =>
      expect(screen.getByRole('alert')).toHaveTextContent(
        '요청을 처리할 수 없는 상태입니다. 반려된 내용 그대로라면 ‘수정’에서 고쳐 저장한 뒤 다시 요청해 주세요.',
      ),
    );
    const [first, second] = keysOf(server);
    expect(second).toBe(first);
  });

  it('응답을 못 받은 뒤 수정본을 새로 저장했다면 새 키로 보낸다', async () => {
    let attempt = 0;
    const server = installApi({
      submit: () => (++attempt === 1 ? 'timeout' : { status: 201, data: SUBMITTED_BODY }),
    });
    const { container } = await renderFinal();
    agreeAndSubmit();
    await screen.findByRole('alert');

    clickEdit();
    fireEvent.change(screen.getByLabelText(/상품명/), { target: { value: '버터풍미 오징어채 2' } });
    clickPreview();
    await waitFor(() =>
      expect(container.querySelector('[data-screen-id="SCR-020"]')).toBeInTheDocument(),
    );
    // 수정으로 돌아갔다 오면 이전 오류는 사라진다.
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    agreeAndSubmit();

    await waitFor(() =>
      expect(container.querySelector('[data-screen-id="SCR-021"]')).toBeInTheDocument(),
    );
    const [first, second] = keysOf(server);
    expect(second).not.toBe(first);
  });

  it('404 DRAFT_NOT_FOUND면 안내하고, 다시 저장하면 등록 건을 새로 만든다', async () => {
    let missing = true;
    const server = installApi({
      submit: () =>
        missing
          ? { status: 404, data: errorBody('DRAFT_NOT_FOUND', '등록 건을 찾을 수 없습니다.') }
          : { status: 201, data: SUBMITTED_BODY },
    });
    const { container } = await renderFinal();
    agreeAndSubmit();
    expect(await screen.findByRole('alert')).toHaveTextContent('등록 건을 찾을 수 없습니다.');

    missing = false;
    clickEdit();
    clickPreview();
    await waitFor(() =>
      expect(container.querySelector('[data-screen-id="SCR-020"]')).toBeInTheDocument(),
    );

    const creates = server.calls.filter(
      (call) => call.method === 'POST' && call.url === '/product-drafts',
    );
    expect(creates).toHaveLength(2);
  });
});

describe('ROC-42 /biz/create 1차 분석 실제 API 연동(POST /idea-analyses · GET /ai-jobs/{jobId})', () => {
  const ACCEPTED_BODY = {
    jobId: 'job-1',
    type: 'idea_analysis',
    status: 'CREATED',
    statusUrl: '/api/v1/ai-jobs/job-1',
  };
  const RUNNING_BODY = {
    jobId: 'job-1',
    type: 'idea_analysis',
    status: 'RUNNING',
    traceId: 'run-1',
  };
  const COMPLETED_BODY = {
    ...RUNNING_BODY,
    status: 'COMPLETED',
    result: MOCK_IDEA_ANALYSIS_RESULT,
  };

  async function advance(ms: number) {
    await act(async () => {
      await vi.advanceTimersByTimeAsync(ms);
    });
  }

  function agentChips() {
    return screen.getAllByRole('listitem').map((item) => item.textContent ?? '');
  }

  it('ideaAnalysisApi를 넘기지 않으면 실제 API를 부른다(목을 쓰지 않는다): 접수 → 2초마다 조회 → 완료하면 SCR-018', async () => {
    vi.useFakeTimers();
    const jobs = [RUNNING_BODY, RUNNING_BODY, COMPLETED_BODY];
    const server = installApi({
      ideaSubmit: () => ({ status: 202, data: ACCEPTED_BODY }),
      aiJob: () => ({ status: 200, data: jobs.shift() }),
    });
    const { container } = renderContainer(<ProductCreateContainer />);

    fireEvent.change(screen.getByLabelText(/상품 한 줄 소개/), {
      target: { value: '매콤 닭가슴살 컵밥' },
    });
    fireEvent.click(screen.getByRole('button', { name: '1차 분석 시작' }));
    await advance(0);

    const submit = server.calls.find((call) => call.url === '/idea-analyses');
    expect(submit).toMatchObject({ method: 'POST', body: { oneLiner: '매콤 닭가슴살 컵밥' } });
    expect(server.calls.some((call) => call.url === '/ai-jobs/job-1')).toBe(false);

    await advance(AI_JOB_POLL_INTERVAL_MS);
    expect(server.calls.filter((call) => call.url === '/ai-jobs/job-1')).toHaveLength(1);
    expect(container.querySelector('[data-screen-id="SCR-017"]')).toBeInTheDocument();
    await advance(AI_JOB_POLL_INTERVAL_MS);
    expect(container.querySelector('[data-screen-id="SCR-017"]')).toBeInTheDocument();
    await advance(AI_JOB_POLL_INTERVAL_MS);

    expect(server.calls.filter((call) => call.url === '/ai-jobs/job-1')).toHaveLength(3);
    expect(container.querySelector('[data-screen-id="SCR-018"]')).toBeInTheDocument();
    // 서버가 작업 응답에 실어 보내는 traceId(실행 ID)는 결과에 붙이지 않는다(ROC-313).
    expect(JSON.parse(window.localStorage.getItem(IDEA_ANALYSIS_STORAGE_KEY) ?? 'null')).toEqual(
      MOCK_IDEA_ANALYSIS_RESULT,
    );
    expect(window.localStorage.getItem(IDEA_JOB_STORAGE_KEY)).toBeNull();
  });

  it('분석 중에는 서버가 알려 주는 만큼만 보인다: 접수만 됐으면 모두 대기, RUNNING이면 모두 진행 중이고 완료로 바꾸지 않는다', async () => {
    vi.useFakeTimers();
    installApi({
      ideaSubmit: () => ({ status: 202, data: ACCEPTED_BODY }),
      aiJob: () => ({ status: 200, data: RUNNING_BODY }),
    });
    renderContainer(<ProductCreateContainer />);
    fireEvent.change(screen.getByLabelText(/상품 한 줄 소개/), { target: { value: '컵밥' } });
    fireEvent.click(screen.getByRole('button', { name: '1차 분석 시작' }));
    await advance(0);

    expect(agentChips().filter((text) => text.startsWith('대기'))).toHaveLength(3);

    await advance(AI_JOB_POLL_INTERVAL_MS);
    await advance(AI_JOB_POLL_INTERVAL_MS * 5);

    const chips = agentChips();
    expect(chips.filter((text) => text.startsWith('진행 중'))).toHaveLength(3);
    expect(chips.some((text) => text.startsWith('완료'))).toBe(false);
    expect(screen.getByText('보통 20초 안에 끝나요')).toBeInTheDocument();
    expect(screen.queryByText(/실행 ID/)).not.toBeInTheDocument();
  });

  it('분석 중에는 다시 시작할 수 없다(서버가 중복 요청을 막지 않는다)', async () => {
    vi.useFakeTimers();
    const server = installApi({
      ideaSubmit: () => ({ status: 202, data: ACCEPTED_BODY }),
      aiJob: () => ({ status: 200, data: RUNNING_BODY }),
    });
    renderContainer(<ProductCreateContainer />);
    fireEvent.change(screen.getByLabelText(/상품 한 줄 소개/), { target: { value: '컵밥' } });
    fireEvent.click(screen.getByRole('button', { name: '1차 분석 시작' }));
    await advance(0);

    const button = screen.getByRole('button', { name: '분석 중…' });
    expect(button).toHaveAttribute('aria-disabled', 'true');
    fireEvent.submit(screen.getByRole('form', { name: '아이디어 입력' }));
    await advance(0);

    expect(server.calls.filter((call) => call.url === '/idea-analyses')).toHaveLength(1);
  });

  it.each([
    [400, 'ONE_LINER_REQUIRED', /한 줄 소개를 입력해야/, undefined],
    [
      400,
      'INVALID_INPUT',
      /200자까지/,
      { fields: [{ field: 'oneLiner', reason: '200자 이하여야 합니다.' }] },
    ],
    [503, 'AI_UNAVAILABLE', /서버와 연결하지 못했어요/, undefined],
    [500, 'INTERNAL_ERROR', /서버에서 문제가 생겨/, undefined],
    [403, 'FORBIDDEN', /접근 권한이 없습니다/, undefined],
  ])(
    '접수 %i %s는 안내를 보이고 조회·작업 보관 없이 다시 시도할 수 있다',
    async (status, code, message, details) => {
      vi.useFakeTimers();
      const server = installApi({
        ideaSubmit: () => ({
          status,
          data: errorBody(
            code,
            code === 'FORBIDDEN' ? '접근 권한이 없습니다.' : '서버 문구',
            details,
          ),
        }),
      });
      renderContainer(<ProductCreateContainer />);
      fireEvent.change(screen.getByLabelText(/상품 한 줄 소개/), { target: { value: '컵밥' } });
      fireEvent.click(screen.getByRole('button', { name: '1차 분석 시작' }));
      await advance(0);

      expect(screen.getByText(message)).toBeInTheDocument();
      expect(screen.getByText('req_test')).toBeInTheDocument();
      expect(screen.getByRole('button', { name: '다시 시도' })).toBeEnabled();
      await advance(AI_JOB_POLL_INTERVAL_MS);
      expect(server.calls.some((call) => call.url.startsWith('/ai-jobs/'))).toBe(false);
      expect(window.localStorage.getItem(IDEA_JOB_STORAGE_KEY)).toBeNull();
    },
  );

  it('작업 FAILED는 실행 ID 없이 보이고 다시 시도·바로 만들기로 갈 수 있다(ROC-313)', async () => {
    vi.useFakeTimers();
    installApi({
      ideaSubmit: () => ({ status: 202, data: ACCEPTED_BODY }),
      aiJob: () => ({
        status: 200,
        data: {
          ...RUNNING_BODY,
          status: 'FAILED',
          error: { code: 'WAIT_EXPIRED', message: 'x', details: { traceId: 'run-failed' } },
        },
      }),
    });
    renderContainer(<ProductCreateContainer />);
    fireEvent.change(screen.getByLabelText(/상품 한 줄 소개/), { target: { value: '컵밥' } });
    fireEvent.click(screen.getByRole('button', { name: '1차 분석 시작' }));
    await advance(0);
    await advance(AI_JOB_POLL_INTERVAL_MS);

    expect(screen.getByText(/네이버 조회 결과를 제때 받지 못해/)).toBeInTheDocument();
    expect(screen.queryByText(/실행 ID/)).not.toBeInTheDocument();
    expect(screen.queryByText('run-failed')).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: '상품 페이지 바로 만들기' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: '다시 시도' })).toBeEnabled();
    expect(window.localStorage.getItem(IDEA_JOB_STORAGE_KEY)).toBeNull();
  });

  it('새로고침한 뒤에는 보관한 jobId로 접수 없이 조회를 이어 가고, 한 줄 소개를 채운 채 분석 중으로 보인다', async () => {
    vi.useFakeTimers();
    window.localStorage.setItem(
      IDEA_JOB_STORAGE_KEY,
      JSON.stringify({
        jobId: 'job-1',
        oneLiner: '이어 가는 소개',
        startedAt: '2026-11-05T01:00:00.000Z',
      }),
    );
    const jobs = [RUNNING_BODY, COMPLETED_BODY];
    const server = installApi({ aiJob: () => ({ status: 200, data: jobs.shift() }) });
    const { container } = renderContainer(<ProductCreateContainer />);
    await advance(0);

    expect(server.calls.some((call) => call.url === '/idea-analyses')).toBe(false);
    expect(server.calls.filter((call) => call.url === '/ai-jobs/job-1')).toHaveLength(1);
    expect(screen.getByLabelText(/상품 한 줄 소개/)).toHaveValue('이어 가는 소개');
    expect(screen.getByRole('button', { name: '분석 중…' })).toHaveAttribute(
      'aria-disabled',
      'true',
    );

    await advance(AI_JOB_POLL_INTERVAL_MS);

    expect(container.querySelector('[data-screen-id="SCR-018"]')).toBeInTheDocument();
    expect(window.localStorage.getItem(IDEA_JOB_STORAGE_KEY)).toBeNull();
    expect(loadIdeaAnalysis()?.oneLiner).toBe(MOCK_IDEA_ANALYSIS_RESULT.oneLiner);
  });

  it('보관한 작업이 만료돼 404면 안내를 보이고 보관을 지운 뒤 같은 소개로 다시 시도할 수 있다', async () => {
    vi.useFakeTimers();
    window.localStorage.setItem(
      IDEA_JOB_STORAGE_KEY,
      JSON.stringify({
        jobId: 'job-1',
        oneLiner: '이어 가는 소개',
        startedAt: '2026-11-05T01:00:00.000Z',
      }),
    );
    const server = installApi({
      aiJob: () => ({
        status: 404,
        data: errorBody('JOB_NOT_FOUND', '작업이 없거나 보관 기간이 지났습니다.'),
      }),
      ideaSubmit: () => ({ status: 202, data: { ...ACCEPTED_BODY, jobId: 'job-2' } }),
    });
    renderContainer(<ProductCreateContainer />);
    await advance(0);

    expect(screen.getByText(/진행 중이던 분석을 찾을 수 없어요/)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: '상품 페이지 바로 만들기' })).toBeInTheDocument();
    expect(window.localStorage.getItem(IDEA_JOB_STORAGE_KEY)).toBeNull();
    expect(screen.getByLabelText(/상품 한 줄 소개/)).toHaveValue('이어 가는 소개');

    fireEvent.click(screen.getByRole('button', { name: '다시 시도' }));
    await advance(0);

    expect(server.calls.find((call) => call.url === '/idea-analyses')).toMatchObject({
      body: { oneLiner: '이어 가는 소개' },
    });
    expect(JSON.parse(window.localStorage.getItem(IDEA_JOB_STORAGE_KEY) ?? 'null')).toMatchObject({
      jobId: 'job-2',
    });
  });

  it('다른 기업의 작업이라 403 FORBIDDEN_COMPANY면 현재 계정으로 볼 수 없다고 안내하고 보관을 지운다', async () => {
    vi.useFakeTimers();
    window.localStorage.setItem(
      IDEA_JOB_STORAGE_KEY,
      JSON.stringify({ jobId: 'job-1', oneLiner: '소개', startedAt: '2026-11-05T01:00:00.000Z' }),
    );
    installApi({
      aiJob: () => ({
        status: 403,
        data: errorBody('FORBIDDEN_COMPANY', '다른 기업의 데이터에는 접근할 수 없습니다.'),
      }),
    });
    renderContainer(<ProductCreateContainer />);
    await advance(0);

    expect(screen.getByText(/현재 계정으로 볼 수 없어요/)).toBeInTheDocument();
    expect(window.localStorage.getItem(IDEA_JOB_STORAGE_KEY)).toBeNull();
  });

  it('분석 중에 연결이 잠깐 끊겨도 화면은 분석 중으로 남고 다시 연결되면 완료까지 간다', async () => {
    vi.useFakeTimers();
    const replies: MockApiReply[] = ['network-error', { status: 200, data: COMPLETED_BODY }];
    installApi({
      ideaSubmit: () => ({ status: 202, data: ACCEPTED_BODY }),
      aiJob: () => replies.shift(),
    });
    const { container } = renderContainer(<ProductCreateContainer />);
    fireEvent.change(screen.getByLabelText(/상품 한 줄 소개/), { target: { value: '컵밥' } });
    fireEvent.click(screen.getByRole('button', { name: '1차 분석 시작' }));
    await advance(0);
    await advance(AI_JOB_POLL_INTERVAL_MS);

    expect(screen.getByRole('button', { name: '분석 중…' })).toHaveAttribute(
      'aria-disabled',
      'true',
    );
    expect(container.querySelector('[data-screen-id="SCR-017"]')).toBeInTheDocument();

    await advance(AI_JOB_POLL_INTERVAL_MS);

    expect(container.querySelector('[data-screen-id="SCR-018"]')).toBeInTheDocument();
  });

  it('분석 중에 바로 만들기 탭으로 가면 분석을 그만두고 보관을 지운다', async () => {
    vi.useFakeTimers();
    const server = installApi({
      ideaSubmit: () => ({ status: 202, data: ACCEPTED_BODY }),
      aiJob: () => ({ status: 200, data: RUNNING_BODY }),
    });
    renderContainer(<ProductCreateContainer />);
    fireEvent.change(screen.getByLabelText(/상품 한 줄 소개/), { target: { value: '컵밥' } });
    fireEvent.click(screen.getByRole('button', { name: '1차 분석 시작' }));
    await advance(0);
    expect(window.localStorage.getItem(IDEA_JOB_STORAGE_KEY)).not.toBeNull();

    fireEvent.click(screen.getByRole('button', { name: '2차 · 상품 페이지 바로 만들기' }));
    await advance(AI_JOB_POLL_INTERVAL_MS * 3);

    expect(window.localStorage.getItem(IDEA_JOB_STORAGE_KEY)).toBeNull();
    expect(server.calls.some((call) => call.url.startsWith('/ai-jobs/'))).toBe(false);
  });

  it('페이지를 떠나면 조회를 멈추되 보관은 남겨, 돌아오면 이어서 조회한다', async () => {
    vi.useFakeTimers();
    const server = installApi({
      ideaSubmit: () => ({ status: 202, data: ACCEPTED_BODY }),
      aiJob: () => ({ status: 200, data: RUNNING_BODY }),
    });
    const first = renderContainer(<ProductCreateContainer />);
    fireEvent.change(screen.getByLabelText(/상품 한 줄 소개/), { target: { value: '컵밥' } });
    fireEvent.click(screen.getByRole('button', { name: '1차 분석 시작' }));
    await advance(0);
    await advance(AI_JOB_POLL_INTERVAL_MS);
    first.unmount();
    const callsAfterLeave = server.calls.length;
    await advance(AI_JOB_POLL_INTERVAL_MS * 3);
    expect(server.calls).toHaveLength(callsAfterLeave);
    expect(window.localStorage.getItem(IDEA_JOB_STORAGE_KEY)).not.toBeNull();

    renderContainer(<ProductCreateContainer />);
    await advance(0);

    expect(server.calls).toHaveLength(callsAfterLeave + 1);
    expect(screen.getByRole('button', { name: '분석 중…' })).toHaveAttribute(
      'aria-disabled',
      'true',
    );
  });
});
