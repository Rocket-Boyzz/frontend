import { act, fireEvent, screen, within } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import type { ProductCheck } from '../../api/productCheck';
import { renderInRouter } from '../../test/renderInRouter';
import { PRODUCT_CREATE_MESSAGES, TOTAL_AMOUNT_INVALID_MESSAGE } from './productCreateForm';
import {
  type PreviewSaveOutcome,
  ProductCreatePage,
  type SubmitOutcome,
  type ProductCreatePageProps,
} from './ProductCreatePage';
import type {
  CategoryItem,
  PriceStatsOk,
  ProductDraftInput,
  ProductImageState,
} from './productCreateTypes';

const UPLOADED_IMAGE = {
  status: 'uploaded',
  selected: { name: 'butter_squid.png', byteSize: 2_202_009, previewUrl: 'blob:butter-squid' },
  image: {
    id: '6f1c2a10-0000-4000-8000-000000000001',
    imageType: 'upload',
    mimeType: 'image/png',
    byteSize: 2_202_009,
    url: 'https://images.example/product-images/6f1c2a10.png',
    createdAt: '2026-11-02T00:00:00Z',
  },
} as const satisfies ProductImageState;

/** 최종 미리보기를 눌러도 통과하는 입력값. 칸 하나만 바꿔 오류를 확인할 때 쓴다. */
const FILLED_VALUES = {
  name: '버터풍미 오징어채',
  midCategoryId: '10',
  subCategoryId: '101',
  price: '4,900',
  keywords: '오징어채, 버터',
  unitLabel: '200g · 1개',
  totalAmount: '200',
  keyFeatures: '버터 풍미',
  description: '고소한 오징어채.',
};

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
    id: 11,
    parentCategoryId: 1,
    depth: 2,
    name: '면류',
    isOpen: true,
    sortOrder: 2,
    naverCategoryCode: '50000xxx',
    amountUnit: 'g',
  },
  {
    id: 102,
    parentCategoryId: 10,
    depth: 3,
    name: '쿠키',
    isOpen: true,
    sortOrder: 2,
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
  {
    id: 103,
    parentCategoryId: 10,
    depth: 3,
    name: '떡',
    isOpen: false,
    sortOrder: 3,
    naverCategoryCode: '50000xxx',
    amountUnit: 'g',
  },
  {
    id: 104,
    parentCategoryId: 10,
    depth: 3,
    name: '아이스크림',
    isOpen: true,
    sortOrder: 4,
    naverCategoryCode: '50023080',
    amountUnit: 'ml',
  },
  {
    id: 111,
    parentCategoryId: 11,
    depth: 3,
    name: '봉지라면',
    isOpen: true,
    sortOrder: 1,
    naverCategoryCode: '50000xxx',
    amountUnit: 'g',
  },
];

const STATS: PriceStatsOk = {
  categoryId: 101,
  status: 'ok',
  sampleCount: 12,
  medianPrice: 4350,
  p25Price: 1500,
  p75Price: 8900,
  methodVersion: 'v1-per100-median-iqr',
  amountUnit: 'g',
  computedAt: '2026-10-20T00:00:00Z',
};

function renderPage(props: Partial<ProductCreatePageProps> = {}) {
  return renderInRouter(
    <ProductCreatePage categories={CATEGORIES} priceReference={{ status: 'idle' }} {...props} />,
  );
}

function fill(label: string | RegExp, value: string) {
  fireEvent.change(screen.getByLabelText(label), { target: { value } });
}

describe('ROC-43 SCR-019 상품 페이지 작성 · 상품 정보 입력', () => {
  it('2차 시작 방식과 1단계(상품 정보 입력)를 현재로 표시한다', () => {
    renderPage();

    expect(screen.getByRole('heading', { level: 1, name: '상품 생성 도우미' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: '2차 · 상품 페이지 바로 만들기' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    expect(screen.getByRole('button', { name: '1차 · 아이디어 사전 분석' })).toHaveAttribute(
      'aria-pressed',
      'false',
    );
    const current = screen.getByRole('listitem', { current: 'step' });
    expect(current).toHaveTextContent('2차 · 상품 정보 입력');
  });

  it('중분류는 대분류 아래 depth 2만, 소분류는 고른 중분류의 depth 3만 순서대로 보이고 준비 중 분류는 고를 수 없다', () => {
    renderPage();
    const mid = screen.getByLabelText(/중분류/);
    expect(
      within(mid)
        .getAllByRole('option')
        .map((option) => option.textContent),
    ).toEqual(['중분류 선택', '과자/떡/베이커리', '면류']);

    const sub = screen.getByLabelText(/소분류/);
    // 중분류를 고르기 전에는 고를 소분류가 없다(Figma 193:3440처럼 칸은 비활성으로 흐리게 하지 않는다).
    expect(
      within(sub)
        .getAllByRole('option')
        .map((option) => option.textContent),
    ).toEqual(['소분류 선택']);

    fill(/중분류/, '10');
    const options = within(sub).getAllByRole('option');
    expect(options.map((option) => option.textContent)).toEqual([
      '소분류 선택',
      '스낵',
      '쿠키',
      '떡 (준비 중)',
      '아이스크림',
    ]);
    expect(within(sub).getByRole('option', { name: '떡 (준비 중)' })).toBeDisabled();
  });

  it('ROC-242: 대분류는 이름이 아니라 GET /categories 응답의 depth 1로 찾아 보조 설명·미리보기 경로에 쓴다', () => {
    const renamedTop = CATEGORIES.map((item) =>
      item.depth === 1 ? { ...item, name: '신선식품' } : item,
    );
    renderPage({ categories: renamedTop });

    expect(screen.getByText('네이버 쇼핑 분류 · 대분류 ‘신선식품’ 고정')).toBeInTheDocument();
    expect(
      within(screen.getByLabelText(/중분류/))
        .getAllByRole('option')
        .map((option) => option.textContent),
    ).toEqual(['중분류 선택', '과자/떡/베이커리', '면류']);

    fill(/중분류/, '10');
    fill(/소분류/, '101');
    const preview = within(screen.getByRole('region', { name: /미리보기/ }));
    expect(preview.getByText('신선식품 > 과자/떡/베이커리 > 스낵')).toBeInTheDocument();
  });

  it('ROC-242: 분류 목록이 없으면 보조 설명에 대분류 이름 없이 고정 안내만 보인다', () => {
    renderPage({ categories: [] });

    expect(screen.getByText('네이버 쇼핑 분류 · 대분류 고정')).toBeInTheDocument();
    expect(screen.queryByText(/‘.*’ 고정/)).not.toBeInTheDocument();
  });

  it('소분류를 고르거나 중분류를 바꾸면 고른 소분류 id를 알린다', () => {
    const onSubCategoryChange = vi.fn();
    renderPage({ onSubCategoryChange });

    fill(/중분류/, '10');
    fill(/소분류/, '101');
    expect(onSubCategoryChange).toHaveBeenLastCalledWith(101);

    fill(/중분류/, '11');
    expect(onSubCategoryChange).toHaveBeenLastCalledWith(null);
    expect(screen.getByLabelText(/소분류/)).toHaveValue('');
  });

  describe('가격 참고', () => {
    it('소분류를 고르기 전에는 고르면 보여 준다고 안내한다', () => {
      renderPage();
      expect(
        screen.getByText('중분류·소분류를 고르면 같은 분류 상품의 가격 참고를 보여 드려요.'),
      ).toBeInTheDocument();
    });

    it('불러오는 중에는 로딩 상태를 알린다', () => {
      renderPage({ priceReference: { status: 'loading' } });
      expect(screen.getByRole('status')).toHaveTextContent('가격 참고를 불러오는 중');
      // 가격 입력칸의 aria-describedby가 가리키는 요소가 로딩 중에도 있어야 한다.
      expect(screen.getByLabelText(/테스트 가격/)).toHaveAccessibleDescription(
        '가격 참고를 불러오는 중',
      );
    });

    it('정상이면 100g당 중앙값·25~75% 구간·비교 상품 수·비교 기준·기준 시점을 보이고 테스트 가격은 채우지 않는다', () => {
      renderPage({ priceReference: { status: 'ok', stats: STATS } });
      expect(
        screen.getByText(
          '가격 참고(같은 소분류 기준): 100g당 중앙값 4,350원 · 25~75% 1,500~8,900원 · 비교 상품 12개 · 기준 시점 2026. 10. 20.',
        ),
      ).toBeInTheDocument();
      expect(screen.getByLabelText(/테스트 가격/)).toHaveValue('');
    });

    it('표본이 부족하면 산출할 수 없는 이유와 직접 정하라는 안내를 보인다', () => {
      renderPage({ priceReference: { status: 'insufficient', sampleCount: 2 } });
      expect(
        screen.getByText(
          '같은 소분류 상품이 2개뿐이라 가격 참고를 계산할 수 없어요. 테스트 가격은 직접 정해 주세요.',
        ),
      ).toBeInTheDocument();
    });

    it('통계가 없으면 없다고 안내한다', () => {
      renderPage({ priceReference: { status: 'not-found' } });
      expect(
        screen.getByText(
          '이 소분류는 아직 가격 참고 정보가 없어요. 테스트 가격은 직접 정해 주세요.',
        ),
      ).toBeInTheDocument();
    });

    it('조회 오류면 다시 시도할 수 있다', () => {
      const onRetryPriceReference = vi.fn();
      renderPage({
        priceReference: { status: 'error', error: { requestId: 'req_7f3c21' } },
        onRetryPriceReference,
      });
      const alert = screen.getByRole('alert');
      expect(alert).toHaveTextContent('가격 참고를 불러오지 못했어요.');
      expect(within(alert).getByText('요청 ID')).toBeInTheDocument();
      expect(within(alert).getByText('req_7f3c21')).toBeInTheDocument();
      fireEvent.click(screen.getByRole('button', { name: '다시 시도' }));
      expect(onRetryPriceReference).toHaveBeenCalledOnce();
    });
  });

  describe('ROC-44 전체 중량', () => {
    it('용량·구성 바로 다음에 필수 숫자 칸으로 놓이고 묶음이면 합계라는 도움말을 보인다', () => {
      renderPage();

      const unitLabel = screen.getByLabelText(/용량/);
      const totalAmount = screen.getByLabelText(/전체 중량/);
      expect(unitLabel.compareDocumentPosition(totalAmount)).toBe(Node.DOCUMENT_POSITION_FOLLOWING);
      expect(screen.getByLabelText(/핵심 특징/).compareDocumentPosition(totalAmount)).toBe(
        Node.DOCUMENT_POSITION_PRECEDING,
      );
      expect(totalAmount).toHaveAttribute('aria-required', 'true');
      expect(totalAmount).toHaveAttribute('inputmode', 'decimal');
      expect(totalAmount).toHaveAccessibleDescription(
        expect.stringContaining('묶음이면 합계로 입력해요. 예: 120g×5 → 600'),
      );
    });

    it('소분류를 고르기 전에는 단위를 g·ml로 보이고, 고르면 그 소분류의 단위(g·ml)로 바뀐다', () => {
      renderPage();
      expect(screen.getByLabelText(/전체 중량/)).toHaveAccessibleDescription(
        expect.stringContaining('g·ml'),
      );

      fill(/중분류/, '10');
      fill(/소분류/, '101');
      expect(screen.getByLabelText(/전체 중량/)).toHaveAccessibleDescription(
        expect.stringMatching(/ g$/),
      );

      fill(/소분류/, '104');
      expect(screen.getByLabelText(/전체 중량/)).toHaveAccessibleDescription(
        expect.stringMatching(/ ml$/),
      );
    });

    it('소분류를 바꿔 단위가 달라져도 입력한 숫자는 그대로 둔다', () => {
      renderPage();
      fill(/중분류/, '10');
      fill(/소분류/, '101');
      fill(/전체 중량/, '600');

      fill(/소분류/, '104');

      expect(screen.getByLabelText(/전체 중량/)).toHaveValue('600');
    });

    it('중분류를 바꿔 소분류를 비우면 단위는 g·ml로 돌아가고 숫자는 그대로다', () => {
      renderPage();
      fill(/중분류/, '10');
      fill(/소분류/, '104');
      fill(/전체 중량/, '450');

      fill(/중분류/, '11');

      expect(screen.getByLabelText(/전체 중량/)).toHaveValue('450');
      expect(screen.getByLabelText(/전체 중량/)).toHaveAccessibleDescription(
        expect.stringContaining('g·ml'),
      );
    });

    it('규칙에 맞지 않는 값은 최종 미리보기를 눌렀을 때 서버 안내와 같은 뜻으로 알리고, 고치면 사라진다', () => {
      const onRequestPreview = vi.fn();
      renderPage({
        onRequestPreview,
        image: UPLOADED_IMAGE,
        initialValues: { ...FILLED_VALUES, totalAmount: '600.001' },
      });

      fireEvent.click(screen.getByRole('button', { name: '최종 미리보기' }));

      expect(onRequestPreview).not.toHaveBeenCalled();
      expect(screen.getByLabelText(/전체 중량/)).toHaveAttribute('aria-invalid', 'true');
      expect(screen.getByText(TOTAL_AMOUNT_INVALID_MESSAGE)).toBeInTheDocument();
      expect(screen.getByRole('alert')).toHaveTextContent('전체 중량을 다시 확인해 주세요.');

      fill(/전체 중량/, '600');
      expect(screen.queryByText(TOTAL_AMOUNT_INVALID_MESSAGE)).not.toBeInTheDocument();
    });
  });

  describe('입력 오류', () => {
    it('아무것도 입력하지 않았으면 최종 미리보기를 누를 수 없다', () => {
      renderPage();
      expect(screen.getByRole('button', { name: '최종 미리보기' })).toHaveAttribute(
        'aria-disabled',
        'true',
      );
    });

    // TC 시나리오 없음: ROC-273 — 입력 전 최종 미리보기는 aria-disabled로 포커스를 남기고, 막힌 이유를 버튼 설명으로 알린다(WCAG 2.4.3)
    it('ROC-273: 입력 전 최종 미리보기는 포커스를 받고 막힌 이유를 설명으로 알리며, 누르면 넘어가지 않는다', () => {
      const onRequestPreview = vi.fn();
      renderPage({ onRequestPreview });

      const button = screen.getByRole('button', { name: '최종 미리보기' });
      button.focus();
      expect(button).toHaveFocus();
      expect(button).toHaveAccessibleDescription(
        '상품 정보를 하나라도 입력하면 최종 미리보기로 넘어갈 수 있어요.',
      );
      fireEvent.click(button);
      expect(onRequestPreview).not.toHaveBeenCalled();

      fill(/상품명/, '불맛 마라 비빔면');
      expect(button).not.toHaveAttribute('aria-disabled', 'true');
      expect(button).not.toHaveAccessibleDescription();
    });

    it('최종 미리보기를 누르면 빈 필수 칸에 오류를 표시하고 입력한 값은 유지한다', () => {
      const onRequestPreview = vi.fn();
      renderPage({ onRequestPreview });

      fill(/상품명/, '버터풍미 오징어채');
      fill(/검색 키워드/, '오징어채, 버터');
      fireEvent.click(screen.getByRole('button', { name: '최종 미리보기' }));

      expect(onRequestPreview).not.toHaveBeenCalled();
      expect(screen.getByRole('alert')).toHaveTextContent(
        '진열 요청 전에 확인해 주세요: 중분류, 테스트 가격, 소분류, 용량·구성, 전체 중량, 핵심 특징, 상세 설명, 대표 이미지가 비어 있어요.',
      );
      expect(screen.getByLabelText(/테스트 가격/)).toHaveAccessibleDescription(
        expect.stringContaining(PRODUCT_CREATE_MESSAGES.price),
      );
      expect(screen.getByLabelText(/소분류/)).toHaveAttribute('aria-invalid', 'true');
      expect(screen.getByText(PRODUCT_CREATE_MESSAGES.subCategoryId)).toBeInTheDocument();
      expect(screen.getByLabelText(/상품명/)).toHaveValue('버터풍미 오징어채');
      expect(screen.getByLabelText(/상품명/)).not.toHaveAttribute('aria-invalid');
      expect(screen.getByLabelText(/검색 키워드/)).toHaveValue('오징어채, 버터');
    });

    it('오류를 표시한 뒤 값을 고치면 그 칸의 오류가 사라진다', () => {
      renderPage();
      fill(/상품명/, '컵밥');
      fireEvent.click(screen.getByRole('button', { name: '최종 미리보기' }));
      expect(screen.getByText(PRODUCT_CREATE_MESSAGES.unitLabel)).toBeInTheDocument();

      fill(/용량/, '250g · 1개');
      expect(screen.queryByText(PRODUCT_CREATE_MESSAGES.unitLabel)).not.toBeInTheDocument();
    });

    it('가격 참고가 정상이면 가격 오류 문구에 중앙값과 25~75% 구간을 함께 보인다', () => {
      renderPage({
        priceReference: { status: 'ok', stats: STATS },
        initialValues: { name: '버터풍미 오징어채' },
        initialHasSubmitAttempt: true,
      });
      expect(
        screen.getByText(
          '테스트 가격을 100원 이상으로 입력해 주세요. 가격 참고: 100g당 중앙값 4,350원 · 25~75% 1,500~8,900원',
        ),
      ).toBeInTheDocument();
    });

    it('금지어가 있으면 해당 칸에 감지한 단어를 표시한다', () => {
      renderPage({
        initialValues: { description: '비비고 스타일의 오징어채.' },
        forbiddenHits: [{ field: 'description', words: ['비비고'] }],
      });
      expect(
        screen.getByText(
          '금지어 감지: ‘비비고’ — 실제 브랜드명·상표는 쓸 수 없어요. 고친 뒤 최종 미리보기에서 다시 검사합니다.',
        ),
      ).toBeInTheDocument();
      expect(screen.getByRole('textbox', { name: '상품 상세 설명' })).toHaveAttribute(
        'aria-invalid',
        'true',
      );
    });

    it('모두 올바르면 서버 값 규칙으로 바꾼 입력을 넘긴다', () => {
      const onRequestPreview = vi.fn();
      renderPage({ onRequestPreview, image: UPLOADED_IMAGE });

      fill(/상품명/, ' 버터풍미 오징어채 ');
      fill(/중분류/, '10');
      fill(/소분류/, '101');
      fill(/테스트 가격/, '4,900');
      fill(/용량/, '200g · 1개');
      fill(/전체 중량/, '600.50');
      fill(/핵심 특징/, '버터 풍미');
      fireEvent.change(screen.getByRole('textbox', { name: '상품 상세 설명' }), {
        target: { value: '고소한 오징어채.' },
      });
      fireEvent.click(screen.getByRole('button', { name: '최종 미리보기' }));

      expect(screen.queryByRole('alert')).not.toBeInTheDocument();
      expect(onRequestPreview).toHaveBeenCalledWith({
        name: '버터풍미 오징어채',
        categoryId: 101,
        price: 4900,
        totalAmount: 600.5,
        keywords: [],
        unitLabel: '200g · 1개',
        keyFeatures: '버터 풍미',
        description: '고소한 오징어채.',
        mainProductImageId: UPLOADED_IMAGE.image.id,
      });
    });
  });

  describe('ROC-45 대표 이미지', () => {
    function chooseFile(file: File) {
      fireEvent.change(screen.getByLabelText('대표 이미지 파일'), { target: { files: [file] } });
    }

    it('선택 전에는 끌어 놓기 안내와 백엔드 기준 형식·크기 안내를 보이고 AI 이미지 생성은 없다', () => {
      renderPage();
      const dropzone = screen.getByRole('button', {
        name: /대표 이미지를 끌어 놓거나 선택해 주세요/,
      });
      expect(dropzone).toHaveTextContent(
        'JPG·PNG·WebP · 최대 5MB · 1:1 권장 · 브랜드명·로고가 보이지 않는 이미지',
      );
      expect(screen.queryByRole('button', { name: /AI 이미지 생성/ })).not.toBeInTheDocument();
    });

    it('허용하지 않는 형식이면 사유를 보이고 파일을 적용하지 않는다', () => {
      const onSelectImage = vi.fn();
      renderPage({ onSelectImage });
      chooseFile(new File(['gif'], 'a.gif', { type: 'image/gif' }));

      expect(onSelectImage).not.toHaveBeenCalled();
      expect(screen.getByRole('alert')).toHaveTextContent(
        'JPG·PNG·WebP 이미지만 올릴 수 있어요. 다른 이미지를 선택해 주세요.',
      );
      expect(screen.getByRole('button', { name: /이미지를 올리지 못했어요/ })).toBeInTheDocument();
    });

    it('5MB를 넘으면 최대 크기를 안내하고 파일을 적용하지 않는다', () => {
      const onSelectImage = vi.fn();
      renderPage({ onSelectImage });
      const big = new File(['x'], 'big.png', { type: 'image/png' });
      Object.defineProperty(big, 'size', { value: 5 * 1024 * 1024 + 1 });
      chooseFile(big);

      expect(onSelectImage).not.toHaveBeenCalled();
      expect(screen.getByRole('alert')).toHaveTextContent(
        '이미지는 최대 5MB까지 올릴 수 있어요. 다른 이미지를 선택해 주세요.',
      );
    });

    it('올바른 파일을 고르거나 끌어 놓으면 넘긴다', () => {
      const onSelectImage = vi.fn();
      renderPage({ onSelectImage });
      const png = new File(['png'], 'butter_squid.png', { type: 'image/png' });
      chooseFile(png);
      expect(onSelectImage).toHaveBeenLastCalledWith(png);

      const webp = new File(['webp'], 'b.webp', { type: 'image/webp' });
      fireEvent.drop(screen.getByRole('button', { name: /대표 이미지를 끌어 놓거나/ }), {
        dataTransfer: { files: [webp] },
      });
      expect(onSelectImage).toHaveBeenLastCalledWith(webp);
    });

    it('올린 이미지는 썸네일·파일 이름·크기와 변경·제거를 보인다', () => {
      const onRemoveImage = vi.fn();
      renderPage({ image: UPLOADED_IMAGE, onRemoveImage });
      expect(screen.getByText('butter_squid.png')).toBeInTheDocument();
      expect(screen.getByText('2.1MB')).toBeInTheDocument();
      expect(screen.getByRole('button', { name: '변경' })).toBeInTheDocument();
      fireEvent.click(screen.getByRole('button', { name: '제거' }));
      expect(onRemoveImage).toHaveBeenCalledOnce();
    });

    it('올리는 중이면 진행 중임을 알린다', () => {
      renderPage({ image: { status: 'uploading', selected: UPLOADED_IMAGE.selected } });
      expect(screen.getByText('2.1MB · 올리는 중이에요')).toBeInTheDocument();
    });

    it('업로드에 실패하면 실패 사유와 다시 시도를 보인다', () => {
      const onRetryImageUpload = vi.fn();
      renderPage({
        image: {
          status: 'failed',
          selected: UPLOADED_IMAGE.selected,
          error: { requestId: 'req_7f3c21' },
        },
        onRetryImageUpload,
      });
      expect(screen.getByRole('alert')).toHaveTextContent(
        '이미지를 저장하지 못했어요. 잠시 후 다시 시도해 주세요.',
      );
      expect(screen.getByText('요청 ID')).toBeInTheDocument();
      expect(screen.getByText('req_7f3c21')).toBeInTheDocument();
      fireEvent.click(screen.getByRole('button', { name: '다시 시도' }));
      expect(onRetryImageUpload).toHaveBeenCalledOnce();
    });

    it('대표 이미지 없이 최종 미리보기를 누르면 누락 오류를 보인다(Figma 50:537)', () => {
      renderPage({ initialValues: { name: '컵밥' } });
      fireEvent.click(screen.getByRole('button', { name: '최종 미리보기' }));
      expect(
        screen.getByText('대표 이미지가 없으면 진열 요청을 할 수 없어요. 이미지를 올려 주세요.'),
      ).toBeInTheDocument();
      // 포커스를 받는 업로드 버튼이 누락 문구를 설명으로 읽고 오류 상태를 알린다.
      const dropzone = screen.getByRole('button', { name: /대표 이미지를 끌어 놓거나/ });
      expect(dropzone).toHaveAttribute('aria-invalid', 'true');
      expect(dropzone).toHaveAccessibleDescription(
        '대표 이미지가 없으면 진열 요청을 할 수 없어요. 이미지를 올려 주세요.',
      );
    });

    it('같은 형식 오류가 연달아 나도 다시 알린다', () => {
      renderPage();
      chooseFile(new File(['gif'], 'a.gif', { type: 'image/gif' }));
      const firstAlert = screen.getByRole('alert');
      chooseFile(new File(['gif'], 'b.gif', { type: 'image/gif' }));
      const secondAlert = screen.getByRole('alert');
      expect(secondAlert).toHaveTextContent('JPG·PNG·WebP 이미지만 올릴 수 있어요.');
      expect(secondAlert).not.toBe(firstAlert);
    });

    it('올린 이미지가 있는데 바꾼 파일이 오류면 변경 버튼이 그 사유를 설명으로 읽는다', () => {
      renderPage({ image: UPLOADED_IMAGE });
      chooseFile(new File(['gif'], 'a.gif', { type: 'image/gif' }));
      const change = screen.getByRole('button', { name: '변경' });
      expect(change).toHaveAttribute('aria-invalid', 'true');
      expect(change).toHaveAccessibleDescription(
        'JPG·PNG·WebP 이미지만 올릴 수 있어요. 다른 이미지를 선택해 주세요.',
      );
    });
  });

  describe('ROC-174 SCR-019 → SCR-020 흐름', () => {
    function fillAll() {
      fill(/상품명/, '버터풍미 오징어채');
      fill(/중분류/, '10');
      fill(/소분류/, '101');
      fill(/테스트 가격/, '4,900');
      fill(/용량/, '200g · 1개');
      fill(/전체 중량/, '200');
      fill(/검색 키워드/, '오징어채, 버터');
      fill(/핵심 특징/, '버터 풍미');
      fireEvent.change(screen.getByRole('textbox', { name: '상품 상세 설명' }), {
        target: { value: '고소한 오징어채.' },
      });
    }

    it('검사를 통과하면 같은 화면에서 2단계 최종 미리보기로 넘어간다', () => {
      renderPage({ image: UPLOADED_IMAGE });
      fillAll();
      fireEvent.click(screen.getByRole('button', { name: '최종 미리보기' }));

      expect(
        screen.getByRole('heading', { name: '등록 전 마지막으로 확인해 주세요' }),
      ).toBeInTheDocument();
      expect(screen.getByRole('listitem', { current: 'step' })).toHaveTextContent('최종 미리보기');
      expect(screen.queryByLabelText(/상품명/)).not.toBeInTheDocument();
    });

    it('수정을 누르면 입력값과 이미지를 그대로 둔 채 상품 정보 입력으로 돌아간다', () => {
      renderPage({ image: UPLOADED_IMAGE });
      fillAll();
      fireEvent.click(screen.getByRole('button', { name: '최종 미리보기' }));
      fireEvent.click(screen.getByRole('button', { name: '수정' }));

      expect(screen.getByRole('listitem', { current: 'step' })).toHaveTextContent(
        '2차 · 상품 정보 입력',
      );
      expect(screen.getByLabelText(/상품명/)).toHaveValue('버터풍미 오징어채');
      expect(screen.getByLabelText(/테스트 가격/)).toHaveValue('4,900');
      expect(screen.getByLabelText(/소분류/)).toHaveValue('101');
      expect(screen.getByText('butter_squid.png')).toBeInTheDocument();
      // 돌아오면 누른 곳(최종 미리보기 버튼)으로 포커스를 돌려준다.
      expect(screen.getByRole('button', { name: '최종 미리보기' })).toHaveFocus();
    });

    it('동의하고 확정하면 서버 값 규칙으로 바꾼 입력을 넘긴다', () => {
      const onSubmit = vi.fn();
      renderPage({ image: UPLOADED_IMAGE, onSubmit });
      fillAll();
      fireEvent.click(screen.getByRole('button', { name: '최종 미리보기' }));
      fireEvent.click(
        screen.getByRole('checkbox', { name: '상품 정보와 테스트 가격을 확인했어요.' }),
      );
      fireEvent.click(screen.getByRole('button', { name: '확정 및 진열 요청' }));
      expect(onSubmit).toHaveBeenCalledWith(
        expect.objectContaining({ name: '버터풍미 오징어채', price: 4900, categoryId: 101 }),
      );
    });

    function goToComplete(props: Partial<ProductCreatePageProps> = {}) {
      renderPage({ image: UPLOADED_IMAGE, ...props });
      fillAll();
      fireEvent.click(screen.getByRole('button', { name: '최종 미리보기' }));
      fireEvent.click(
        screen.getByRole('checkbox', { name: '상품 정보와 테스트 가격을 확인했어요.' }),
      );
      fireEvent.click(screen.getByRole('button', { name: '확정 및 진열 요청' }));
    }

    it('ROC-174: 진열 요청이 접수되면 3단계 완료(SCR-021)로 넘어간다(목 성공)', () => {
      goToComplete();
      expect(screen.getByRole('heading', { name: '진열 요청을 보냈어요' })).toHaveFocus();
      expect(screen.getByRole('listitem', { current: 'step' })).toHaveTextContent('완료');
      expect(
        screen.getByText('식품 > 과자/떡/베이커리 > 스낵 · 4,900원 · 200g · 1개'),
      ).toBeInTheDocument();
    });

    // jsdom은 CSS를 적용하지 않아 모바일(xl 미만) 전용 숨김은 클래스로 확인한다.
    it('ROC-174: 완료 단계 모바일은 Figma 171:3525처럼 상단 링크·제목·단계 표시를 숨기고 h1은 남긴다', () => {
      goToComplete();
      expect(screen.getByRole('link', { name: '기업 관리자 페이지' })).toHaveClass('max-xl:hidden');
      expect(screen.getByRole('list', { name: '진행 단계' })).toHaveClass('max-xl:hidden');
      const h1 = screen.getByRole('heading', { level: 1, name: '상품 생성 도우미' });
      expect(h1).toHaveClass('max-xl:sr-only');
    });

    it('ROC-174: 입력·최종 미리보기 단계 모바일에서는 상단 제목·단계 표시를 그대로 보인다', () => {
      renderPage();
      expect(screen.getByRole('link', { name: '기업 관리자 페이지' })).not.toHaveClass(
        'max-xl:hidden',
      );
      expect(screen.getByRole('list', { name: '진행 단계' })).not.toHaveClass('max-xl:hidden');
      expect(screen.getByRole('heading', { level: 1 })).not.toHaveClass('max-xl:sr-only');
    });

    it('ROC-174: 진열 요청이 거부되면 최종 미리보기에 머문다', async () => {
      goToComplete({ onSubmit: () => Promise.reject(new Error('409')) });
      await Promise.resolve();
      expect(
        screen.getByRole('heading', { name: '등록 전 마지막으로 확인해 주세요' }),
      ).toBeInTheDocument();
    });

    it('ROC-174: 새 상품 만들기를 누르면 입력과 대표 이미지를 비운 상품 정보 입력으로 돌아간다', () => {
      const onRemoveImage = vi.fn();
      const onSubCategoryChange = vi.fn();
      goToComplete({ onRemoveImage, onSubCategoryChange });
      fireEvent.click(screen.getByRole('button', { name: '새 상품 만들기' }));

      expect(screen.getByRole('listitem', { current: 'step' })).toHaveTextContent(
        '2차 · 상품 정보 입력',
      );
      expect(screen.getByLabelText(/상품명/)).toHaveValue('');
      expect(screen.getByLabelText(/상품명/)).toHaveFocus();
      expect(screen.getByLabelText(/중분류/)).toHaveValue('');
      expect(onRemoveImage).toHaveBeenCalledOnce();
      expect(onSubCategoryChange).toHaveBeenLastCalledWith(null);
      expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    });

    it('금지어 목 상태가 있으면 최종 미리보기의 금지어 검사가 미통과다', () => {
      renderPage({
        image: UPLOADED_IMAGE,
        forbiddenHits: [{ field: 'description', words: ['비비고'] }],
      });
      fillAll();
      fireEvent.click(screen.getByRole('button', { name: '최종 미리보기' }));
      expect(screen.getByText('최신 수정본 금지어 검사 미통과')).toBeInTheDocument();
    });
  });

  describe('ROC-45 실시간 미리보기', () => {
    function preview() {
      return within(screen.getByRole('region', { name: /미리보기/ }));
    }

    it('비어 있으면 자리표시를 보인다(Figma 193:3440)', () => {
      renderPage();
      expect(preview().getByText('식품 > 중분류 > 소분류')).toBeInTheDocument();
      expect(preview().getByText('상품명을 입력해 주세요')).toBeInTheDocument();
      expect(preview().getByText('테스트 가격')).toBeInTheDocument();
      expect(preview().getByText('상품 설명을 입력하면 여기에 보여요.')).toBeInTheDocument();
      expect(preview().getByText('대표 이미지 1:1')).toBeInTheDocument();
      expect(preview().queryByText(/검색 키워드/)).not.toBeInTheDocument();
    });

    it('입력한 값을 바로 상품 페이지 모양으로 보여 주고 핵심 특징은 넣지 않는다', () => {
      renderPage({ image: UPLOADED_IMAGE });
      fill(/상품명/, '버터풍미 오징어채');
      fill(/중분류/, '10');
      fill(/소분류/, '101');
      fill(/테스트 가격/, '4,900');
      fill(/용량/, '200g · 1개');
      fill(/검색 키워드/, '오징어채, 버터');
      fill(/핵심 특징/, '버터 풍미 / 오징어 90%');
      fireEvent.change(screen.getByRole('textbox', { name: '상품 상세 설명' }), {
        target: { value: '고소한 오징어채.' },
      });

      expect(preview().getByText('식품 > 과자/떡/베이커리 > 스낵')).toBeInTheDocument();
      expect(preview().getByText('버터풍미 오징어채')).toBeInTheDocument();
      expect(preview().getByText('4,900원')).toBeInTheDocument();
      expect(preview().getByText('200g · 1개')).toBeInTheDocument();
      expect(preview().getByText('고소한 오징어채.')).toBeInTheDocument();
      expect(preview().getByText('검색 키워드: 오징어채, 버터')).toBeInTheDocument();
      expect(preview().getByRole('img')).toHaveAttribute('src', 'blob:butter-squid');
      expect(preview().queryByText(/버터 풍미 \/ 오징어 90%/)).not.toBeInTheDocument();
    });

    it('다른 칸을 채웠는데 가격이 비면 "테스트 가격 미입력"으로 보인다(Figma 50:537)', () => {
      renderPage({ initialValues: { name: '버터풍미 오징어채' } });
      expect(preview().getByText('테스트 가격 미입력')).toBeInTheDocument();
    });

    it('대표 이미지를 불러오지 못하면 공통 ProductImage처럼 이미지를 빼고 자리표시를 보인다', () => {
      renderPage({ image: UPLOADED_IMAGE });
      fireEvent.error(preview().getByRole('img', { name: '대표 이미지' }));
      expect(preview().queryByRole('img')).not.toBeInTheDocument();
      expect(preview().getByText('대표 이미지 1:1')).toBeInTheDocument();
    });

    it('승인 전 비공개 안내를 보인다', () => {
      renderPage();
      expect(
        preview().getByText(
          '최종 확정과 운영자 승인 전까지 상품은 공개되지 않아요. 장보기에는 브랜드명 없이 진열돼요.',
        ),
      ).toBeInTheDocument();
    });
  });

  // jsdom은 CSS를 적용하지 않아, 모바일(xl 미만)·데스크톱 전용 요소는 클래스로 확인한다. 실제 모양은 브라우저에서 비교했다.
  describe('모바일 문구(Figma 53:1312)', () => {
    it('가격 참고 정상 문구는 모바일에서 짧은 형식, 데스크톱에서 전체 형식으로 보인다', () => {
      renderPage({ priceReference: { status: 'ok', stats: STATS } });
      expect(
        screen.getByText('가격 참고: 100g당 중앙값 4,350원 · 25~75% 1,500~8,900원 · 12개'),
      ).toHaveClass('xl:hidden');
      expect(
        screen.getByText(
          '가격 참고(같은 소분류 기준): 100g당 중앙값 4,350원 · 25~75% 1,500~8,900원 · 비교 상품 12개 · 기준 시점 2026. 10. 20.',
        ),
      ).toHaveClass('max-xl:hidden');
    });

    it('분류 안내 문구와 낱개 상품 도움말은 모바일에서 숨긴다', () => {
      renderPage();
      expect(screen.getByText(/^분류는 네이버 쇼핑 카테고리를 그대로 씁니다/)).toHaveClass(
        'max-xl:hidden',
      );
      const singleItemHelp = screen.getByText(
        '낱개 상품만 등록할 수 있어요. 맛·색상 옵션은 받지 않아요.',
      );
      expect(singleItemHelp).toHaveClass('max-xl:hidden');
      expect(screen.getByLabelText(/용량/)).toHaveAccessibleDescription(
        '낱개 상품만 등록할 수 있어요. 맛·색상 옵션은 받지 않아요.',
      );
    });

    it('검색 키워드 보조 설명은 모바일에서 "선택"만 보인다', () => {
      renderPage();
      expect(screen.getByText('· 쉼표로 구분, 최대 10개')).toHaveClass('max-xl:hidden');
    });
  });

  describe('분류 목록 조회 상태', () => {
    it('불러오는 중에는 분류 선택을 막는다', () => {
      renderPage({ categories: undefined, isCategoryLoading: true });
      expect(screen.getByLabelText(/중분류/)).toBeDisabled();
      expect(screen.getByLabelText(/소분류/)).toBeDisabled();
    });

    it('불러오기에 실패하면 오류와 다시 시도를 보인다', () => {
      const onRetryCategories = vi.fn();
      renderPage({ categories: undefined, categoryLoadError: {}, onRetryCategories });
      expect(screen.getByRole('alert')).toHaveTextContent('분류 목록을 불러오지 못했어요.');
      fireEvent.click(screen.getByRole('button', { name: '다시 시도' }));
      expect(onRetryCategories).toHaveBeenCalledOnce();
    });
  });
});

describe('ROC-41 탭 전환 자동 보관용 입력 알림', () => {
  it('텍스트·선택 입력이 바뀔 때마다 지금 입력 전체를 알린다', () => {
    const onValuesChange = vi.fn();
    renderPage({ onValuesChange });

    fill(/상품명/, '버터풍미 오징어채');
    expect(onValuesChange).toHaveBeenLastCalledWith(
      expect.objectContaining({ name: '버터풍미 오징어채', midCategoryId: '' }),
    );

    fill(/중분류/, '10');
    fill(/소분류/, '101');
    expect(onValuesChange).toHaveBeenLastCalledWith(
      expect.objectContaining({
        name: '버터풍미 오징어채',
        midCategoryId: '10',
        subCategoryId: '101',
      }),
    );

    fill(/중분류/, '11');
    expect(onValuesChange).toHaveBeenLastCalledWith(
      expect.objectContaining({ midCategoryId: '11', subCategoryId: '' }),
    );
  });
});

describe('ROC-44 최종 미리보기에서 수정본 저장(서버 검사 결과 반영)', () => {
  const PASS: ProductCheck = { result: 'pass', hits: [], checkedAt: '2026-11-03T01:00:00Z' };

  function renderFilled(props: Partial<ProductCreatePageProps> = {}) {
    return renderPage({ image: UPLOADED_IMAGE, initialValues: FILLED_VALUES, ...props });
  }

  function clickPreview() {
    fireEvent.click(screen.getByRole('button', { name: /최종 미리보기|저장하는 중/ }));
  }

  /** 응답을 직접 풀어 줄 수 있는 저장 요청. */
  function deferredSave() {
    let resolve!: (outcome: PreviewSaveOutcome) => void;
    const promise = new Promise<PreviewSaveOutcome>((done) => {
      resolve = done;
    });
    return { onRequestPreview: vi.fn(() => promise), resolve };
  }

  it('저장하는 동안에는 버튼을 막아 같은 요청을 두 번 보내지 않는다', async () => {
    const save = deferredSave();
    renderFilled({ onRequestPreview: save.onRequestPreview });

    clickPreview();
    const busy = screen.getByRole('button', { name: /저장하는 중/ });
    expect(busy).toHaveAttribute('aria-disabled', 'true');
    expect(busy).toHaveAttribute('aria-busy', 'true');
    fireEvent.submit(screen.getByRole('form', { name: '상품 정보 입력' }));
    expect(save.onRequestPreview).toHaveBeenCalledTimes(1);

    await act(async () => save.resolve({ status: 'saved', productCheck: PASS }));

    expect(
      screen.getByRole('heading', { name: '등록 전 마지막으로 확인해 주세요' }),
    ).toBeInTheDocument();
  });

  it('검사를 통과하면 SCR-020으로 넘어가고, 금지어 검사 줄은 서버 결과(통과)를 쓴다', async () => {
    const { container } = renderFilled({
      onRequestPreview: async () => ({ status: 'saved', productCheck: PASS }),
    });

    clickPreview();

    await screen.findByRole('heading', { name: '등록 전 마지막으로 확인해 주세요' });
    expect(container.querySelector('[data-screen-id="SCR-020"]')).toBeInTheDocument();
    expect(screen.getByText('최신 수정본 금지어 검사 통과')).toBeInTheDocument();
  });

  it('서버가 금지어를 감지하면(저장은 성공) SCR-019에 머물고 해당 칸마다 감지 단어를 보인다', async () => {
    const productCheck: ProductCheck = {
      result: 'fail',
      hits: [
        { text: '비비고', field: 'description', start: 0, end: 3 },
        { text: '백설', field: 'keywords[1]', start: 0, end: 2 },
      ],
      checkedAt: '2026-11-03T01:00:00Z',
    };
    const { container } = renderFilled({
      onRequestPreview: async () => ({ status: 'saved', productCheck }),
    });

    clickPreview();

    expect(await screen.findByText(/금지어 감지: ‘비비고’/)).toBeInTheDocument();
    expect(container.querySelector('[data-screen-id="SCR-019"]')).toBeInTheDocument();
    expect(screen.getByRole('textbox', { name: '상품 상세 설명' })).toHaveAttribute(
      'aria-invalid',
      'true',
    );
    expect(screen.getByText(/금지어 감지: ‘백설’/)).toBeInTheDocument();
    expect(screen.getByLabelText(/검색 키워드/)).toHaveAttribute('aria-invalid', 'true');
    expect(screen.getByRole('alert')).toHaveTextContent(
      '상세 설명에 금지어 1개(비비고)가 있어요. 검색 키워드에 금지어 1개(백설)가 있어요.',
    );
    // 입력한 내용은 그대로이고, 저장이 끝났으니 다시 누를 수 있다.
    expect(screen.getByLabelText(/상품명/)).toHaveValue('버터풍미 오징어채');
    expect(screen.getByRole('button', { name: '최종 미리보기' })).not.toHaveAttribute(
      'aria-disabled',
      'true',
    );
  });

  it('금지어가 있던 칸을 고치면 그 칸의 감지 표시가 사라지고 다시 저장하면 다시 검사한다', async () => {
    const onRequestPreview = vi
      .fn<(draft: ProductDraftInput) => Promise<PreviewSaveOutcome>>()
      .mockResolvedValueOnce({
        status: 'saved',
        productCheck: {
          result: 'fail',
          hits: [{ text: '비비고', field: 'name', start: 0, end: 3 }],
          checkedAt: '2026-11-03T01:00:00Z',
        },
      })
      .mockResolvedValueOnce({ status: 'saved', productCheck: PASS });
    renderFilled({ onRequestPreview });
    clickPreview();
    await screen.findByText(/금지어 감지: ‘비비고’/);

    fill(/상품명/, '버터풍미 오징어채 2');
    expect(screen.queryByText(/금지어 감지/)).not.toBeInTheDocument();

    clickPreview();
    await screen.findByRole('heading', { name: '등록 전 마지막으로 확인해 주세요' });
    expect(onRequestPreview).toHaveBeenCalledTimes(2);
  });

  it('서버 입력 오류는 해당 칸에 서버 문구로 보이고, 그 칸을 고치면 사라진다', async () => {
    renderFilled({
      onRequestPreview: async () => ({
        status: 'failed',
        failure: {
          fieldErrors: {
            totalAmount: '전체 중량은 0보다 큰 숫자로 입력해 주세요.',
            subCategoryId: '세부 카테고리를 선택해 주세요.',
          },
          imageError: '없는 이미지입니다.',
          isDraftMissing: false,
        },
      }),
    });

    clickPreview();

    expect(
      await screen.findByText('전체 중량은 0보다 큰 숫자로 입력해 주세요.'),
    ).toBeInTheDocument();
    expect(screen.getByLabelText(/전체 중량/)).toHaveAttribute('aria-invalid', 'true');
    expect(screen.getByText('세부 카테고리를 선택해 주세요.')).toBeInTheDocument();
    expect(screen.getByText('없는 이미지입니다.')).toBeInTheDocument();
    expect(screen.getByRole('alert')).toHaveTextContent('소분류, 전체 중량을 다시 확인해 주세요.');
    // 화면 순서로 처음 오류가 있는 칸(소분류)에 포커스가 간다.
    expect(screen.getByLabelText(/소분류/)).toHaveFocus();

    fill(/전체 중량/, '300');
    expect(
      screen.queryByText('전체 중량은 0보다 큰 숫자로 입력해 주세요.'),
    ).not.toBeInTheDocument();
    expect(screen.getByText('세부 카테고리를 선택해 주세요.')).toBeInTheDocument();
  });

  it('칸으로 나눌 수 없는 오류는 서버 message와 요청 ID를 담은 화면 수준 오류로 보이고 입력은 그대로다', async () => {
    renderFilled({
      onRequestPreview: async () => ({
        status: 'failed',
        failure: {
          fieldErrors: {},
          error: { message: '진열 중인 상품은 수정할 수 없어요.', requestId: 'req_409' },
          isDraftMissing: false,
        },
      }),
    });

    clickPreview();

    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent('진열 중인 상품은 수정할 수 없어요.');
    expect(alert).toHaveTextContent('req_409');
    expect(screen.getByLabelText(/상품명/)).toHaveValue('버터풍미 오징어채');
    expect(screen.getByRole('button', { name: '최종 미리보기' })).not.toHaveAttribute(
      'aria-disabled',
      'true',
    );
  });

  it('요청이 예기치 않게 거부돼도 저장 중에 머물지 않고 화면 수준 오류를 보인다', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    renderFilled({ onRequestPreview: () => Promise.reject(new Error('boom')) });

    clickPreview();

    expect(await screen.findByRole('alert')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: '최종 미리보기' })).not.toHaveAttribute(
      'aria-disabled',
      'true',
    );
  });

  it('새 상품 만들기를 누르면 알린다(등록 건을 새로 만들게 하려고)', () => {
    const onNewProduct = vi.fn();
    renderFilled({ onNewProduct, initialStep: 'complete' });

    fireEvent.click(screen.getByRole('button', { name: /새 상품 만들기/ }));

    expect(onNewProduct).toHaveBeenCalledOnce();
  });
});

describe('ROC-44 임시 저장(브라우저)', () => {
  it('누르면 지금 입력값을 넘기고 저장 시각 안내를 보인다', () => {
    const onSaveDraft = vi.fn(() => '2026-11-03T05:32:00.000Z');
    renderPage({ onSaveDraft, initialValues: FILLED_VALUES });

    fireEvent.click(screen.getByRole('button', { name: '임시 저장' }));

    expect(onSaveDraft).toHaveBeenCalledWith(expect.objectContaining(FILLED_VALUES));
    expect(screen.getByRole('status')).toHaveTextContent(
      '임시 저장했어요 · 11월 3일 14:32 · 이 브라우저에서 이어서 작성할 수 있어요. 대표 이미지는 저장되지 않아요.',
    );
  });

  it('저장하지 못하면 저장 안내 대신 오류를 보인다', () => {
    renderPage({ onSaveDraft: () => null, initialValues: FILLED_VALUES });

    fireEvent.click(screen.getByRole('button', { name: '임시 저장' }));

    expect(screen.queryByRole('status')).not.toBeInTheDocument();
    expect(screen.getByRole('alert')).toHaveTextContent('임시 저장하지 못했어요');
  });

  it('아무것도 입력하지 않았으면 저장하지 않고 알린다(Figma대로 버튼은 눌러진다)', () => {
    const onSaveDraft = vi.fn(() => '2026-11-03T05:32:00.000Z');
    renderPage({ onSaveDraft });

    const button = screen.getByRole('button', { name: '임시 저장' });
    expect(button).toBeEnabled();
    fireEvent.click(button);

    expect(onSaveDraft).not.toHaveBeenCalled();
    expect(screen.getByText('입력한 내용이 없어 임시 저장하지 않았어요.')).toBeInTheDocument();
  });

  describe('ROC-46 저장한 뒤 입력을 고치면 저장 안내를 숨긴다', () => {
    const SAVED_NOTICE = /^임시 저장했어요/;

    function renderSaved(props: Partial<ProductCreatePageProps> = {}) {
      renderPage({
        onSaveDraft: () => '2026-11-03T05:32:00.000Z',
        initialValues: FILLED_VALUES,
        categories: CATEGORIES,
        ...props,
      });
      fireEvent.click(screen.getByRole('button', { name: '임시 저장' }));
      expect(screen.getByRole('status')).toHaveTextContent(SAVED_NOTICE);
    }

    it('글을 고치면 안내가 사라진다', () => {
      renderSaved();

      fill(/상품명/, '버터풍미 오징어채 2종');

      expect(screen.queryByText(SAVED_NOTICE)).not.toBeInTheDocument();
    });

    it('전체 중량과 분류를 고쳐도 안내가 사라진다', () => {
      renderSaved();
      fill(/전체 중량/, '600');
      expect(screen.queryByText(SAVED_NOTICE)).not.toBeInTheDocument();

      fireEvent.click(screen.getByRole('button', { name: '임시 저장' }));
      expect(screen.getByRole('status')).toHaveTextContent(SAVED_NOTICE);
      fill(/소분류/, '102');
      expect(screen.queryByText(SAVED_NOTICE)).not.toBeInTheDocument();

      fireEvent.click(screen.getByRole('button', { name: '임시 저장' }));
      expect(screen.getByRole('status')).toHaveTextContent(SAVED_NOTICE);
      fill(/중분류/, '11');
      expect(screen.queryByText(SAVED_NOTICE)).not.toBeInTheDocument();
    });

    it('고치지 않으면 안내가 남는다(대표 이미지는 임시 저장 대상이 아니라 바꿔도 남는다)', () => {
      renderSaved({ image: UPLOADED_IMAGE });

      fireEvent.click(screen.getByRole('button', { name: '제거' }));

      expect(screen.getByRole('status')).toHaveTextContent(SAVED_NOTICE);
    });

    it('빈 상태 안내도 입력을 하면 사라진다', () => {
      renderPage({ onSaveDraft: () => '2026-11-03T05:32:00.000Z' });
      fireEvent.click(screen.getByRole('button', { name: '임시 저장' }));
      expect(screen.getByText('입력한 내용이 없어 임시 저장하지 않았어요.')).toBeInTheDocument();

      fill(/상품명/, '버터풍미 오징어채');

      expect(
        screen.queryByText('입력한 내용이 없어 임시 저장하지 않았어요.'),
      ).not.toBeInTheDocument();
    });

    describe('대표 이미지를 고르거나 제거하면 입력 없음 안내만 숨긴다', () => {
      const EMPTY_NOTICE = '입력한 내용이 없어 임시 저장하지 않았어요.';
      const PNG = new File(['png'], 'butter_squid.png', { type: 'image/png' });

      function renderEmptyAndSave(props: Partial<ProductCreatePageProps> = {}) {
        renderPage({ onSaveDraft: () => '2026-11-03T05:32:00.000Z', ...props });
        fireEvent.click(screen.getByRole('button', { name: '임시 저장' }));
        expect(screen.getByText(EMPTY_NOTICE)).toBeInTheDocument();
      }

      it('이미지를 고르면 사라진다', () => {
        renderEmptyAndSave();

        fireEvent.change(screen.getByLabelText('대표 이미지 파일'), { target: { files: [PNG] } });

        expect(screen.queryByText(EMPTY_NOTICE)).not.toBeInTheDocument();
      });

      it('이미지를 끌어 놓아도 사라진다', () => {
        renderEmptyAndSave();

        fireEvent.drop(screen.getByRole('button', { name: /대표 이미지를 끌어 놓거나/ }), {
          dataTransfer: { files: [PNG] },
        });

        expect(screen.queryByText(EMPTY_NOTICE)).not.toBeInTheDocument();
      });

      it('이미지를 제거하면 사라진다', () => {
        renderEmptyAndSave({ image: UPLOADED_IMAGE });

        fireEvent.click(screen.getByRole('button', { name: '제거' }));

        expect(screen.queryByText(EMPTY_NOTICE)).not.toBeInTheDocument();
      });

      it('허용하지 않는 파일은 이미지가 바뀌지 않아 안내가 남는다', () => {
        renderEmptyAndSave();

        fireEvent.change(screen.getByLabelText('대표 이미지 파일'), {
          target: { files: [new File(['gif'], 'a.gif', { type: 'image/gif' })] },
        });

        expect(screen.getByText(EMPTY_NOTICE)).toBeInTheDocument();
      });

      it('저장 성공 안내는 이미지를 바꿔도 남는다', () => {
        renderPage({
          onSaveDraft: () => '2026-11-03T05:32:00.000Z',
          initialValues: FILLED_VALUES,
          image: UPLOADED_IMAGE,
        });
        fireEvent.click(screen.getByRole('button', { name: '임시 저장' }));

        fireEvent.change(screen.getByLabelText('대표 이미지 파일'), { target: { files: [PNG] } });

        expect(screen.getByRole('status')).toHaveTextContent(/^임시 저장했어요/);
      });

      it('저장 실패 오류는 이미지를 바꾸거나 제거해도 남는다', () => {
        renderPage({
          onSaveDraft: () => null,
          initialValues: FILLED_VALUES,
          image: UPLOADED_IMAGE,
        });
        fireEvent.click(screen.getByRole('button', { name: '임시 저장' }));

        fireEvent.change(screen.getByLabelText('대표 이미지 파일'), { target: { files: [PNG] } });
        fireEvent.click(screen.getByRole('button', { name: '제거' }));

        expect(screen.getByRole('alert')).toHaveTextContent('임시 저장하지 못했어요');
      });
    });

    it('저장 실패 오류는 입력을 고쳐도 남는다(저장되지 않은 사실은 그대로라서)', () => {
      renderPage({ onSaveDraft: () => null, initialValues: FILLED_VALUES });
      fireEvent.click(screen.getByRole('button', { name: '임시 저장' }));

      fill(/상품명/, '버터풍미 오징어채 2종');

      expect(screen.getByRole('alert')).toHaveTextContent('임시 저장하지 못했어요');
    });
  });
});

describe('ROC-49 SCR-020 확정 및 진열 요청(결과 반영)', () => {
  const SUBMIT_BUTTON = /확정 및 진열 요청|요청하는 중/;

  function renderFinal(props: Partial<ProductCreatePageProps> = {}) {
    return renderPage({
      image: UPLOADED_IMAGE,
      initialValues: FILLED_VALUES,
      initialStep: 'final',
      initialIsAgreed: true,
      productCheck: { result: 'pass', hits: [], checkedAt: '2026-11-04T01:00:00Z' },
      ...props,
    });
  }

  function clickSubmit() {
    fireEvent.click(screen.getByRole('button', { name: SUBMIT_BUTTON }));
  }

  /** 응답을 직접 풀어 줄 수 있는 진열 요청. */
  function deferredSubmit() {
    let resolve!: (outcome: SubmitOutcome) => void;
    const promise = new Promise<SubmitOutcome>((done) => {
      resolve = done;
    });
    return { onSubmit: vi.fn(() => promise), resolve };
  }

  it('접수되면 완료(SCR-021)로 넘어간다', async () => {
    const { container } = renderFinal({ onSubmit: async () => ({ status: 'submitted' }) });

    clickSubmit();

    await screen.findByRole('heading', { name: '진열 요청을 보냈어요' });
    expect(container.querySelector('[data-screen-id="SCR-021"]')).toBeInTheDocument();
  });

  it('요청하는 동안 버튼을 막고 중복 클릭은 한 번만 보낸다', async () => {
    const submit = deferredSubmit();
    renderFinal({ onSubmit: submit.onSubmit });

    clickSubmit();
    clickSubmit();
    const busy = screen.getByRole('button', { name: /요청하는 중/ });
    expect(busy).toHaveAttribute('aria-busy', 'true');
    expect(busy).toHaveAttribute('aria-disabled', 'true');
    expect(screen.getByRole('button', { name: '수정' })).toHaveAttribute('aria-disabled', 'true');
    clickSubmit();
    expect(submit.onSubmit).toHaveBeenCalledTimes(1);

    await act(async () => submit.resolve({ status: 'submitted' }));

    expect(screen.getByRole('heading', { name: '진열 요청을 보냈어요' })).toBeInTheDocument();
  });

  it('실패하면 SCR-020에 머물며 서버 문구와 요청 ID를 보이고, 다시 누를 수 있다', async () => {
    const onSubmit = vi
      .fn<NonNullable<ProductCreatePageProps['onSubmit']>>()
      .mockResolvedValueOnce({
        status: 'failed',
        failure: {
          error: { message: '이미 심사 대기 중인 진열 요청이 있습니다.', requestId: 'req_409' },
          isDraftMissing: false,
        },
      })
      .mockResolvedValueOnce({ status: 'submitted' });
    renderFinal({ onSubmit });

    clickSubmit();

    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent('이미 심사 대기 중인 진열 요청이 있습니다.');
    expect(alert).toHaveTextContent('req_409');
    expect(
      screen.getByRole('heading', { name: '등록 전 마지막으로 확인해 주세요' }),
    ).toBeInTheDocument();
    expect(screen.getByRole('button', { name: '확정 및 진열 요청' })).toHaveAttribute(
      'aria-disabled',
      'false',
    );

    clickSubmit();

    await screen.findByRole('heading', { name: '진열 요청을 보냈어요' });
    expect(onSubmit).toHaveBeenCalledTimes(2);
  });

  it('요청이 예기치 않게 거부되면 다시 시도 문구를 보이고 머문다', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    renderFinal({ onSubmit: () => Promise.reject(new Error('boom')) });

    clickSubmit();

    expect(await screen.findByRole('alert')).toHaveTextContent(
      '서버와 연결하지 못했어요. 잠시 후 다시 시도해 주세요.',
    );
    expect(
      screen.getByRole('heading', { name: '등록 전 마지막으로 확인해 주세요' }),
    ).toBeInTheDocument();
  });

  it('금지어 검사 미통과(400 CONTENT_CHECK_FAILED)면 검사 미통과 상태(Figma 51:1061)로 바꾼다', async () => {
    const check: ProductCheck = {
      result: 'fail',
      hits: [{ text: '비비고', field: 'description', start: 0, end: 3 }],
      checkedAt: '2026-11-04T01:00:00Z',
    };
    renderFinal({
      onSubmit: async () => ({ status: 'failed', failure: { check, isDraftMissing: false } }),
    });

    clickSubmit();

    expect(await screen.findByText('최신 수정본 금지어 검사 미통과')).toBeInTheDocument();
    expect(screen.getByText(/‘비비고’ 감지/)).toBeInTheDocument();
    expect(screen.getByRole('alert')).toHaveTextContent(
      '검사를 통과하지 못해 진열 요청을 보낼 수 없어요.',
    );
    expect(screen.getByRole('button', { name: '확정 및 진열 요청' })).toHaveAttribute(
      'aria-disabled',
      'true',
    );
  });

  it('수정으로 돌아가 다시 저장하면 이전 진열 요청 오류를 지운다', async () => {
    const onRequestPreview = vi.fn(async (): Promise<PreviewSaveOutcome> => ({
      status: 'saved',
      productCheck: { result: 'pass', hits: [], checkedAt: '2026-11-04T02:00:00Z' },
    }));
    renderFinal({
      onRequestPreview,
      onSubmit: async () => ({
        status: 'failed',
        failure: { error: { message: '저장된 수정본이 없습니다.' }, isDraftMissing: false },
      }),
    });
    clickSubmit();
    await screen.findByText('저장된 수정본이 없습니다.');

    fireEvent.click(screen.getByRole('button', { name: '수정' }));
    fireEvent.click(screen.getByRole('button', { name: '최종 미리보기' }));
    await screen.findByRole('heading', { name: '등록 전 마지막으로 확인해 주세요' });

    expect(screen.queryByText('저장된 수정본이 없습니다.')).not.toBeInTheDocument();
  });
});

// TC 시나리오 없음: ROC-292 — 상품 상세 설명이 500자(앞뒤 공백 제외, 공백 포함)를 넘으면 초과를 표시하고 임시 저장·최종 미리보기(재요청은 재요청 진행)를 막는다(ADR-068)
describe('ROC-292 상품 상세 설명 500자 초과 표시와 진행 막기', () => {
  const OVER_MESSAGE = '상품 상세 설명은 500자 이내로 입력해 주세요.';

  function fillDescription(value: string) {
    fireEvent.change(descriptionBox(), { target: { value } });
  }

  function descriptionBox() {
    return screen.getByRole('textbox', { name: '상품 상세 설명' });
  }

  it('글자 수를 앞뒤 공백을 뺀 값으로 "n/500자"로 보인다', () => {
    renderPage({ initialValues: { ...FILLED_VALUES, description: '  가나 다  ' } });

    expect(screen.getByText('4/500자')).toBeInTheDocument();
    fillDescription('가'.repeat(120));
    expect(screen.getByText('120/500자')).toBeInTheDocument();
    expect(descriptionBox()).toHaveAccessibleDescription(/120\/500자/);
  });

  it('500자까지는 초과 표시 없이 임시 저장·최종 미리보기를 누를 수 있다', () => {
    const onSaveDraft = vi.fn(() => '2026-11-03T05:32:00.000Z');
    const onRequestPreview = vi.fn();
    renderPage({
      onSaveDraft,
      onRequestPreview,
      image: UPLOADED_IMAGE,
      initialValues: { ...FILLED_VALUES, description: `  ${'가'.repeat(500)}  ` },
    });

    expect(screen.getByText('500/500자')).toBeInTheDocument();
    expect(descriptionBox()).not.toHaveAttribute('aria-invalid');
    expect(screen.queryByText(OVER_MESSAGE)).not.toBeInTheDocument();
    const preview = screen.getByRole('button', { name: '최종 미리보기' });
    expect(preview).not.toHaveAttribute('aria-disabled', 'true');
    fireEvent.click(screen.getByRole('button', { name: '임시 저장' }));
    fireEvent.click(preview);
    expect(onSaveDraft).toHaveBeenCalledOnce();
    expect(onRequestPreview).toHaveBeenCalledOnce();
  });

  it('501자부터 초과 표시(오류 상태·문구·글자 수)를 보이고 임시 저장·최종 미리보기를 막는다', () => {
    const onSaveDraft = vi.fn(() => '2026-11-03T05:32:00.000Z');
    const onRequestPreview = vi.fn();
    renderPage({
      onSaveDraft,
      onRequestPreview,
      image: UPLOADED_IMAGE,
      initialValues: { ...FILLED_VALUES, description: '가'.repeat(501) },
    });

    expect(descriptionBox()).toHaveAttribute('aria-invalid', 'true');
    expect(screen.getByText(OVER_MESSAGE)).toBeInTheDocument();
    expect(screen.getByText('501/500자')).toBeInTheDocument();
    expect(descriptionBox()).toHaveAccessibleDescription(`${OVER_MESSAGE} 501/500자`);
    const save = screen.getByRole('button', { name: '임시 저장' });
    const preview = screen.getByRole('button', { name: '최종 미리보기' });
    expect(save).toHaveAttribute('aria-disabled', 'true');
    expect(preview).toHaveAttribute('aria-disabled', 'true');

    fireEvent.click(save);
    fireEvent.click(preview);
    expect(onSaveDraft).not.toHaveBeenCalled();
    expect(onRequestPreview).not.toHaveBeenCalled();
    expect(screen.queryByText(/임시 저장했어요/)).not.toBeInTheDocument();
  });

  it('막힌 버튼도 포커스를 받고, 막힌 이유를 버튼 설명으로 알린다(ROC-273 패턴)', () => {
    renderPage({ initialValues: { ...FILLED_VALUES, description: '가'.repeat(501) } });

    const reason =
      '상품 상세 설명이 500자를 넘었어요. 500자 이내로 줄이면 임시 저장과 최종 미리보기를 할 수 있어요.';
    for (const name of ['임시 저장', '최종 미리보기']) {
      const button = screen.getByRole('button', { name });
      button.focus();
      expect(button).toHaveFocus();
      expect(button).toHaveAccessibleDescription(reason);
    }
  });

  it('500자 이내로 줄이면 초과 표시가 사라지고 다시 진행할 수 있다', () => {
    const onRequestPreview = vi.fn();
    renderPage({
      onRequestPreview,
      image: UPLOADED_IMAGE,
      initialValues: { ...FILLED_VALUES, description: '가'.repeat(501) },
    });
    const preview = screen.getByRole('button', { name: '최종 미리보기' });
    expect(preview).toHaveAttribute('aria-disabled', 'true');

    fillDescription('가'.repeat(500));

    expect(descriptionBox()).not.toHaveAttribute('aria-invalid');
    expect(screen.queryByText(OVER_MESSAGE)).not.toBeInTheDocument();
    expect(preview).not.toHaveAttribute('aria-disabled', 'true');
    expect(preview).not.toHaveAccessibleDescription();
    expect(screen.getByRole('button', { name: '임시 저장' })).not.toHaveAttribute(
      'aria-disabled',
      'true',
    );
    fireEvent.click(preview);
    expect(onRequestPreview).toHaveBeenCalledOnce();
  });

  it('칸에 직접 입력해 넘기면 그때 막히고, 이모지는 1자로 센다', () => {
    renderPage({ initialValues: FILLED_VALUES });
    const preview = screen.getByRole('button', { name: '최종 미리보기' });

    fillDescription('😀'.repeat(500));
    expect(screen.getByText('500/500자')).toBeInTheDocument();
    expect(preview).not.toHaveAttribute('aria-disabled', 'true');

    fillDescription('😀'.repeat(501));
    expect(screen.getByText('501/500자')).toBeInTheDocument();
    expect(preview).toHaveAttribute('aria-disabled', 'true');
  });

  it('초과 상태에서 필수값이 비어 있어도 초과 문구가 먼저이고, 입력 전 막기 설명과 섞이지 않는다', () => {
    renderPage({ initialValues: { ...FILLED_VALUES, name: '', description: '가'.repeat(501) } });

    expect(screen.getByRole('button', { name: '최종 미리보기' })).toHaveAccessibleDescription(
      /500자를 넘었어요/,
    );
    expect(screen.queryByText(/하나라도 입력하면/)).not.toBeInTheDocument();
  });

  it('반려 재요청 화면(SCR-022)의 "수정하고 재요청"도 같은 규칙으로 막고 풀린다', () => {
    const onSubmit = vi.fn();
    const onRequestPreview = vi.fn();
    renderPage({
      resubmit: {
        rejectionReason: '소개문이 너무 길어요.',
        rejectedAt: '2026-10-26T00:00:00Z',
        cancelTo: '/biz/admin',
        onNewProduct: vi.fn(),
      },
      onRequestPreview,
      onSubmit,
      image: UPLOADED_IMAGE,
      initialValues: { ...FILLED_VALUES, description: '가'.repeat(501) },
    });

    const button = screen.getByRole('button', { name: '수정하고 재요청' });
    expect(button).toHaveAttribute('aria-disabled', 'true');
    expect(button).toHaveAccessibleDescription(
      '상품 상세 설명이 500자를 넘었어요. 500자 이내로 줄이면 수정하고 재요청할 수 있어요.',
    );
    fireEvent.click(button);
    expect(onRequestPreview).not.toHaveBeenCalled();
    expect(onSubmit).not.toHaveBeenCalled();

    fillDescription('가'.repeat(500));
    expect(button).not.toHaveAttribute('aria-disabled', 'true');
    fireEvent.click(button);
    expect(onRequestPreview).toHaveBeenCalledOnce();
  });
});
