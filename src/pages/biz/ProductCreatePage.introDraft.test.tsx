import { act, fireEvent, screen, waitFor, within } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { ApiError } from '../../api/apiError';
import { renderInRouter } from '../../test/renderInRouter';
import type { IntroDraftJob } from './introDraftTypes';
import { PRODUCT_CREATE_MESSAGES } from './productCreateForm';
import { ProductCreatePage, type ProductCreatePageProps } from './ProductCreatePage';
import type { CategoryItem } from './productCreateTypes';
import type { IntroDraftApi } from './useIntroDraft';

const CATEGORIES: CategoryItem[] = [
  {
    id: 1,
    parentCategoryId: null,
    depth: 1,
    name: '식품',
    isOpen: true,
    sortOrder: 1,
    naverCategoryCode: '50000xxx',
    amountUnit: 'g',
  },
  {
    id: 10,
    parentCategoryId: 1,
    depth: 2,
    name: '과자/떡/베이커리',
    isOpen: true,
    sortOrder: 1,
    naverCategoryCode: '50000xxx',
    amountUnit: 'g',
  },
  {
    id: 101,
    parentCategoryId: 10,
    depth: 3,
    name: '스낵',
    isOpen: true,
    sortOrder: 1,
    naverCategoryCode: '50000xxx',
    amountUnit: 'g',
  },
];

const FILLED_VALUES = {
  name: '버터풍미 오징어채',
  midCategoryId: '10',
  subCategoryId: '101',
  price: '4,900',
  keywords: '오징어채, 버터',
  unitLabel: '200g · 1개',
  totalAmount: '200',
  keyFeatures: '버터 풍미 / 부드러운 식감',
  description: '',
};

const DRAFT = '고소한 버터풍미로 더욱 맛있는 부드러운 오징어채.';

const ACCEPTED_DONE = {
  jobId: 'job-9',
  type: 'intro_draft',
  status: 'COMPLETED',
  statusUrl: '/api/v1/ai-jobs/job-9',
} as const;

function completedJob(partial: Partial<NonNullable<IntroDraftJob['result']>> = {}): IntroDraftJob {
  return {
    jobId: 'job-9',
    type: 'intro_draft',
    status: 'COMPLETED',
    traceId: 'run-demo02',
    result: {
      attempts: 1,
      description: DRAFT,
      productCheck: { result: 'pass', hits: [] },
      unknownNumbers: [],
      ...partial,
    },
  };
}

function failedJob(): IntroDraftJob {
  return {
    jobId: 'job-9',
    type: 'intro_draft',
    status: 'FAILED',
    traceId: 'run-demo03',
    error: { code: 'AI_UNAVAILABLE', message: 'LLM 응답 오류로 3번 시도 모두 실패했습니다.' },
  };
}

function apiWith(...jobs: IntroDraftJob[]): IntroDraftApi {
  const getJob = vi.fn<IntroDraftApi['getJob']>();
  jobs.forEach((job) => getJob.mockResolvedValueOnce(job));
  return { submit: vi.fn().mockResolvedValue(ACCEPTED_DONE), getJob };
}

function renderPage(introDraftApi: IntroDraftApi, props: Partial<ProductCreatePageProps> = {}) {
  return renderInRouter(
    <ProductCreatePage
      categories={CATEGORIES}
      priceReference={{ status: 'idle' }}
      initialValues={FILLED_VALUES}
      introDraftApi={introDraftApi}
      {...props}
    />,
  );
}

const DRAFT_BUTTON = /설명 초안 만들기|초안 만드는 중/;

function clickDraftButton() {
  fireEvent.click(screen.getByRole('button', { name: DRAFT_BUTTON }));
}

function descriptionInput() {
  return screen.getByRole('textbox', { name: /상품 상세 설명/ });
}

function previewCard() {
  return screen.getByRole('region', { name: /미리보기/ });
}

function agentPanel() {
  return screen.getByRole('region', { name: '2차 · 설명 초안 에이전트' });
}

describe('ROC-262 SCR-019 "✧ 설명 초안 만들기" 연동', () => {
  it('처음에는 에이전트 카드가 "대기"이고, 입력한 값(소분류 id·정수 가격·키워드)으로 접수한다', async () => {
    const api = apiWith(completedJob());
    renderPage(api, { initialValues: { ...FILLED_VALUES, description: '직접 쓴 설명' } });

    const panel = agentPanel();
    expect(within(panel).getByText('대기')).toBeInTheDocument();
    expect(within(panel).getByText('설명 초안 에이전트')).toBeInTheDocument();

    clickDraftButton();
    await waitFor(() => expect(api.submit).toHaveBeenCalledTimes(1));
    expect(api.submit).toHaveBeenCalledWith({
      name: '버터풍미 오징어채',
      categoryId: 101,
      price: 4900,
      unitLabel: '200g · 1개',
      keyFeatures: '버터 풍미 / 부드러운 식감',
      description: '직접 쓴 설명',
      keywords: ['오징어채', '버터'],
      totalAmount: 200,
    });
  });

  it('ROC-262: 에이전트 카드는 모바일(Figma 53:1312에 없음)에서 상태와 관계없이 숨기고, 실패해도 버튼으로 다시 시도한다', async () => {
    const api = apiWith(failedJob(), completedJob());
    renderPage(api);
    expect(agentPanel()).toHaveClass('max-xl:hidden');

    clickDraftButton();
    await screen.findByRole('alert');
    expect(agentPanel()).toHaveClass('max-xl:hidden');

    // 모바일에서는 카드의 "다시 시도" 대신 상세 설명 위 버튼으로 다시 시도한다.
    expect(screen.getByRole('button', { name: /설명 초안 만들기/ })).toBeEnabled();
    clickDraftButton();
    await waitFor(() => expect(api.submit).toHaveBeenCalledTimes(2));
  });

  it('필수 5칸이 비면 요청하지 않고 해당 칸에 안내를 보이며, 값을 고치면 그 칸 안내가 사라진다', () => {
    const api = apiWith();
    renderPage(api, {
      initialValues: {
        ...FILLED_VALUES,
        name: '',
        subCategoryId: '',
        price: '50',
        unitLabel: '  ',
        keyFeatures: '',
      },
    });

    clickDraftButton();

    expect(api.submit).not.toHaveBeenCalled();
    expect(screen.getByText(PRODUCT_CREATE_MESSAGES.name)).toBeInTheDocument();
    expect(screen.getByText(PRODUCT_CREATE_MESSAGES.subCategoryId)).toBeInTheDocument();
    expect(screen.getByText(PRODUCT_CREATE_MESSAGES.price)).toBeInTheDocument();
    expect(screen.getByText(PRODUCT_CREATE_MESSAGES.unitLabel)).toBeInTheDocument();
    expect(screen.getByText(PRODUCT_CREATE_MESSAGES.keyFeatures)).toBeInTheDocument();
    // 상세 설명은 초안이 채우는 칸이라 비어 있어도 안내하지 않는다. 진열 요청 요약 안내도 섞이지 않는다.
    expect(screen.queryByText(PRODUCT_CREATE_MESSAGES.description)).not.toBeInTheDocument();
    expect(screen.queryByText(/진열 요청 전에 확인해 주세요/)).not.toBeInTheDocument();
    // 요청하지 않았으므로 에이전트 카드는 대기 그대로다.
    expect(within(agentPanel()).getByText('대기')).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText(/상품명/), { target: { value: '오징어채' } });
    expect(screen.queryByText(PRODUCT_CREATE_MESSAGES.name)).not.toBeInTheDocument();
    expect(screen.getByText(PRODUCT_CREATE_MESSAGES.keyFeatures)).toBeInTheDocument();
  });

  it('서버가 입력 오류(400 REQUIRED_FIELD_MISSING)로 거절하면 서버 문구를 해당 칸에 보이고 입력은 그대로 둔다', async () => {
    const api = apiWith();
    vi.mocked(api.submit).mockRejectedValue(
      new ApiError({
        status: 400,
        code: 'REQUIRED_FIELD_MISSING',
        message: '필수 값이 비어 있습니다.',
        details: { fields: [{ field: 'keyFeatures', reason: '서버: 핵심 특징을 입력해 주세요.' }] },
      }),
    );
    renderPage(api);

    clickDraftButton();

    expect(await screen.findByText('서버: 핵심 특징을 입력해 주세요.')).toBeInTheDocument();
    expect(screen.getByLabelText(/상품명/)).toHaveValue('버터풍미 오징어채');
    expect(within(agentPanel()).getByText('대기')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: DRAFT_BUTTON })).toBeEnabled();
  });

  it('진행 중에는 버튼을 막고 진행 상태를 보이며, 중복 클릭해도 한 번만 접수한다', async () => {
    let finish: (job: IntroDraftJob) => void = () => {};
    const api = apiWith();
    vi.mocked(api.getJob).mockReturnValue(
      new Promise<IntroDraftJob>((resolve) => {
        finish = resolve;
      }),
    );
    renderPage(api);

    clickDraftButton();
    clickDraftButton();

    const button = await screen.findByRole('button', { name: '초안 만드는 중…' });
    expect(button).toBeDisabled();
    expect(within(agentPanel()).getByText('진행 중')).toBeInTheDocument();
    expect(within(agentPanel()).getByText('소개문 초안 작성 중 · 금지어 검사 대기')).toBeVisible();
    expect(screen.getByText(/설명 초안을 쓰고 있어요/)).toBeInTheDocument();
    expect(descriptionInput()).toHaveAttribute('placeholder', '초안을 쓰는 중…');
    expect(api.submit).toHaveBeenCalledTimes(1);

    await act(async () => finish(completedJob()));
    expect(await screen.findByRole('button', { name: /설명 초안 만들기/ })).toBeEnabled();
  });

  it('완료하면 비어 있던 상세 설명 칸을 바로 채우고 미리보기에도 반영하며 검사 통과·실행 ID를 보인다', async () => {
    renderPage(apiWith(completedJob()));

    clickDraftButton();

    await waitFor(() => expect(descriptionInput()).toHaveValue(DRAFT));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(within(previewCard()).getByText(DRAFT)).toBeInTheDocument();
    expect(
      screen.getByText(
        '초안 금지어 검사 통과 · 실행 ID run-demo02 · 생성된 초안의 사실과 표현을 확인하고 고쳐 주세요.',
      ),
    ).toBeInTheDocument();
    expect(within(agentPanel()).getByText('완료')).toBeInTheDocument();
    expect(within(agentPanel()).getByText(/소개문 초안 작성 · 금지어 검사 통과/)).toBeVisible();
  });

  it('이미 쓴 글이 있으면 바꿀지 묻고, 그대로 두면 쓴 글이 남고 검사 안내도 보이지 않는다', async () => {
    renderPage(apiWith(completedJob()), {
      initialValues: { ...FILLED_VALUES, description: '내가 쓴 설명입니다.' },
    });

    clickDraftButton();

    const dialog = await screen.findByRole('dialog', { name: '쓴 내용을 초안으로 바꿀까요?' });
    expect(descriptionInput()).toHaveValue('내가 쓴 설명입니다.');
    fireEvent.click(within(dialog).getByRole('button', { name: '그대로 두기' }));

    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    expect(descriptionInput()).toHaveValue('내가 쓴 설명입니다.');
    expect(screen.queryByText(/초안 금지어 검사 통과/)).not.toBeInTheDocument();
  });

  it('이미 쓴 글이 있어도 확인하면 초안으로 바뀌고 미리보기에 반영된다', async () => {
    renderPage(apiWith(completedJob()), {
      initialValues: { ...FILLED_VALUES, description: '내가 쓴 설명입니다.' },
    });

    clickDraftButton();
    const dialog = await screen.findByRole('dialog', { name: '쓴 내용을 초안으로 바꿀까요?' });
    fireEvent.click(within(dialog).getByRole('button', { name: '초안으로 바꾸기' }));

    await waitFor(() => expect(descriptionInput()).toHaveValue(DRAFT));
    expect(within(previewCard()).getByText(DRAFT)).toBeInTheDocument();
    expect(screen.getByText(/초안 금지어 검사 통과/)).toBeInTheDocument();
  });

  it('기다리는 사이 쓴 글이 있으면 초안이 와도 바로 덮어쓰지 않고 묻는다', async () => {
    let finish: (job: IntroDraftJob) => void = () => {};
    const api = apiWith();
    vi.mocked(api.getJob).mockReturnValue(
      new Promise<IntroDraftJob>((resolve) => {
        finish = resolve;
      }),
    );
    renderPage(api);

    clickDraftButton();
    await screen.findByRole('button', { name: '초안 만드는 중…' });
    fireEvent.change(descriptionInput(), { target: { value: '기다리다 쓴 글' } });
    await act(async () => finish(completedJob()));

    await screen.findByRole('dialog', { name: '쓴 내용을 초안으로 바꿀까요?' });
    expect(descriptionInput()).toHaveValue('기다리다 쓴 글');
  });

  it('ROC-262: 초안을 기다리는 사이 다른 칸을 고쳐도 초안이 도착하면 고친 값이 유지되고 컨테이너에도 최신 값이 간다', async () => {
    let finish: (job: IntroDraftJob) => void = () => {};
    const api = apiWith();
    vi.mocked(api.getJob).mockReturnValue(
      new Promise<IntroDraftJob>((resolve) => {
        finish = resolve;
      }),
    );
    const onValuesChange = vi.fn();
    renderPage(api, { onValuesChange });

    clickDraftButton();
    await screen.findByRole('button', { name: '초안 만드는 중…' });
    fireEvent.change(screen.getByLabelText(/상품명/), { target: { value: '고친 상품명' } });
    await act(async () => finish(completedJob()));

    await waitFor(() => expect(descriptionInput()).toHaveValue(DRAFT));
    expect(screen.getByLabelText(/상품명/)).toHaveValue('고친 상품명');
    expect(onValuesChange).toHaveBeenLastCalledWith(
      expect.objectContaining({ name: '고친 상품명', description: DRAFT }),
    );
  });

  it('검사에 걸리면 초안은 채우되 걸린 표현과 수정 경고를 보이고 검사 통과로 표시하지 않는다', async () => {
    renderPage(
      apiWith(
        completedJob({
          productCheck: {
            result: 'fail',
            hits: [
              { type: 'brand', text: '농심' },
              { type: 'brand', text: '농심' },
              { type: 'profanity', text: '쓰레기' },
            ],
          },
        }),
      ),
    );

    clickDraftButton();

    await waitFor(() => expect(descriptionInput()).toHaveValue(DRAFT));
    expect(
      screen.getByText(
        /초안에 수정이 필요한 표현이 있어요: ‘농심’\(브랜드명·상표\), ‘쓰레기’\(욕설\)/,
      ),
    ).toBeInTheDocument();
    expect(screen.getByText(/고친 뒤 최종 미리보기에서 다시 검사합니다/)).toBeInTheDocument();
    expect(screen.queryByText(/금지어 검사 통과/)).not.toBeInTheDocument();
    expect(within(agentPanel()).getByText(/수정할 표현이 나왔어요/)).toBeInTheDocument();
  });

  it('입력하지 않은 숫자(unknownNumbers)가 있으면 확인 안내를 보인다', async () => {
    renderPage(apiWith(completedJob({ unknownNumbers: ['90%', '3개'] })));

    clickDraftButton();

    expect(
      await screen.findByText(/입력하지 않은 숫자가 초안에 있어요: ‘90%’, ‘3개’/),
    ).toBeInTheDocument();
  });

  it('직접 고치면 채운 초안의 검사 결과 안내는 더 보이지 않는다', async () => {
    renderPage(apiWith(completedJob({ unknownNumbers: ['90%'] })));
    clickDraftButton();
    await screen.findByText(/초안 금지어 검사 통과/);

    fireEvent.change(descriptionInput(), { target: { value: `${DRAFT} 고쳤어요.` } });

    expect(screen.queryByText(/초안 금지어 검사 통과/)).not.toBeInTheDocument();
    expect(screen.queryByText(/입력하지 않은 숫자가 초안에 있어요/)).not.toBeInTheDocument();
  });

  it('작업이 실패하면 화면은 멈추지 않고 실행 ID·직접 작성 안내를 보이며, 다시 시도하면 초안을 채운다', async () => {
    const api = apiWith(failedJob(), completedJob());
    renderPage(api);

    clickDraftButton();

    expect(
      await screen.findByText(
        '설명 초안을 만들지 못했어요. 상세 설명을 직접 작성해 주세요. 입력한 상품 정보는 그대로 남아 있어요.',
      ),
    ).toBeInTheDocument();
    // 에이전트 카드가 없는 모바일(53:1312)에서도 서버 문구와 실행 ID를 안내 상자에서 볼 수 있다(데스크톱은 CSS로 숨긴다).
    const alert = screen.getByRole('alert');
    expect(alert).toHaveTextContent('LLM 응답 오류로 3번 시도 모두 실패했습니다.');
    expect(alert).toHaveTextContent('실행 ID run-demo03');
    expect(within(alert).getByText(/실행 ID run-demo03/)).toHaveClass('xl:hidden');
    const panel = agentPanel();
    expect(within(panel).getByText('오류')).toBeInTheDocument();
    expect(
      within(panel).getByText(
        '소개문 초안을 만들지 못했어요. LLM 응답 오류로 3번 시도 모두 실패했습니다. · 실행 ID run-demo03',
      ),
    ).toBeInTheDocument();
    expect(descriptionInput()).toHaveAttribute(
      'placeholder',
      '직접 작성하거나, 잠시 뒤 설명 초안을 다시 만들어 보세요.',
    );
    // 입력한 상품 정보와 직접 작성하는 길이 그대로 열려 있다.
    expect(screen.getByLabelText(/상품명/)).toHaveValue('버터풍미 오징어채');
    fireEvent.change(descriptionInput(), { target: { value: '직접 쓴 설명' } });
    expect(descriptionInput()).toHaveValue('직접 쓴 설명');

    fireEvent.click(within(panel).getByRole('button', { name: '다시 시도' }));
    expect(api.submit).toHaveBeenCalledTimes(2);
    const dialog = await screen.findByRole('dialog', { name: '쓴 내용을 초안으로 바꿀까요?' });
    fireEvent.click(within(dialog).getByRole('button', { name: '초안으로 바꾸기' }));

    await waitFor(() => expect(descriptionInput()).toHaveValue(DRAFT));
    expect(
      screen.queryByText(/설명 초안을 만들지 못했어요. 상세 설명을 직접 작성해 주세요/),
    ).not.toBeInTheDocument();
  });

  it('접수 단계의 503 AI_UNAVAILABLE은 서버 문구와 다시 시도·직접 작성 안내를 보인다', async () => {
    const api = apiWith();
    vi.mocked(api.submit).mockRejectedValue(
      new ApiError({
        status: 503,
        code: 'AI_UNAVAILABLE',
        message: 'AI 서버에 연결하지 못했습니다.',
        requestId: 'req_1',
      }),
    );
    renderPage(api);

    clickDraftButton();

    expect(
      await screen.findByText('소개문 초안을 만들지 못했어요. AI 서버에 연결하지 못했습니다.'),
    ).toBeInTheDocument();
    expect(screen.getByText(/상세 설명을 직접 작성해 주세요/)).toBeInTheDocument();
    expect(within(agentPanel()).getByRole('button', { name: '다시 시도' })).toBeEnabled();
  });
});

// TC 시나리오 없음: ROC-292 — AI 설명 초안이 500자를 넘게 채워져도 초과 표시와 임시 저장·최종 미리보기 막기가 같게 동작한다(ADR-068)
describe('ROC-292 AI 설명 초안이 500자를 넘게 채워진 경우', () => {
  it('초안을 채운 직후 초과를 표시하고 진행 버튼을 막으며, 500자 이내로 줄이면 풀린다', async () => {
    const longDraft = '고소한 버터풍미 오징어채. '.repeat(40);
    renderPage(apiWith(completedJob({ description: longDraft })));

    clickDraftButton();

    await waitFor(() => expect(descriptionInput()).toHaveValue(longDraft));
    expect(descriptionInput()).toHaveAttribute('aria-invalid', 'true');
    expect(screen.getByText('상품 상세 설명은 500자 이내로 입력해 주세요.')).toBeInTheDocument();
    expect(screen.getByText(/^\d{3,4}\/500자$/)).toBeInTheDocument();
    const save = screen.getByRole('button', { name: '임시 저장' });
    const preview = screen.getByRole('button', { name: '최종 미리보기' });
    expect(save).toHaveAttribute('aria-disabled', 'true');
    expect(preview).toHaveAttribute('aria-disabled', 'true');

    fireEvent.change(descriptionInput(), { target: { value: '짧게 줄인 설명입니다.' } });

    expect(descriptionInput()).not.toHaveAttribute('aria-invalid');
    expect(save).not.toHaveAttribute('aria-disabled', 'true');
    expect(preview).not.toHaveAttribute('aria-disabled', 'true');
  });
});
