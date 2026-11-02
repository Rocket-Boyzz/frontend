import { fireEvent, screen, within } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { renderInRouter } from '../../test/renderInRouter';
import { PRODUCT_CREATE_MESSAGES } from './productCreateForm';
import { ProductCreatePage, type ProductCreatePageProps } from './ProductCreatePage';
import type { CategoryItem, PriceStatsOk, ProductImageState } from './productCreateTypes';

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

const CATEGORIES: CategoryItem[] = [
  {
    id: 1,
    parentCategoryId: null,
    depth: 1,
    name: '가공식품',
    isOpen: true,
    sortOrder: 1,
    naverCategoryCode: '50000xxx',
  },
  {
    id: 10,
    parentCategoryId: 1,
    depth: 2,
    name: '과자/떡/베이커리',
    isOpen: true,
    sortOrder: 1,
    naverCategoryCode: '50000xxx',
  },
  {
    id: 11,
    parentCategoryId: 1,
    depth: 2,
    name: '면류',
    isOpen: true,
    sortOrder: 2,
    naverCategoryCode: '50000xxx',
  },
  {
    id: 102,
    parentCategoryId: 10,
    depth: 3,
    name: '쿠키',
    isOpen: true,
    sortOrder: 2,
    naverCategoryCode: '50000xxx',
  },
  {
    id: 101,
    parentCategoryId: 10,
    depth: 3,
    name: '스낵',
    isOpen: true,
    sortOrder: 1,
    naverCategoryCode: '50000xxx',
  },
  {
    id: 103,
    parentCategoryId: 10,
    depth: 3,
    name: '떡',
    isOpen: false,
    sortOrder: 3,
    naverCategoryCode: '50000xxx',
  },
  {
    id: 111,
    parentCategoryId: 11,
    depth: 3,
    name: '봉지라면',
    isOpen: true,
    sortOrder: 1,
    naverCategoryCode: '50000xxx',
  },
];

const STATS: PriceStatsOk = {
  categoryId: 101,
  status: 'ok',
  sampleCount: 12,
  avgPrice: 4350,
  refLowPrice: 1500,
  refHighPrice: 8900,
  methodVersion: 'v0-minmax',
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
    ]);
    expect(within(sub).getByRole('option', { name: '떡 (준비 중)' })).toBeDisabled();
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

    it('정상이면 평균·범위·비교 상품 수·비교 기준·갱신 시점을 보이고 테스트 가격은 채우지 않는다', () => {
      renderPage({ priceReference: { status: 'ok', stats: STATS } });
      expect(
        screen.getByText(
          '가격 참고(같은 소분류 기준): 평균 4,350원 · 범위 1,500~8,900원 · 비교 상품 12개 · 갱신 2026. 10. 20.',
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

  describe('입력 오류', () => {
    it('아무것도 입력하지 않았으면 최종 미리보기를 누를 수 없다', () => {
      renderPage();
      expect(screen.getByRole('button', { name: '최종 미리보기' })).toBeDisabled();
    });

    it('최종 미리보기를 누르면 빈 필수 칸에 오류를 표시하고 입력한 값은 유지한다', () => {
      const onRequestPreview = vi.fn();
      renderPage({ onRequestPreview });

      fill(/상품명/, '버터풍미 오징어채');
      fill(/검색 키워드/, '오징어채, 버터');
      fireEvent.click(screen.getByRole('button', { name: '최종 미리보기' }));

      expect(onRequestPreview).not.toHaveBeenCalled();
      expect(screen.getByRole('alert')).toHaveTextContent(
        '진열 요청 전에 확인해 주세요: 중분류, 테스트 가격, 소분류, 용량·구성, 핵심 특징, 상세 설명, 대표 이미지가 비어 있어요.',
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

    it('가격 참고가 정상이면 가격 오류 문구에 평균과 범위를 함께 보인다', () => {
      renderPage({
        priceReference: { status: 'ok', stats: STATS },
        initialValues: { name: '버터풍미 오징어채' },
        initialHasSubmitAttempt: true,
      });
      expect(
        screen.getByText(
          '테스트 가격을 100원 이상으로 입력해 주세요. 가격 참고: 평균 4,350원 · 범위 1,500~8,900원',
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
        keywords: [],
        unitLabel: '200g · 1개',
        keyFeatures: '버터 풍미',
        description: '고소한 오징어채.',
        mainProductImageId: UPLOADED_IMAGE.image.id,
      });
    });
  });

  // jsdom은 CSS를 적용하지 않아, 모바일(xl 미만)·데스크톱 전용 요소는 클래스로 확인한다. 실제 모양은 브라우저에서 비교했다.
  describe('모바일 문구(Figma 53:1312)', () => {
    it('가격 참고 정상 문구는 모바일에서 짧은 형식, 데스크톱에서 전체 형식으로 보인다', () => {
      renderPage({ priceReference: { status: 'ok', stats: STATS } });
      expect(screen.getByText('가격 참고: 평균 4,350원 · 범위 1,500~8,900원 · 12개')).toHaveClass(
        'xl:hidden',
      );
      expect(
        screen.getByText(
          '가격 참고(같은 소분류 기준): 평균 4,350원 · 범위 1,500~8,900원 · 비교 상품 12개 · 갱신 2026. 10. 20.',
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
