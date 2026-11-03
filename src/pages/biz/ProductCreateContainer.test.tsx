import { act, fireEvent, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { renderInRouter } from '../../test/renderInRouter';
import {
  CREATE_ROUTE_DRAFT_STORAGE_KEY,
  IDEA_ANALYSIS_STORAGE_KEY,
  IDEA_DRAFT_STORAGE_KEY,
} from './ideaAnalysisStorage';
import { MOCK_IDEA_ANALYSIS_PARTIAL, MOCK_IDEA_ANALYSIS_RESULT } from './ideaAnalysisMocks';
import type { IdeaAnalysisJob, IdeaAnalysisResult } from './ideaAnalysisTypes';
import { ProductCreateContainer } from './ProductCreateContainer';
import { AI_JOB_POLL_INTERVAL_MS, type IdeaAnalysisApi } from './useIdeaAnalysis';

let scrollTo: ReturnType<typeof vi.spyOn>;

beforeEach(() => {
  // jsdom은 scrollTo를 구현하지 않는다. 화면이 바뀔 때 맨 위로 올리는지 호출로 확인한다.
  scrollTo = vi.spyOn(window, 'scrollTo').mockImplementation(() => {});
});

afterEach(() => {
  window.localStorage.clear();
  vi.useRealTimers();
  vi.restoreAllMocks();
});

function choose(label: RegExp, value: string) {
  fireEvent.change(screen.getByLabelText(label), { target: { value } });
}

/** /biz/create는 1차(SCR-017)로 시작한다. 바로 만들기(SCR-019)는 시작 방식 탭으로 간다. */
function renderDirect() {
  const view = renderInRouter(<ProductCreateContainer />);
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
    const { container } = renderInRouter(<ProductCreateContainer ideaAnalysisApi={api} />);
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
    const { container } = renderInRouter(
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
    const { container } = renderInRouter(
      <ProductCreateContainer ideaAnalysisApi={completingApi()} />,
    );
    await runAnalysis('매콤 닭가슴살 컵밥');

    fireEvent.click(screen.getByRole('button', { name: '이 정보로 상품 페이지 만들기' }));

    expect(container.querySelector('[data-screen-id="SCR-019"]')).toBeInTheDocument();
    expect(screen.getByLabelText(/중분류/)).toHaveValue('12');
    expect(screen.getByLabelText(/소분류/)).toHaveValue('121');
    expect(screen.getByLabelText(/검색 키워드/)).toHaveValue('닭가슴살, 컵밥');
    expect(screen.getByLabelText(/테스트 가격/)).toHaveValue('');
    expect(screen.getByText(/^1차 분석 결과를 불러왔어요/)).toHaveTextContent(
      '테스트 가격을 직접 입력해 주세요.',
    );
    expect(
      screen.getByText(/^가격 참고\(같은 소분류 기준\): 100g당 중앙값 4,200원/),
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
    renderInRouter(<ProductCreateContainer ideaAnalysisApi={api} />);

    fireEvent.click(screen.getByRole('button', { name: '1차 분석 시작' }));

    expect(api.submit).not.toHaveBeenCalled();
  });

  it('임시 저장한 한 줄 소개를 다시 열면 채워 둔다', () => {
    const first = renderInRouter(<ProductCreateContainer ideaAnalysisApi={completingApi()} />);
    fireEvent.change(screen.getByLabelText(/상품 한 줄 소개/), {
      target: { value: '저당 초콜릿 그래놀라바' },
    });
    fireEvent.click(screen.getByRole('button', { name: '임시 저장' }));

    expect(screen.getByRole('status')).toHaveTextContent(/^임시 저장했어요/);
    expect(window.localStorage.getItem(IDEA_DRAFT_STORAGE_KEY)).toContain('저당 초콜릿 그래놀라바');
    first.unmount();

    renderInRouter(<ProductCreateContainer ideaAnalysisApi={completingApi()} />);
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
    renderInRouter(<ProductCreateContainer ideaAnalysisApi={completingApi()} />);
    await runAnalysis('매콤 닭가슴살 컵밥');

    fireEvent.click(screen.getByRole('button', { name: '이 정보로 상품 페이지 만들기' }));

    expect(screen.getByLabelText(/검색 키워드/)).toHaveValue('닭가슴살, 컵밥');
    expect(screen.getByText(/^1차 분석 결과를 불러왔어요/)).toHaveTextContent('매콤 닭가슴살 컵밥');
  });

  it('키워드를 다시 조회하면 바뀐 결과를 브라우저에도 저장한다', async () => {
    vi.useFakeTimers();
    renderInRouter(
      <ProductCreateContainer ideaAnalysisApi={completingApi(MOCK_IDEA_ANALYSIS_PARTIAL)} />,
    );
    await runAnalysis('매콤 닭가슴살 컵밥');

    fireEvent.click(screen.getByRole('button', { name: '이 키워드 다시 조회' }));
    await act(async () => {
      await vi.advanceTimersByTimeAsync(1000);
    });

    const stored = JSON.parse(
      window.localStorage.getItem(IDEA_ANALYSIS_STORAGE_KEY) ?? 'null',
    ) as IdeaAnalysisResult;
    expect(stored.trends.map((trend) => trend.status)).toEqual(['ok', 'ok']);
    expect(screen.queryByText(/조회 실패/)).not.toBeInTheDocument();
  });

  it('화면이 바뀌면 새 화면 제목으로 포커스를 옮기고 맨 위로 올린다', async () => {
    vi.useFakeTimers();
    const { container } = renderInRouter(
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
      screen.getByText(/^가격 참고\(같은 소분류 기준\): 100g당 중앙값 4,350원/),
    ).toBeInTheDocument();
    expect(screen.queryByText('butter_squid.png')).not.toBeInTheDocument();
  });

  it('한 줄 소개는 탭을 떠날 때 임시 저장 안내 없이 담고, 다시 열면 채운다', () => {
    const first = renderInRouter(<ProductCreateContainer ideaAnalysisApi={completingApi()} />);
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

    renderInRouter(<ProductCreateContainer ideaAnalysisApi={completingApi()} />);
    expect(screen.getByLabelText(/상품 한 줄 소개/)).toHaveValue('저당 초콜릿 그래놀라바');
  });

  it('1차 결과로 시작한 상품 작성에서 탭을 바꿨다 돌아오면 그 화면과 고친 입력이 그대로다', async () => {
    vi.useFakeTimers();
    const { container } = renderInRouter(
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
    expect(screen.getByLabelText(/소분류/)).toHaveValue('121');
    expect(screen.getByText(/^1차 분석 결과를 불러왔어요/)).toBeInTheDocument();
  });

  it('고치지 않고 두 번 왕복해도 바로 만들기·1차 경로 입력이 유지된다', async () => {
    vi.useFakeTimers();
    renderInRouter(<ProductCreateContainer ideaAnalysisApi={completingApi()} />);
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
    expect(screen.getByLabelText(/소분류/)).toHaveValue('121');
    fireEvent.click(directTab());
    expect(screen.getByLabelText(/상품명/)).toHaveValue('버터풍미 오징어채');
  });

  it('브라우저 저장에 실패해도 같은 화면 안에서는 메모리 값으로 다시 채운다', () => {
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('QuotaExceededError');
    });
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    renderInRouter(<ProductCreateContainer ideaAnalysisApi={completingApi()} />);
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
    renderInRouter(<ProductCreateContainer ideaAnalysisApi={completingApi()} />);
    fireEvent.change(screen.getByLabelText(/상품 한 줄 소개/), {
      target: { value: '저당 초콜릿 그래놀라바' },
    });

    fireEvent.click(screen.getByRole('button', { name: '임시 저장' }));

    expect(screen.queryByText(/^임시 저장했어요/)).not.toBeInTheDocument();
    expect(warn).toHaveBeenCalled();
  });
});

describe('ROC-43 SCR-019 목데이터 연결', () => {
  it('고른 소분류에 따라 가격 참고 정상·표본 부족·통계 없음을 보여 준다', () => {
    renderDirect();

    choose(/중분류/, '10');
    choose(/소분류/, '101');
    expect(
      screen.getByText(/^가격 참고\(같은 소분류 기준\): 100g당 중앙값 4,350원/),
    ).toBeInTheDocument();

    choose(/소분류/, '102');
    expect(screen.getByText(/같은 소분류 상품이 2개뿐이라/)).toBeInTheDocument();

    choose(/중분류/, '11');
    expect(
      screen.getByText('중분류·소분류를 고르면 같은 분류 상품의 가격 참고를 보여 드려요.'),
    ).toBeInTheDocument();
    choose(/소분류/, '112');
    expect(screen.getByText(/아직 가격 참고 정보가 없어요/)).toBeInTheDocument();
  });
});

describe('ROC-45 대표 이미지 목 업로드', () => {
  it('파일을 고르면 올리는 중을 거쳐 올린 이미지로 바뀌고 미리보기에 보인다', async () => {
    const createObjectURL = vi.fn(() => 'blob:mock-preview');
    const revokeObjectURL = vi.fn();
    Object.assign(URL, { createObjectURL, revokeObjectURL });
    renderDirect();

    const file = new File(['png'], 'butter_squid.png', { type: 'image/png' });
    fireEvent.change(screen.getByLabelText('대표 이미지 파일'), { target: { files: [file] } });

    expect(screen.getByText(/올리는 중이에요/)).toBeInTheDocument();
    await waitFor(() => expect(screen.queryByText(/올리는 중이에요/)).not.toBeInTheDocument());
    expect(screen.getByText('butter_squid.png')).toBeInTheDocument();
    expect(
      within(screen.getByRole('region', { name: /미리보기/ })).getByRole('img'),
    ).toHaveAttribute('src', 'blob:mock-preview');

    fireEvent.click(screen.getByRole('button', { name: '제거' }));
    expect(revokeObjectURL).toHaveBeenCalledWith('blob:mock-preview');
  });
});

describe('ROC-174 /biz/create 단계 흐름(SCR-019 → 020 → 수정 → 019)', () => {
  it('최종 미리보기로 갔다가 수정으로 돌아오면 입력값과 대표 이미지가 그대로다', async () => {
    Object.assign(URL, { createObjectURL: vi.fn(() => 'blob:flow'), revokeObjectURL: vi.fn() });
    const { container } = renderDirect();

    choose(/중분류/, '10');
    choose(/소분류/, '101');
    fireEvent.change(screen.getByLabelText(/상품명/), { target: { value: '버터풍미 오징어채' } });
    fireEvent.change(screen.getByLabelText(/테스트 가격/), { target: { value: '4900' } });
    fireEvent.change(screen.getByLabelText(/용량/), { target: { value: '200g · 1개' } });
    fireEvent.change(screen.getByLabelText(/전체 중량/), { target: { value: '200' } });
    fireEvent.change(screen.getByLabelText(/핵심 특징/), { target: { value: '버터 풍미' } });
    fireEvent.change(screen.getByRole('textbox', { name: '상품 상세 설명' }), {
      target: { value: '고소한 오징어채.' },
    });
    const file = new File(['png'], 'butter_squid.png', { type: 'image/png' });
    fireEvent.change(screen.getByLabelText('대표 이미지 파일'), { target: { files: [file] } });
    await waitFor(() => expect(screen.queryByText(/올리는 중이에요/)).not.toBeInTheDocument());

    fireEvent.click(screen.getByRole('button', { name: '최종 미리보기' }));
    expect(container.querySelector('[data-screen-id="SCR-020"]')).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: '등록 전 마지막으로 확인해 주세요' })).toHaveFocus();

    fireEvent.click(screen.getByRole('button', { name: '수정' }));
    expect(container.querySelector('[data-screen-id="SCR-019"]')).toBeInTheDocument();
    expect(screen.getByLabelText(/상품명/)).toHaveValue('버터풍미 오징어채');
    expect(screen.getByLabelText(/소분류/)).toHaveValue('101');
    expect(screen.getByText('butter_squid.png')).toBeInTheDocument();
  });
});
