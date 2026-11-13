import { describeFeature, loadFeature } from '@amiceli/vitest-cucumber';
import { cleanup, fireEvent, screen, waitFor, within } from '@testing-library/react';
import { expect, type MockInstance, vi } from 'vitest';
import { clearSession, signIn } from '../auth/session';
import { formatPrice } from '../components/shop/formatPrice';
import { resetEventTrackerForTest } from '../events/trackEvent';
import { bizProductEditPath } from '../pages/biz/bizProductPaths';
import {
  MOCK_REJECTED_DRAFT_DETAIL,
  MOCK_REJECTED_DRAFT_ID,
} from '../pages/biz/companyProductMocks';
import { MOCK_IDEA_ANALYSIS_RESULT } from '../pages/biz/ideaAnalysisMocks';
import { IDEA_ANALYSIS_STORAGE_KEY } from '../pages/biz/ideaAnalysisStorage';
import { MOCK_PRICE_STATS } from '../pages/biz/productCreateMocks';
import { makeAccessToken } from '../test/accessTokens';
import { serveCompanyProductsApi } from '../test/companyProductsApi';
import type { MockApiCall, MockApiReply } from '../test/mockApi';
import { renderInRouter } from '../test/renderInRouter';
import { renderWithRoute, TEST_AUTH_STATES } from '../test/renderWithRoute';
import { shortenPollInterval } from '../test/shortenPollInterval';
import { PRODUCT_CREATE_MESSAGES } from '../pages/biz/productCreateForm';
import { ProductCreatePage } from '../pages/biz/ProductCreatePage';
import type {
  CategoryItem,
  PriceStatsOk,
  ProductImageState,
} from '../pages/biz/productCreateTypes';

type ProductCreateFieldName = keyof typeof PRODUCT_CREATE_MESSAGES;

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

/** 가격 참고 정보를 `.feature`의 숫자로 만든다. 단위는 g(분류 단위), 기준 시점은 고정 날짜다. */
const COMPUTED_AT = '2026-11-03T01:02:03Z';
const COMPUTED_DATE_TEXT = '2026. 11. 03.';

function formatWon(amount: number): string {
  return `${amount.toLocaleString('ko-KR')}원`;
}

/** 대표 이미지는 비어 있고 나머지 필수 칸은 모두 채운 작성 화면. */
function renderPageWithoutImage() {
  renderInRouter(<ProductCreatePage categories={CATEGORIES} priceReference={{ status: 'idle' }} />);
  fill(screen.getByLabelText(/중분류/), '10');
  for (const field of Object.values(FIELDS)) fill(field.find(), field.value);
}

/** 최종 미리보기(SCR-020)가 나타났는지. 작성 화면이 최종 미리보기로 바뀌면 이 제목이 보인다. */
function isFinalPreviewShown(): boolean {
  return screen.queryByRole('heading', { name: '등록 전 마지막으로 확인해 주세요' }) !== null;
}

/** 작성 화면이 그려졌는지. 빈 화면이라서 칸이 없는 것과 구분하려고 없음을 확인하기 전에 본다. */
function expectCreatePageShown() {
  expect(screen.getByLabelText('상품 정보 입력')).toBeInTheDocument();
  expect(screen.getByLabelText(/상품명/)).toBeInTheDocument();
}

/** 입력칸·선택칸 역할. 버튼은 입력 칸이 아니라 뺀다. */
const INPUT_ROLES = [
  'textbox',
  'searchbox',
  'checkbox',
  'radio',
  'combobox',
  'listbox',
  'spinbutton',
  'switch',
  'slider',
] as const;

/*
 * 앱 라우트를 거치는 시나리오가 쓰는 가짜 백엔드와 화면 도우미.
 * 기업 상품 관리·반려 재요청 응답은 공용 가짜 서버(serveCompanyProductsApi)가 주고, 여기서는 그 밖의 요청만 더한다.
 */
const NEW_DRAFT_ID = '5f6d3e1a-8b2c-4d7e-9a10-3c4b5d6e7f80';
/** 승인된 등록 건(목 데이터 "버터풍미 오징어채")의 상품 id. `.feature`의 D1 중 approved인 경우다. */
const APPROVED_PRODUCT_ID = 'b2000000-0000-4000-8000-000000000003';
const APPROVED_PRODUCT_NAME = '버터풍미 오징어채';
/** `.feature`의 반려된 D1. 목 데이터의 반려 건이다. */
const REJECTED_DRAFT_NAME = '저당 초코 그래놀라바';
/**
 * `.feature`의 기업 이름(K) → 테스트 기업의 실제 이름. 가짜 서버는 상품 상세 응답에 이 이름을 실어 보내므로,
 * 화면이 응답의 기업 이름을 그리면 "기업 K의 이름은 보이지 않는다"가 실패한다.
 */
const COMPANY_NAMES: Record<string, string> = { K: '가온식품' };
const APPROVED_PRODUCT_COMPANY = {
  id: '1f0e8c52-0000-4000-8000-000000000001',
  name: COMPANY_NAMES.K,
};
/** 가짜 서버가 문구 검사에서 걸러 내는 단어. 실제 금지어 목록은 서버가 정한다. */
const FORBIDDEN_WORDS = ['신라면'];

interface RegisterSettings {
  /** 소분류 101의 100g당 중앙값(원). 없으면 목 통계를 쓴다. */
  medianPrice?: number;
  /** 반려된 D1의 반려 사유. 없으면 목 사유를 쓴다. */
  rejectionReason?: string;
}

const UPLOADED_IMAGE_BODY = {
  id: '6f1c2a10-0000-4000-8000-000000000001',
  imageType: 'upload',
  mimeType: 'image/png',
  byteSize: 3,
  url: '',
  createdAt: '2026-11-03T01:00:00Z',
};

/** 수정본 저장 응답의 문구 검사. 소개문에 금지어가 있으면 fail과 걸린 표현·위치를 돌려준다. */
function checkDescription(description: string) {
  const hits = FORBIDDEN_WORDS.filter((word) => description.includes(word)).map((word) => ({
    text: word,
    field: 'description',
    start: description.indexOf(word),
    end: description.indexOf(word) + word.length,
  }));
  return {
    result: hits.length > 0 ? 'fail' : 'pass',
    hits,
    checkedAt: '2026-11-03T01:00:01Z',
  };
}

/** 아이디어 분석(1차) 접수·작업 조회. 접수하면 작업 조회 첫 응답에서 바로 완료된다. */
const IDEA_JOB_ID = 'job-1';
function replyIdeaAnalysis(call: MockApiCall, path: string): MockApiReply | undefined {
  if (call.method === 'POST' && path === '/idea-analyses') {
    return {
      status: 202,
      data: {
        jobId: IDEA_JOB_ID,
        type: 'idea_analysis',
        status: 'CREATED',
        statusUrl: `/api/v1/ai-jobs/${IDEA_JOB_ID}`,
      },
    };
  }
  if (call.method === 'GET' && path === `/ai-jobs/${IDEA_JOB_ID}`) {
    return {
      status: 200,
      data: {
        jobId: IDEA_JOB_ID,
        type: 'idea_analysis',
        status: 'COMPLETED',
        result: MOCK_IDEA_ANALYSIS_RESULT,
      },
    };
  }
  return undefined;
}

/** 새 등록 건 만들기·수정본 저장·진열 요청. 반려 건(D1)의 수정본 저장·진열 요청은 공용 가짜 서버가 받는다. */
function replyNewDraft(call: MockApiCall, path: string): MockApiReply | undefined {
  if (call.method === 'POST' && path === '/product-images') {
    return { status: 201, data: UPLOADED_IMAGE_BODY };
  }
  if (call.method === 'POST' && path === '/product-drafts') {
    return { status: 201, data: { id: NEW_DRAFT_ID, entryPath: 'direct', status: 'draft' } };
  }
  if (call.method === 'POST' && path === `/product-drafts/${NEW_DRAFT_ID}/revisions`) {
    const { description } = call.body as { description: string };
    return {
      status: 201,
      data: {
        id: 'rev-1',
        revisionNo: 1,
        productCheck: checkDescription(description),
        createdAt: '2026-11-03T01:00:01Z',
      },
    };
  }
  return undefined;
}

/**
 * 시나리오가 쓰는 가짜 백엔드. settings는 요청이 올 때마다 읽어, 시나리오가 화면을 그린 뒤에 값을 바꿔도 반영된다.
 * 반려된 D1은 진열을 다시 요청하기 전까지 settings의 반려 사유로 돌려주고, 요청한 뒤에는 공용 가짜 서버가 승인 대기로 돌려준다.
 */
function serveRegister(settings: () => RegisterSettings) {
  let isResubmitted = false;
  return serveCompanyProductsApi({
    override: (call) => {
      const path = call.url.split('?')[0];
      const { medianPrice, rejectionReason } = settings();
      if (call.method === 'POST' && path === '/events') {
        return { status: 202, data: { saved: [], duplicates: [] } };
      }
      if (call.method === 'GET' && path === `/products/${APPROVED_PRODUCT_ID}`) {
        return {
          status: 200,
          data: {
            id: APPROVED_PRODUCT_ID,
            productType: 'upcoming',
            categoryId: 101,
            name: APPROVED_PRODUCT_NAME,
            price: 4900,
            unitLabel: '200g · 1개',
            imageUrl: '',
            description: '고소한 오징어채.',
            // 백엔드 응답에는 기업 필드가 없다(ProductDetail 타입). 화면이 새어 나오게 그릴 때를 잡으려고 여분 필드로 싣는다.
            company: APPROVED_PRODUCT_COMPANY,
          },
        };
      }
      if (call.method === 'GET' && path === '/categories/101/price-stats' && medianPrice) {
        return {
          status: 200,
          data: { ...MOCK_PRICE_STATS[101], medianPrice },
        };
      }
      if (
        call.method === 'GET' &&
        path === `/product-drafts/${MOCK_REJECTED_DRAFT_ID}` &&
        !isResubmitted &&
        rejectionReason !== undefined
      ) {
        return {
          status: 200,
          data: {
            ...MOCK_REJECTED_DRAFT_DETAIL,
            reviews: [{ ...MOCK_REJECTED_DRAFT_DETAIL.reviews[0], reason: rejectionReason }],
          },
        };
      }
      if (call.method === 'POST' && path === `/product-drafts/${MOCK_REJECTED_DRAFT_ID}/submit`) {
        isResubmitted = true;
        return undefined;
      }
      return replyNewDraft(call, path) ?? replyIdeaAnalysis(call, path);
    },
  });
}

/** 상품 페이지 작성 화면에 채울 값. */
const FORM_VALUES = {
  name: '버터풍미 오징어채',
  midCategoryId: '10',
  subCategoryId: '101',
  price: '4900',
  unitLabel: '200g · 1개',
  totalAmount: '200',
  keyFeatures: '버터 풍미',
  description: '고소한 오징어채.',
};
type FormValues = typeof FORM_VALUES;

/** 기업 K로 상품 등록 시작 화면(/biz/create)을 연다. 시작 방식 탭이 보이면 시작 화면이다. */
async function openCreateStart() {
  vi.spyOn(window, 'scrollTo').mockImplementation(() => {});
  renderWithRoute('/biz/create', TEST_AUTH_STATES.company);
  await screen.findAllByRole('group', { name: '시작 방식' });
}

function chooseCreateRoute(label: string) {
  fireEvent.click(screen.getByRole('button', { name: label }));
}

/** 상품 페이지 작성 화면(바로 만들기)을 연다. */
async function openDirectCreatePage() {
  await openCreateStart();
  chooseCreateRoute('2차 · 상품 페이지 바로 만들기');
  await screen.findByRole('option', { name: '과자/떡/베이커리' });
}

/** 작성 화면의 필수 칸을 채운다. 값을 바꿀 칸만 넘긴다. */
function fillCreatePage(values: Partial<FormValues> = {}) {
  const next = { ...FORM_VALUES, ...values };
  fill(screen.getByLabelText(/상품명/), next.name);
  fill(screen.getByLabelText(/중분류/), next.midCategoryId);
  fill(screen.getByLabelText(/소분류/), next.subCategoryId);
  fill(screen.getByLabelText(/테스트 가격/), next.price);
  fill(screen.getByLabelText(/용량/), next.unitLabel);
  fill(screen.getByLabelText(/전체 중량/), next.totalAmount);
  fill(screen.getByLabelText(/핵심 특징/), next.keyFeatures);
  fill(screen.getByRole('textbox', { name: '상품 상세 설명' }), next.description);
}

/** jsdom에는 URL.createObjectURL이 없다. 미리보기 주소를 만드는 두 함수를 시나리오 동안만 대신한다. */
const OBJECT_URL_KEYS = ['createObjectURL', 'revokeObjectURL'] as const;
const ORIGINAL_OBJECT_URL = {
  createObjectURL: URL.createObjectURL as typeof URL.createObjectURL | undefined,
  revokeObjectURL: URL.revokeObjectURL as typeof URL.revokeObjectURL | undefined,
};

function mockObjectUrl() {
  Object.assign(URL, { createObjectURL: vi.fn(() => 'blob:snack'), revokeObjectURL: vi.fn() });
}

/** 시나리오가 끝나면 원래 값(없었으면 없는 상태)으로 되돌린다. */
function restoreObjectUrl() {
  for (const key of OBJECT_URL_KEYS) {
    const original = ORIGINAL_OBJECT_URL[key];
    if (original === undefined) Reflect.deleteProperty(URL, key);
    else Object.assign(URL, { [key]: original });
  }
}

/** png 대표 이미지를 고르고 올리기가 끝날 때까지 기다린다. */
async function uploadPngImage(name = 'snack.png') {
  mockObjectUrl();
  const file = new File(['png'], name, { type: 'image/png' });
  fireEvent.change(screen.getByLabelText('대표 이미지 파일'), { target: { files: [file] } });
  await waitFor(() => expect(screen.queryByText(/올리는 중이에요/)).not.toBeInTheDocument());
}

const FINAL_PREVIEW_HEADING = '등록 전 마지막으로 확인해 주세요';

function clickPreviewButton() {
  fireEvent.click(screen.getByRole('button', { name: '최종 미리보기' }));
}

/** 소비자로 로그인한 상태로 이벤트를 보내려면 요청 토큰과 같은 세션이 있어야 한다. */
function signInSessionAsConsumer() {
  signIn({
    role: 'consumer',
    accessToken: makeAccessToken({ role: 'consumer', sub: 'consumer-1' }),
    profileComplete: true,
    consumer: { id: 'consumer-1', nickname: '소비자', ageGroup: '20s', gender: 'female' },
  });
}

/** 소비자가 진열된 상품(승인된 D1)의 상세 화면에 들어간다. */
async function openApprovedProductDetail() {
  signInSessionAsConsumer();
  renderWithRoute(`/shop/products/${APPROVED_PRODUCT_ID}`, TEST_AUTH_STATES.consumerComplete);
  await screen.findByRole('heading', { level: 1, name: APPROVED_PRODUCT_NAME });
}

/** 반려된 D1의 반려 수정 화면(SCR-022)을 연다. */
async function openRejectedDraftEdit() {
  renderWithRoute(bizProductEditPath(MOCK_REJECTED_DRAFT_ID), TEST_AUTH_STATES.company);
  await screen.findByRole('form', { name: '상품 정보 입력' });
}

/** 테스트 가격 예시의 입력값. 비어 있음은 아무것도 넣지 않는다. */
const PRICE_INPUTS: Record<string, string> = { '비어 있음': '', '1500원': '1500' };

describeFeature(feature, ({ AfterEachScenario, Background, Scenario, ScenarioOutline }) => {
  let server: ReturnType<typeof serveRegister> | undefined;
  let settings: RegisterSettings = {};
  let timerSpy: MockInstance<typeof setTimeout> | undefined;

  AfterEachScenario(() => {
    cleanup();
    server?.restore();
    server = undefined;
    timerSpy?.mockRestore();
    timerSpy = undefined;
    restoreObjectUrl();
    settings = {};
    vi.restoreAllMocks();
    clearSession();
    resetEventTrackerForTest();
    window.localStorage.clear();
  });

  // 로그인·등록 건 준비는 작성 화면 바깥(라우트 가드·컨테이너)의 일이다. 작성 화면(ProductCreatePage)만 그리는 시나리오는 준비할 것이 없다.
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

  Scenario(
    '가격 참고 정보는 산출 상품 수·비교 기준·기준 시점과 함께 보인다',
    ({ Given, When, Then, And }) => {
      let reference: PriceStatsOk;

      Given(
        '가격 참고 정보가 100g당 중앙값 {int}원, 참고 범위 {int}원~{int}원, 산출 상품 수 {int}개로 와 있고',
        (_, median: number, lower: number, upper: number, sampleCount: number) => {
          reference = {
            categoryId: 101,
            status: 'ok',
            sampleCount,
            medianPrice: median,
            p25Price: lower,
            p75Price: upper,
            methodVersion: 'v1-per100-median-iqr',
            amountUnit: 'g',
            computedAt: COMPUTED_AT,
          };
        },
      );

      When('기업 {word}가 가격 참고 정보를 보면', () => {
        renderInRouter(
          <ProductCreatePage
            categories={CATEGORIES}
            priceReference={{ status: 'ok', stats: reference }}
          />,
        );
      });

      // 데스크톱 문구(비교 기준·기준 시점이 있는 쪽)로 본다. 모바일은 짧은 문구라 둘이 다르다.
      Then('100g당 중앙값과 참고 범위가 보이고', () => {
        const text = screen.getByText(/^가격 참고\(같은 소분류 기준\)/);
        expect(text).toHaveTextContent(`100g당 중앙값 ${formatWon(reference.medianPrice)}`);
        expect(text).toHaveTextContent(
          `25~75% ${reference.p25Price.toLocaleString('ko-KR')}~${formatWon(reference.p75Price)}`,
        );
      });

      // 단계 문장의 괄호는 실행기가 정규식으로 읽어서 \( \)로 쓴다.
      And(
        String.raw`산출 상품 수 {int}개, 비교 기준\(같은 소분류\), 기준 시점\(날짜\)이 함께 보인다`,
        (_, sampleCount: number) => {
          const text = screen.getByText(/^가격 참고\(같은 소분류 기준\)/);
          expect(text).toHaveTextContent(`비교 상품 ${sampleCount}개`);
          expect(text).toHaveTextContent('같은 소분류 기준');
          expect(text).toHaveTextContent(`기준 시점 ${COMPUTED_DATE_TEXT}`);
        },
      );
    },
  );

  Scenario(
    '가격 참고 정보를 산출할 수 없으면 가격 대신 산출 불가 안내가 보인다',
    ({ Given, When, Then, And }) => {
      let sampleCount = 0;

      Given('가격 참고 정보가 산출 불가, 산출 상품 수 {int}개로 와 있고', (_, count: number) => {
        sampleCount = count;
      });

      When('기업 {word}가 가격 참고 정보를 보면', () => {
        renderInRouter(
          <ProductCreatePage
            categories={CATEGORIES}
            priceReference={{ status: 'insufficient', sampleCount }}
          />,
        );
      });

      Then('산출할 수 없다는 안내와 산출 상품 수 {int}개가 보이고', (_, count: number) => {
        expect(
          screen.getByText(new RegExp(`${count}개뿐이라 가격 참고를 계산할 수 없어요`)),
        ).toBeInTheDocument();
      });

      And('100g당 가격은 보이지 않는다', () => {
        expect(screen.queryByText(/100g당/)).not.toBeInTheDocument();
      });
    },
  );

  Scenario(
    '대표 이미지를 올리지 않으면 최종 미리보기로 넘어가지 않는다',
    ({ Given, When, Then, And }) => {
      Given('상품 페이지 작성 화면에서 대표 이미지를 비워 두었고', renderPageWithoutImage);

      When('기업 {word}가 최종 미리보기로 넘어가려 하면', () => {
        fireEvent.click(screen.getByRole('button', { name: '최종 미리보기' }));
      });

      Then('대표 이미지 칸에 입력 안내가 보이고', () => {
        expect(
          screen.getByText('대표 이미지가 없으면 진열 요청을 할 수 없어요. 이미지를 올려 주세요.'),
        ).toBeInTheDocument();
        expect(screen.getByRole('button', { name: /대표 이미지를 끌어 놓거나/ })).toHaveAttribute(
          'aria-invalid',
          'true',
        );
      });

      And('최종 미리보기 화면은 보이지 않는다', () => {
        expect(isFinalPreviewShown()).toBe(false);
        expect(screen.getByLabelText('상품 정보 입력')).toBeInTheDocument();
      });
    },
  );

  Scenario(
    '상품 페이지 작성 화면에 선택 옵션과 묶음 구성 입력 칸이 없다',
    ({ When, Then, And }) => {
      When('기업 {word}가 상품 페이지 작성 화면을 열면', () => {
        renderInRouter(
          <ProductCreatePage categories={CATEGORIES} priceReference={{ status: 'idle' }} />,
        );
      });

      // 입력 칸(요소)만 본다. 안내 문구("맛·색상 옵션은 받지 않아요" 등)는 글자라 칸이 아니다.
      Then('맛·색상 같은 선택 옵션 입력 칸은 보이지 않고', () => {
        expectCreatePageShown();
        for (const role of INPUT_ROLES) {
          expect(screen.queryByRole(role, { name: /옵션|맛|색상/ })).not.toBeInTheDocument();
        }
      });

      And('묶음·구성 상품 추가 칸은 보이지 않는다', () => {
        expectCreatePageShown();
        for (const role of [...INPUT_ROLES, 'button'] as const) {
          expect(
            screen.queryByRole(role, { name: /묶음|구성 상품|상품 추가|세트/ }),
          ).not.toBeInTheDocument();
        }
      });
    },
  );

  // 첫 화면은 시작 방식 탭이 정한다. 1차 탭은 처음부터 눌려 있어 한 줄 소개 입력(SCR-017)이고, 2차 탭을 고르면 작성 화면(SCR-019)이다.
  ScenarioOutline(
    '고른 진입 경로에 따라 첫 입력 화면이 다르다',
    ({ Given, When, Then }, variables) => {
      Given('기업 {word}가 상품 등록 시작 화면에 있고', openCreateStart);

      When('기업 {word}가 "<진입 경로>"를 고르면', () => {
        chooseCreateRoute(variables['진입 경로']);
      });

      Then('<첫 화면>이 보인다', () => {
        const firstScreen = variables['첫 화면'];
        if (firstScreen === '한 줄 소개 입력 화면') {
          expect(screen.getByLabelText(/상품 한 줄 소개/)).toBeInTheDocument();
        } else if (firstScreen === '상품 페이지 작성 화면') {
          expect(screen.getByLabelText('상품 정보 입력')).toBeInTheDocument();
        } else {
          throw new Error(`연결 코드에 없는 첫 화면: ${firstScreen}`);
        }
      });
    },
  );

  Scenario(
    '상품 페이지 바로 만들기는 1차 분석 없이 상품 페이지 작성으로 간다',
    ({ Given, When, Then, And }) => {
      // 이전에 받아 둔 1차 분석 결과가 브라우저에 남아 있어도 바로 만들기에는 쓰이지 않아야 한다.
      Given('기업 {word}가 상품 등록 시작 화면에 있고', async () => {
        window.localStorage.setItem(
          IDEA_ANALYSIS_STORAGE_KEY,
          JSON.stringify(MOCK_IDEA_ANALYSIS_RESULT),
        );
        await openCreateStart();
      });

      When('기업 {word}가 "2차 · 상품 페이지 바로 만들기"를 고르면', () => {
        chooseCreateRoute('2차 · 상품 페이지 바로 만들기');
      });

      Then('상품 페이지 작성 화면이 보이고', () => {
        expect(screen.getByLabelText('상품 정보 입력')).toBeInTheDocument();
      });

      And('1차 분석 결과는 보이지 않는다', () => {
        expect(screen.queryByText(/1차 분석 결과를 불러왔어요/)).not.toBeInTheDocument();
        expect(document.querySelector('[data-screen-id="SCR-018"]')).not.toBeInTheDocument();
        expect(screen.getByText(/1차 분석 없이 바로 작성합니다/)).toBeInTheDocument();
        expect(screen.getByLabelText(/중분류/)).toHaveValue('');
      });
    },
  );

  ScenarioOutline(
    '가격 참고 정보가 보여도 테스트 가격 칸은 기업이 입력한 값 그대로다',
    ({ Given, When, Then, And }, variables) => {
      const enteredPrice = PRICE_INPUTS[variables['입력한 가격']];
      if (enteredPrice === undefined)
        throw new Error(`연결 코드에 없는 가격: ${variables['입력한 가격']}`);

      Given('상품 페이지 작성 화면의 테스트 가격 칸이 <입력한 가격>이고', async () => {
        server = serveRegister(() => settings);
        await openDirectCreatePage();
        if (enteredPrice) fill(screen.getByLabelText(/테스트 가격/), enteredPrice);
      });

      And('세부 카테고리 {word}의 100g당 중앙값이 {int}원이고', (_, __: string, median: number) => {
        settings.medianPrice = median;
      });

      When('기업이 세부 카테고리 {word}를 고르면', () => {
        fill(screen.getByLabelText(/중분류/), FORM_VALUES.midCategoryId);
        fill(screen.getByLabelText(/소분류/), FORM_VALUES.subCategoryId);
      });

      Then('가격 참고 정보에 100g당 중앙값 {int}원이 보이고', async (_, median: number) => {
        expect(
          await screen.findByText(
            new RegExp(`^가격 참고\\(같은 소분류 기준\\): 100g당 중앙값 ${formatWon(median)}`),
          ),
        ).toBeInTheDocument();
      });

      And('테스트 가격 칸은 <입력한 가격> 그대로다', () => {
        expect(screen.getByLabelText(/테스트 가격/)).toHaveValue(enteredPrice);
      });
    },
  );

  Scenario('대표 이미지를 올리면 미리보기로 보인다', ({ Given, When, Then }) => {
    Given('기업 {word}가 상품 페이지 작성 화면에 있고', async () => {
      server = serveRegister(() => settings);
      await openDirectCreatePage();
    });

    When('기업 {word}가 png 대표 이미지를 올리면', () => uploadPngImage());

    Then('올린 대표 이미지가 미리보기로 보인다', () => {
      expect(screen.getByText('snack.png')).toBeInTheDocument();
      expect(
        within(screen.getByRole('region', { name: /미리보기/ })).getByRole('img'),
      ).toHaveAttribute('src', 'blob:snack');
    });
  });

  Scenario(
    '금지어가 들어간 상품은 최종 미리보기로 넘어가지 못하고 걸린 표현이 보인다',
    ({ Given, When, Then, And }) => {
      Given(
        '상품 페이지 작성 화면에서 소개문에 {string}을 넣었고',
        async (_, description: string) => {
          server = serveRegister(() => settings);
          await openDirectCreatePage();
          fillCreatePage({ description });
          await uploadPngImage();
        },
      );

      // 화면은 수정본을 저장하고 검사 결과를 받아, 걸리면 작성 화면에 머문다.
      When('기업 {word}가 최종 미리보기로 넘어가려 하면', async () => {
        clickPreviewButton();
        await screen.findByText(/금지어 감지/);
      });

      Then('걸린 표현 {string}이 보이고', (_, word: string) => {
        expect(screen.getByText(new RegExp(`금지어 감지: ‘${word}’`))).toBeInTheDocument();
      });

      And('최종 미리보기 화면은 보이지 않는다', () => {
        expect(isFinalPreviewShown()).toBe(false);
        expect(screen.getByLabelText('상품 정보 입력')).toBeInTheDocument();
      });
    },
  );

  // 1차 경로는 한 줄 소개를 분석한 결과를 채워 작성 화면으로 온다. 입력한 값이 결과 채움을 덮어써 최종 미리보기에 그대로 나와야 한다.
  ScenarioOutline(
    '두 진입 경로 모두 최종 미리보기에 입력한 상품 정보가 그대로 보인다',
    ({ Given, When, Then }, variables) => {
      Given('기업 {word}가 "<진입 경로>"로 상품 페이지를 작성했고', async () => {
        server = serveRegister(() => settings);
        if (variables['진입 경로'] === '아이디어 분석부터') {
          // 작업 조회 간격(2초)만 줄여 첫 결과를 2초 넘게 기다리지 않는다.
          timerSpy = shortenPollInterval();
          await openCreateStart();
          fill(screen.getByLabelText(/상품 한 줄 소개/), '버터 맛 오징어채');
          fireEvent.click(screen.getByRole('button', { name: /1차 분석 시작/ }));
          fireEvent.click(
            await screen.findByRole('button', { name: '이 정보로 상품 페이지 만들기' }),
          );
          await screen.findByRole('option', { name: '과자/떡/베이커리' });
        } else if (variables['진입 경로'] === '상품 페이지 바로 만들기') {
          await openDirectCreatePage();
        } else {
          throw new Error(`연결 코드에 없는 진입 경로: ${variables['진입 경로']}`);
        }
        fillCreatePage();
        await uploadPngImage();
      });

      When('기업 {word}가 최종 미리보기를 열면', async () => {
        clickPreviewButton();
        await screen.findByRole('heading', { name: FINAL_PREVIEW_HEADING });
      });

      Then('상품명·테스트 가격·용량/구성·상품 설명·대표 이미지가 입력한 값 그대로 보인다', () => {
        const preview = within(screen.getByRole('region', { name: FINAL_PREVIEW_HEADING }));
        expect(preview.getByText(FORM_VALUES.name)).toBeInTheDocument();
        expect(preview.getByText(formatPrice(Number(FORM_VALUES.price)))).toBeInTheDocument();
        expect(preview.getByText(FORM_VALUES.unitLabel)).toBeInTheDocument();
        expect(preview.getByText(FORM_VALUES.description)).toBeInTheDocument();
        expect(preview.getByRole('img', { name: '대표 이미지' })).toHaveAttribute(
          'src',
          'blob:snack',
        );
      });
    },
  );

  Scenario('고친 상품 정보가 최종 미리보기에 반영된다', ({ Given, When, Then }) => {
    Given(
      '상품 페이지 작성 화면에서 상품명을 {string}에서 {string}으로 고쳤고',
      async (_, before: string, after: string) => {
        server = serveRegister(() => settings);
        await openDirectCreatePage();
        fillCreatePage({ name: before });
        await uploadPngImage();
        fill(screen.getByLabelText(/상품명/), after);
      },
    );

    When('기업 {word}가 최종 미리보기를 열면', async () => {
      clickPreviewButton();
      await screen.findByRole('heading', { name: FINAL_PREVIEW_HEADING });
    });

    Then('상품명은 {string}으로 보인다', (_, name: string) => {
      const preview = within(screen.getByRole('region', { name: FINAL_PREVIEW_HEADING }));
      expect(preview.getByText(name)).toBeInTheDocument();
      expect(preview.queryByText('구운 김 스낵')).not.toBeInTheDocument();
    });
  });

  Scenario('장보기 상품 상세에 선택 옵션이 없다', ({ Given, When, Then }) => {
    Given('D1의 상태가 approved이고', () => {
      server = serveRegister(() => settings);
    });

    When('소비자가 D1 상품의 상세 화면에 들어가면', openApprovedProductDetail);

    Then('맛·색상 같은 선택 옵션은 보이지 않는다', () => {
      expect(screen.queryByText(/옵션/)).not.toBeInTheDocument();
      for (const role of INPUT_ROLES) {
        expect(screen.queryByRole(role, { name: /옵션|맛|색상/ })).not.toBeInTheDocument();
      }
    });
  });

  Scenario(
    '진열된 테스트 상품의 상세 화면에 기업 이름이 보이지 않는다',
    ({ Given, When, Then, And }) => {
      Given('D1의 상태가 approved이고', () => {
        server = serveRegister(() => settings);
      });

      When('소비자가 D1 상품의 상세 화면에 들어가면', openApprovedProductDetail);

      Then('D1 상품이 보이고', () => {
        expect(
          screen.getByRole('heading', { level: 1, name: APPROVED_PRODUCT_NAME }),
        ).toBeInTheDocument();
      });

      And('기업 {word}의 이름은 보이지 않는다', (_, company: string) => {
        const companyName = COMPANY_NAMES[company];
        if (!companyName) throw new Error(`연결 코드에 없는 기업: ${company}`);
        // 상품이 그려진 뒤에 확인한다. 화면이 비어 있어서 이름이 없는 것과 구분한다.
        expect(
          screen.getByRole('heading', { level: 1, name: APPROVED_PRODUCT_NAME }),
        ).toBeInTheDocument();
        expect(document.body).not.toHaveTextContent(companyName);
      });
    },
  );

  Scenario('반려된 등록 건을 열면 반려 사유가 보인다', ({ Given, When, Then }) => {
    Given('{word}이 사유 {string}로 반려되었고', (_, __: string, reason: string) => {
      settings.rejectionReason = reason;
    });

    When('기업 {word}가 {word}의 반려 수정 화면에 들어가면', async () => {
      server = serveRegister(() => settings);
      await openRejectedDraftEdit();
    });

    Then('반려 사유 {string}가 보인다', (_, reason: string) => {
      expect(
        screen.getByText(new RegExp(`반려 사유 \\(운영자.*\\): ${reason}`)),
      ).toBeInTheDocument();
    });
  });

  Scenario(
    '반려 사유를 보고 고쳐 다시 요청하면 승인 대기로 바뀐다',
    ({ Given, And, When, Then }) => {
      Given('{word}이 사유 {string}로 반려되었고', (_, __: string, reason: string) => {
        settings.rejectionReason = reason;
      });

      And('기업 {word}가 {word}의 반려 수정 화면에서 상품명을 고쳤고', async () => {
        server = serveRegister(() => settings);
        await openRejectedDraftEdit();
        fill(screen.getByRole('textbox', { name: /상품명/ }), '저당 초코 그래놀라바 라이트');
      });

      When('기업 {word}가 {word}의 진열을 다시 요청하면', () => {
        fireEvent.click(screen.getByRole('button', { name: '수정하고 재요청' }));
      });

      Then('진열 요청 완료 화면이 보이고', async () => {
        expect(
          await screen.findByRole('heading', { name: '진열 요청을 보냈어요' }),
        ).toBeInTheDocument();
      });

      And('상품 관리 목록에서 {word}은 승인 대기로 보인다', async () => {
        fireEvent.click(screen.getByRole('link', { name: '관리자 페이지에서 상태 보기' }));
        const table = await screen.findByRole('table', { name: '우리 회사 상품 목록' });
        const row = within(within(table).getByText(REJECTED_DRAFT_NAME).closest('tr')!);
        expect(row.getByText('승인 대기')).toBeInTheDocument();
      });
    },
  );
});
