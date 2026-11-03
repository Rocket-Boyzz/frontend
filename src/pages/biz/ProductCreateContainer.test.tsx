import { act, fireEvent, screen, waitFor, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { renderInRouter } from '../../test/renderInRouter';
import { IDEA_ANALYSIS_STORAGE_KEY, IDEA_DRAFT_STORAGE_KEY } from './ideaAnalysisStorage';
import { MOCK_IDEA_ANALYSIS_RESULT } from './ideaAnalysisMocks';
import type { IdeaAnalysisJob } from './ideaAnalysisTypes';
import { ProductCreateContainer } from './ProductCreateContainer';
import { AI_JOB_POLL_INTERVAL_MS, type IdeaAnalysisApi } from './useIdeaAnalysis';

afterEach(() => {
  window.localStorage.clear();
  vi.useRealTimers();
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
function completingApi(): IdeaAnalysisApi {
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
      result: MOCK_IDEA_ANALYSIS_RESULT,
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
    expect(screen.getByText(/^가격 참고\(같은 소분류 기준\): 평균 4,200원/)).toBeInTheDocument();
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

describe('ROC-43 SCR-019 목데이터 연결', () => {
  it('고른 소분류에 따라 가격 참고 정상·표본 부족·통계 없음을 보여 준다', () => {
    renderDirect();

    choose(/중분류/, '10');
    choose(/소분류/, '101');
    expect(screen.getByText(/^가격 참고\(같은 소분류 기준\): 평균 4,350원/)).toBeInTheDocument();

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
