import { act, fireEvent, screen, waitFor, within } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { ApiError } from '../../api/apiError';
import { renderInRouter } from '../../test/renderInRouter';
import { MOCK_CATEGORIES } from './productCreateMocks';
import { EMPTY_PRODUCT_CREATE_VALUES, type ProductCreateValues } from './productCreateForm';
import { ProductCreatePage } from './ProductCreatePage';
import { type ImageGenerationApi, useImageGeneration } from './useImageGeneration';
import { type UploadProductImage, useProductImageUpload } from './useProductImageUpload';

const GROUP_ID = '3f2b6c1e-0000-4000-8000-000000000001';
const GENERATED_URL = 'https://images.example/product-images/N1.webp';

const VALUES: ProductCreateValues = {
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

const ACCEPTED = {
  jobId: 'job-img-1',
  type: 'image_draft',
  status: 'COMPLETED',
  statusUrl: '/api/v1/ai-jobs/job-img-1',
  attemptNo: 1,
  remainingRetries: 2,
} as const;

const COMPLETED_JOB = {
  jobId: 'job-img-1',
  type: 'image_draft',
  status: 'COMPLETED',
  result: {
    image: { id: 'N1', url: GENERATED_URL, mimeType: 'image/webp' },
    attemptNo: 1,
    remainingRetries: 2,
  },
} as const;

function apiWith(overrides: Partial<ImageGenerationApi> = {}): ImageGenerationApi {
  return {
    submit: vi.fn().mockResolvedValue(ACCEPTED),
    getJob: vi.fn().mockResolvedValue(COMPLETED_JOB),
    ...overrides,
  };
}

function Page({
  api,
  values = VALUES,
  onValuesChange,
  upload = vi.fn(),
}: {
  api: ImageGenerationApi;
  values?: ProductCreateValues;
  onValuesChange?: (values: ProductCreateValues) => void;
  upload?: UploadProductImage;
}) {
  const image = useProductImageUpload(upload);
  const imageGeneration = useImageGeneration(api);
  return (
    <ProductCreatePage
      categories={MOCK_CATEGORIES.items}
      priceReference={{ status: 'idle' }}
      initialValues={values}
      onValuesChange={onValuesChange}
      image={image.state}
      onSelectImage={(file) => void image.select(file)}
      onRemoveImage={image.remove}
      imageGeneration={imageGeneration}
      generationGroupId={GROUP_ID}
      onApplyGeneratedImage={image.applyGenerated}
    />
  );
}

function imageSection() {
  return screen.getByRole('region', { name: '대표 이미지' });
}

function clickGenerate() {
  fireEvent.click(within(imageSection()).getByRole('button', { name: /AI로 만들기/ }));
}

describe('ROC-306 대표 이미지 AI 생성 영역', () => {
  it('imageGenerationApi가 없으면 버튼 줄 없이 파일 상자만 그린다', () => {
    renderInRouter(
      <ProductCreatePage
        categories={MOCK_CATEGORIES.items}
        priceReference={{ status: 'idle' }}
        initialValues={VALUES}
      />,
    );

    expect(screen.queryByRole('button', { name: /AI로 만들기/ })).toBeNull();
    expect(screen.getByRole('button', { name: /대표 이미지를 끌어 놓거나/ })).toBeVisible();
  });

  it('입력한 값(소분류 id·키워드)과 그룹 id로 접수하고, 가격·용량은 보내지 않는다', async () => {
    const api = apiWith();
    renderInRouter(<Page api={api} />);

    clickGenerate();

    await waitFor(() => expect(api.submit).toHaveBeenCalledTimes(1));
    expect(api.submit).toHaveBeenCalledWith({
      generationGroupId: GROUP_ID,
      name: '버터풍미 오징어채',
      categoryId: 101,
      keyFeatures: '버터 풍미 / 부드러운 식감',
      keywords: ['오징어채', '버터'],
    });
  });

  it('"사진 올리기"는 파일 선택창을 연다', () => {
    renderInRouter(<Page api={apiWith()} />);
    const input = screen.getByLabelText('대표 이미지 파일');
    const click = vi.spyOn(input as HTMLInputElement, 'click');

    fireEvent.click(within(imageSection()).getByRole('button', { name: '사진 올리기' }));

    expect(click).toHaveBeenCalled();
  });

  it('결과 카드가 뜨면 파일 상자를 숨기고, 적용하면 카드를 닫고 파일 줄에 "AI로 만든 이미지"를 보인다', async () => {
    renderInRouter(<Page api={apiWith()} />);
    clickGenerate();
    const card = await screen.findByRole('region', { name: 'AI가 만든 대표 이미지' });
    expect(screen.queryByRole('button', { name: /대표 이미지를 끌어 놓거나/ })).toBeNull();

    fireEvent.click(within(card).getByRole('button', { name: '적용' }));

    expect(screen.queryByRole('region', { name: 'AI가 만든 대표 이미지' })).toBeNull();
    const section = within(imageSection());
    expect(section.getByText('AI로 만든 대표 이미지')).toBeVisible();
    expect(section.getByText('AI로 만든 이미지')).toBeVisible();
    // 안내와 두 버튼은 그대로이고, 포커스는 파일 줄의 "변경"으로 옮겨진다.
    expect(section.getByText(/로 대표 이미지를 만듭니다\./)).toBeVisible();
    expect(section.getByRole('button', { name: '변경' })).toHaveFocus();
  });

  describe('결과 카드가 떠 있을 때 사진 올리기', () => {
    function pickFile(file: File) {
      fireEvent.change(screen.getByLabelText('대표 이미지 파일'), { target: { files: [file] } });
    }

    async function showCard(upload?: UploadProductImage) {
      const api = apiWith();
      renderInRouter(<Page api={api} upload={upload} />);
      clickGenerate();
      await screen.findByRole('region', { name: 'AI가 만든 대표 이미지' });
      return api;
    }

    it('파일을 올리기 시작하면 결과 카드를 닫고 파일 줄에 올리는 중을 보인다(생성 기록은 유지)', async () => {
      const upload = vi.fn(() => new Promise<never>(() => {}));
      const api = await showCard(upload);

      pickFile(new File(['png'], 'mine.png', { type: 'image/png' }));

      expect(screen.queryByRole('region', { name: 'AI가 만든 대표 이미지' })).toBeNull();
      const section = within(imageSection());
      expect(section.getByText('mine.png')).toBeVisible();
      expect(section.getByText(/올리는 중이에요/)).toBeVisible();
      // 후보만 치웠다: 같은 입력으로는 다시 만들 수 없고(마지막 완료 생성 유지) 요청은 늘지 않는다.
      clickGenerate();
      await act(async () => {});
      expect(api.submit).toHaveBeenCalledTimes(1);
      expect(
        await within(imageSection()).findByText('입력을 바꾸면 다시 만들 수 있습니다.'),
      ).toBeVisible();
    });

    it('업로드가 실패해도 파일 상자와 오류가 보인다', async () => {
      const upload = vi.fn().mockRejectedValue(new Error('network'));
      await showCard(upload);

      pickFile(new File(['png'], 'mine.png', { type: 'image/png' }));

      // 실패하면 끌어 놓기 상자가 오류 모양으로 돌아와 오류와 다시 고를 길을 보인다.
      expect(await screen.findByText('이미지를 올리지 못했어요')).toBeVisible();
      expect(screen.queryByRole('region', { name: 'AI가 만든 대표 이미지' })).toBeNull();
    });

    it('형식이 맞지 않는 파일은 올리지 않으므로 결과 카드를 남기고 오류 문구를 보인다', async () => {
      const upload = vi.fn();
      await showCard(upload);

      pickFile(new File(['gif'], 'mine.gif', { type: 'image/gif' }));

      expect(screen.getByRole('region', { name: 'AI가 만든 대표 이미지' })).toBeVisible();
      expect(upload).not.toHaveBeenCalled();
      // 화면 읽기 프로그램용(sr-only) 알림 말고 눈에 보이는 문구가 있어야 한다.
      const messages = within(imageSection()).getAllByText(/이미지만 올릴 수 있어요/);
      expect(messages.some((element) => !element.classList.contains('sr-only'))).toBe(true);
    });
  });

  it('생성 중에는 두 버튼이 꺼지고 진행 표시와 알림이 보인다', async () => {
    const getJob = vi
      .fn()
      .mockResolvedValue({ jobId: 'job-img-1', type: 'image_draft', status: 'RUNNING' });
    renderInRouter(<Page api={apiWith({ getJob })} />);

    clickGenerate();

    const section = within(imageSection());
    await waitFor(() => expect(section.getByRole('button', { name: '만드는 중…' })).toBeDisabled());
    expect(section.getByRole('button', { name: '사진 올리기' })).toBeDisabled();
    expect(section.getByRole('listitem')).toHaveTextContent('대표 이미지 에이전트');
    expect(screen.getByRole('status')).toHaveTextContent('대표 이미지를 만드는 중이에요.');
  });

  it('다시 만들기 횟수를 다 쓰면(409 IMAGE_GENERATION_LIMIT) 결과 카드를 남기고 두 버튼을 모두 끈다', async () => {
    const api = apiWith();
    renderInRouter(<Page api={api} />);
    clickGenerate();
    const card = await screen.findByRole('region', { name: 'AI가 만든 대표 이미지' });
    // 특징을 고쳐 입력이 달라지면 다시 만들 수 있고, 이때 서버가 횟수 초과로 거절한다.
    vi.mocked(api.submit).mockRejectedValue(
      new ApiError({
        status: 409,
        code: 'IMAGE_GENERATION_LIMIT',
        message: '대표 이미지는 처음 만들기와 다시 만들기를 합쳐 최대 3번까지 만들 수 있습니다.',
      }),
    );
    fireEvent.change(screen.getByLabelText(/핵심 특징/), {
      target: { value: '매콤한 트러플 소스' },
    });

    fireEvent.click(within(card).getByRole('button', { name: /다시 만들기/ }));

    // 다시 만드는 동안 카드는 진행 표시로 바뀌므로 끝난 뒤 새로 그려진 카드를 다시 찾는다.
    const next = await screen.findByRole('region', { name: 'AI가 만든 대표 이미지' });
    expect(await within(next).findByRole('alert')).toHaveTextContent(
      '최대 3번까지 만들 수 있습니다.',
    );
    expect(within(next).getByRole('button', { name: '다시 만들기 (남은 0회)' })).toHaveAttribute(
      'aria-disabled',
      'true',
    );
    expect(within(imageSection()).getByRole('button', { name: /AI로 만들기/ })).toHaveAttribute(
      'aria-disabled',
      'true',
    );
  });

  it.each([
    [
      '429 IMAGE_GENERATION_DAILY_LIMIT',
      429,
      'IMAGE_GENERATION_DAILY_LIMIT',
      '횟수를 모두 사용했습니다',
      true,
    ],
    ['503 AI_BUDGET_EXCEEDED', 503, 'AI_BUDGET_EXCEEDED', 'AI 사용 한도에 도달해', true],
    [
      '503 AI_UNAVAILABLE',
      503,
      'AI_UNAVAILABLE',
      '지금은 AI로 대표 이미지를 만들 수 없어요',
      false,
    ],
  ])('%s이면 안내를 보이고 AI로 만들기는 %s', async (_name, status, code, text, isBlocked) => {
    const api = apiWith({
      submit: vi.fn().mockRejectedValue(
        new ApiError({
          status,
          code,
          message:
            code === 'IMAGE_GENERATION_DAILY_LIMIT'
              ? '오늘 만들 수 있는 대표 이미지 횟수를 모두 사용했습니다. 내일 다시 시도해 주세요.'
              : '서버 문구',
        }),
      ),
    });
    renderInRouter(<Page api={api} />);

    clickGenerate();

    expect(await within(imageSection()).findByRole('alert')).toHaveTextContent(text);
    const button = within(imageSection()).getByRole('button', { name: /AI로 만들기/ });
    if (isBlocked) expect(button).toHaveAttribute('aria-disabled', 'true');
    else expect(button).not.toHaveAttribute('aria-disabled', 'true');
    // 사진 올리기와 끌어 놓기 상자는 계속 쓸 수 있다.
    expect(within(imageSection()).getByRole('button', { name: '사진 올리기' })).toBeEnabled();
    expect(screen.getByRole('button', { name: /대표 이미지를 끌어 놓거나/ })).toBeVisible();
  });

  it.each([
    [
      '상품명이 50자를 넘으면',
      { name: '가'.repeat(51) },
      /상품명이 50자를 넘어 AI로 만들 수 없어요/,
    ],
    ['핵심 특징이 500자를 넘으면', { keyFeatures: '나'.repeat(501) }, /핵심 특징이 500자를 넘어/],
    [
      '키워드가 11개면',
      { keywords: '가,나,다,라,마,바,사,아,자,차,카' },
      /검색 키워드가 10개를 넘어/,
    ],
    ['키워드 하나가 21자면', { keywords: '키'.repeat(21) }, /하나에 20자까지/],
  ])('AI 서버 입력 상한: %s AI로 만들기를 막고 이유를 안내한다', (_name, patch, text) => {
    const api = apiWith();
    renderInRouter(<Page api={api} values={{ ...VALUES, ...patch }} />);

    const button = within(imageSection()).getByRole('button', { name: /AI로 만들기/ });
    fireEvent.click(button);

    expect(button).toHaveAttribute('aria-disabled', 'true');
    expect(within(imageSection()).getByText(text)).toBeVisible();
    expect(api.submit).not.toHaveBeenCalled();
  });

  it('결과 카드가 있을 때 입력이 상한을 넘으면 다시 만들기도 막는다', async () => {
    const api = apiWith();
    renderInRouter(<Page api={api} />);
    clickGenerate();
    const card = await screen.findByRole('region', { name: 'AI가 만든 대표 이미지' });

    fireEvent.change(screen.getByLabelText(/핵심 특징/), { target: { value: '나'.repeat(501) } });

    expect(within(card).getByRole('button', { name: /다시 만들기/ })).toHaveAttribute(
      'aria-disabled',
      'true',
    );
  });

  it('접수가 400 INVALID_INPUT으로 거절돼도(AI 서버 상한) 서버 문구를 보이고 다시 시도할 수 있다', async () => {
    const api = apiWith({
      submit: vi.fn().mockRejectedValue(
        new ApiError({
          status: 400,
          code: 'INVALID_INPUT',
          message: '입력 값을 확인해 주세요.',
        }),
      ),
    });
    renderInRouter(<Page api={api} />);

    clickGenerate();

    expect(await within(imageSection()).findByRole('alert')).toHaveTextContent(
      '입력 값을 확인해 주세요.',
    );
    expect(within(imageSection()).getByRole('button', { name: /AI로 만들기/ })).not.toHaveAttribute(
      'aria-disabled',
      'true',
    );
  });

  it('작업이 FAILED로 끝나면 다시 시도 안내를 보이고 AI로 만들기를 다시 누를 수 있다', async () => {
    const api = apiWith({
      getJob: vi.fn().mockResolvedValue({
        jobId: 'job-img-1',
        type: 'image_draft',
        status: 'FAILED',
        error: { code: 'IMAGE_GENERATION_FAILED', message: 'internal' },
      }),
    });
    renderInRouter(<Page api={api} />);

    clickGenerate();

    const alert = await within(imageSection()).findByRole('alert');
    expect(alert).toHaveTextContent('대표 이미지를 만들지 못했어요.');
    expect(alert).not.toHaveTextContent('internal');
    expect(within(imageSection()).getByRole('button', { name: /AI로 만들기/ })).not.toHaveAttribute(
      'aria-disabled',
      'true',
    );
  });

  it('입력이 직전과 같을 때 적용한 뒤 다시 누르면 요청하지 않고 같은 입력 안내를 보인다', async () => {
    const api = apiWith();
    renderInRouter(<Page api={api} />);
    clickGenerate();
    const card = await screen.findByRole('region', { name: 'AI가 만든 대표 이미지' });
    fireEvent.click(within(card).getByRole('button', { name: '적용' }));

    clickGenerate();

    await act(async () => {});
    expect(api.submit).toHaveBeenCalledTimes(1);
    expect(
      await within(imageSection()).findByText('입력을 바꾸면 다시 만들 수 있습니다.'),
    ).toBeVisible();
  });
});
