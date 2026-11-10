import { describeFeature, loadFeature } from '@amiceli/vitest-cucumber';
import { cleanup, fireEvent, screen } from '@testing-library/react';
import { expect, test, vi } from 'vitest';
import { renderInRouter } from '../test/renderInRouter';
import { PRODUCT_CREATE_MESSAGES } from '../pages/biz/productCreateForm';
import type { ProductCreateFieldName } from '../pages/biz/productCreateForm';
import { ProductCreatePage } from '../pages/biz/ProductCreatePage';
import type { CategoryItem, ProductImageState } from '../pages/biz/productCreateTypes';

const feature = await loadFeature('./product-register.feature');

const CATEGORIES: CategoryItem[] = [
  {
    id: 1,
    parentCategoryId: null,
    depth: 1,
    name: '가공식품',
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

/** 대표 이미지는 올라가 있다(대표 이미지 누락은 TC-REG-019가 본다). */
const UPLOADED_IMAGE = {
  status: 'uploaded',
  selected: { name: 'snack.png', byteSize: 1000, previewUrl: 'blob:snack' },
  image: {
    id: '6f1c2a10-0000-4000-8000-000000000001',
    imageType: 'upload',
    mimeType: 'image/png',
    byteSize: 1000,
    url: 'https://images.example/product-images/6f1c2a10.png',
    createdAt: '2026-11-02T00:00:00Z',
  },
} as const satisfies ProductImageState;

interface FieldSpec {
  /** 칸을 찾는다. 칸 이름 뒤에 필수 표시가 붙으므로 정규식으로 찾고, 설명 칸은 이름이 겹쳐 역할로 찾는다. */
  find: () => HTMLElement;
  /** 채울 때 쓰는 값 */
  value: string;
  /** 비워 두면 안내가 붙는 칸(오류 문구 키) */
  errorKey: ProductCreateFieldName;
  /** 이 칸을 비울 때 함께 비워야 하는 칸(분류는 소분류가 중분류에 매인다) */
  alsoBlank?: () => HTMLElement;
}

/**
 * `.feature`의 빠진 항목 → 화면 칸. 화면에는 중분류·소분류 두 칸이 있다.
 * 서버가 저장하는 값은 소분류 id(categoryId)라 "카테고리"는 소분류 칸의 안내를 본다. 소분류는 중분류를 고른 뒤에야 고를 수 있어 둘 다 비운다.
 */
const FIELDS: Record<string, FieldSpec> = {
  상품명: {
    find: () => screen.getByLabelText(/상품명/),
    value: '버터풍미 오징어채',
    errorKey: 'name',
  },
  카테고리: {
    find: () => screen.getByLabelText(/소분류/),
    value: '101',
    errorKey: 'subCategoryId',
    alsoBlank: () => screen.getByLabelText(/중분류/),
  },
  '테스트 가격': {
    find: () => screen.getByLabelText(/테스트 가격/),
    value: '4,900',
    errorKey: 'price',
  },
  '용량/구성': {
    find: () => screen.getByLabelText(/용량/),
    value: '200g · 1개',
    errorKey: 'unitLabel',
  },
  '전체 중량': {
    find: () => screen.getByLabelText(/전체 중량/),
    value: '200',
    errorKey: 'totalAmount',
  },
  '핵심 특징': {
    find: () => screen.getByLabelText(/핵심 특징/),
    value: '버터 풍미',
    errorKey: 'keyFeatures',
  },
  '상품 설명': {
    find: () => screen.getByRole('textbox', { name: '상품 상세 설명' }),
    value: '고소한 오징어채.',
    errorKey: 'description',
  },
};

function lookupField(name: string): FieldSpec {
  const field = FIELDS[name];
  if (!field) throw new Error(`연결 코드에 없는 항목: ${name}`);
  return field;
}

function fill(control: HTMLElement, value: string) {
  fireEvent.change(control, { target: { value } });
}

// 시나리오가 모두 @todo면 describeFeature가 빈 묶음을 만들어 Vitest가 실패한다.
// @todo가 빠진 시나리오가 하나라도 생기면 describeFeature를 실행하고, 이 파일에 구현하지 않았으면 red가 된다.
if (feature.scenarii.every((scenario) => scenario.tags.has('todo'))) {
  test.todo(`${feature.name}: 모든 시나리오가 @todo`);
} else {
  describeFeature(feature, ({ AfterEachScenario, Background, ScenarioOutline }) => {
    AfterEachScenario(() => {
      cleanup();
    });

    // 로그인·등록 건 준비는 작성 화면 바깥(라우트 가드·컨테이너)의 일이다. 이 시나리오는 작성 화면(ProductCreatePage)만 그리므로 준비할 것이 없다.
    Background(({ Given, And }) => {
      Given('기업 {word} 계정으로 로그인해 있고', () => {});
      And('기업 {word}의 테스트 상품 등록 건 {word}이 있다', () => {});
    });

    ScenarioOutline(
      '필수 항목이 비어 있으면 그 칸에 안내가 보이고 최종 미리보기로 넘어가지 않는다',
      ({ Given, When, Then, And }, variables) => {
        const missing = lookupField(variables['빠진 항목']);
        const onRequestPreview = vi.fn();

        Given('상품 페이지 작성 화면에서 <빠진 항목>을 비워 두었고', () => {
          renderInRouter(
            <ProductCreatePage
              categories={CATEGORIES}
              priceReference={{ status: 'idle' }}
              onRequestPreview={onRequestPreview}
              image={UPLOADED_IMAGE}
            />,
          );
          // 중분류를 먼저 골라야 소분류 목록이 선다.
          fill(screen.getByLabelText(/중분류/), '10');
          for (const field of Object.values(FIELDS)) {
            if (field === missing) continue;
            fill(field.find(), field.value);
          }
          fill(missing.find(), '');
          if (missing.alsoBlank) fill(missing.alsoBlank(), '');
        });

        When('기업 {word}가 최종 미리보기로 넘어가려 하면', () => {
          fireEvent.click(screen.getByRole('button', { name: '최종 미리보기' }));
        });

        Then('<빠진 항목> 칸에 입력 안내가 보이고', () => {
          expect(missing.find()).toHaveAttribute('aria-invalid', 'true');
          expect(screen.getByText(PRODUCT_CREATE_MESSAGES[missing.errorKey])).toBeInTheDocument();
        });

        And('최종 미리보기 화면은 보이지 않는다', () => {
          // 통과했다면 작성 화면이 최종 미리보기로 바뀌며 onRequestPreview가 불린다. 작성 화면은 그대로 남는다.
          expect(onRequestPreview).not.toHaveBeenCalled();
          expect(screen.getByLabelText('상품 정보 입력')).toBeInTheDocument();
        });
      },
    );
  });
}
