import type { ReactNode } from 'react';
import { CartModal } from '../../components/cart/CartModal';
import { CartCountPreview } from './CartCountPreview';
import { DeliveryLivePreview } from './DeliveryLivePreview';
import { CheckoutModal } from '../../components/checkout/CheckoutModal';
import { OrderCompleteModal } from '../../components/checkout/OrderCompleteModal';
import type { LoadError } from '../../components/shop/LoadErrorNotice';
import { productDetailPath } from '../../components/shop/productPaths';
import { ROUTES } from '../../routes/paths';
import { AdminLoginPage } from '../auth/AdminLoginPage';
import { BizLoginPage } from '../auth/BizLoginPage';
import { BizSignupPage } from '../auth/BizSignupPage';
import { ConsumerLoginPage } from '../auth/ConsumerLoginPage';
import { JoinPage, type JoinPageProps } from '../auth/JoinPage';
import type { SocialConsentProps } from '../auth/SocialConsent';
import { BusinessLayout } from '../../layouts/BusinessLayout';
import type { ConsumerHeaderProps } from '../../components/consumer/ConsumerHeader';
import { ConsumerLayout } from '../../layouts/ConsumerLayout';
import { MOCK_CATEGORIES, MOCK_PRICE_STATS } from '../biz/productCreateMocks';
import { EMPTY_PRODUCT_CREATE_VALUES } from '../biz/productCreateForm';
import { OperatorLayout } from '../../layouts/OperatorLayout';
import { ReviewDetailPage, type ReviewDetailPageProps } from '../admin/ReviewDetailPage';
import { ReviewListPage, type ReviewListPageProps } from '../admin/ReviewListPage';
import {
  MOCK_REVIEW_COUNTS,
  MOCK_REVIEW_DETAILS,
  MOCK_REVIEW_LIST,
  mockReviewCategoryPath,
} from '../admin/reviewMocks';
import { BizAdminPage } from '../biz/BizAdminPage';
import { bizAdminTabPath } from '../biz/bizAdminTabs';
import {
  MOCK_COMPANY_PRODUCT_ROWS,
  MOCK_REJECTED_DRAFT_DETAIL,
  MOCK_REJECTED_DRAFT_REVISION,
} from '../biz/companyProductMocks';
import { countCompanyProducts } from '../biz/companyProductRows';
import { CompanyProductsPage, type CompanyProductsPageProps } from '../biz/CompanyProductsPage';
import { toResubmitValues } from '../biz/productResubmit';
import { ProductCreatePage, type ProductCreatePageProps } from '../biz/ProductCreatePage';
import { DemandDashboard, type DemandDashboardProps } from '../dashboard/DemandDashboard';
import {
  MOCK_COMPANY_PRODUCTS,
  MOCK_DASHBOARD_PERIODS,
  MOCK_HELD_PRODUCT,
  MOCK_NO_DATA_PRODUCT,
  MOCK_TODAY,
  mockEmptyPeriodMetrics,
  mockProductMetrics,
} from '../dashboard/dashboardMocks';
import { periodOptions } from '../dashboard/dashboardPeriods';
import type { CompanyProduct, ProposedDashboardMetrics } from '../dashboard/dashboardTypes';
import type {
  PriceStatsOk,
  ProductImageState,
  SelectedProductImage,
} from '../biz/productCreateTypes';
import { InsightsTab, type InsightsTabProps } from '../insights/InsightsTab';
import {
  MOCK_AI_UNAVAILABLE,
  MOCK_INSIGHT_FAILED,
  MOCK_BUDGET_EXCEEDED,
  MOCK_INSIGHT_RESULT,
  MOCK_NO_DATA,
  MOCK_VALIDATION_FAILED,
  MOCK_INSIGHT_HISTORY,
  MOCK_INSIGHT_NOW,
  MOCK_INSIGHT_PAST_HISTORY,
  mockSmallSampleInsightResult,
} from '../insights/insightMocks';
import type {
  InsightHistoryItem,
  InsightJob,
  InsightPanelState,
  InsightResult,
} from '../insights/insightTypes';
import { ADR_061_NORMAL_RESULT, ADR_061_SMALL_SAMPLE_RESULT } from '../insights/insightExamples';
import devProductImage from './assets/product-default.jpg';
import { LandingPage } from '../landing/LandingPage';
import { DELIVERY_STAGE_AFTER_MS } from '../my/deliveryStatus';
import { MyPage, type MyPageProps } from '../my/MyPage';
import { MOCK_VIRTUAL_ORDERS } from '../my/myOrderMocks';
import { ProfileEditPage, type ProfileEditPageProps } from '../my/ProfileEditPage';
import { ConsumerHomePage } from '../shop/ConsumerHomePage';
import { ProductDetailPage, type ProductDetailPageProps } from '../shop/ProductDetailPage';
import { MIDDLE_CATEGORY_IDS, SHOP_CATEGORY_MOCKS_WITH_CLOSED } from '../shop/categoryMocks';
import { ShopPage, type ShopPageProps } from '../shop/ShopPage';
import { GenerationPreview } from './GenerationPreview';
import { InsightsHistoryPreview } from './InsightsHistoryPreview';
import { CartPreview } from './CartPreview';
import { IdeaInputPreview } from './IdeaInputPreview';
import { IdeaResultPage } from '../biz/IdeaResultPage';
import {
  MOCK_IDEA_ANALYSIS_ALL_FAILED,
  MOCK_IDEA_ANALYSIS_NO_TREND,
  MOCK_IDEA_ANALYSIS_PARTIAL,
  MOCK_IDEA_ANALYSIS_PRICE_INSUFFICIENT,
  MOCK_IDEA_ANALYSIS_PRICE_UNAVAILABLE,
  MOCK_IDEA_ANALYSIS_RESULT,
  MOCK_IDEA_ANALYSIS_TEMPLATE,
  mockAgentStatuses,
} from '../biz/ideaAnalysisMocks';
import { buildImageGenerationRequest } from '../biz/imageGenerationForm';
import {
  MOCK_GENERATION_GROUP_ID,
  type MockImageGenerationScenario,
  mockImageGenerationState,
} from '../biz/imageGenerationMocks';
import { createMockIntroDraftApi } from '../biz/introDraftMocks';
import {
  agentStatusesForError,
  agentStatusesForRunning,
  loadedAnalysisNotice,
  toProductPrefill,
} from '../biz/ideaAnalysisText';
import type { AiJobError, IdeaAnalysisResult } from '../biz/ideaAnalysisTypes';
import { toPriceReferenceState } from '../biz/priceReferenceText';
import {
  DEV_BUY_NOW_ITEMS,
  DEV_CART_ITEMS,
  DEV_CATEGORIES,
  DEV_HOME_BANNERS,
  DEV_CHECKOUT_ITEMS,
  DEV_COMPLETED_ORDER,
  DEV_CONSUMER_HEADER,
  DEV_HOME_SECTIONS,
  DEV_PRODUCT_CATEGORY_NAME,
  DEV_PRODUCT_CATEGORY_PATH,
  DEV_PRODUCT_DETAIL,
  DEV_SHOP_PRODUCTS,
  DEV_FROZEN_SUBCATEGORIES,
  DEV_SNACK_SUBCATEGORIES,
  DEV_SNACK_SUBCATEGORY_SELECTED_ID,
} from './shopFixtures';

export interface ScreenState {
  /** 주소에 쓰는 이름. /__dev/screens/{id} */
  id: string;
  screenId: string;
  title: string;
  /** 비교할 Figma 프레임. 없으면 Figma에 없는 상태. */
  figmaNodes: readonly string[];
  render: () => ReactNode;
}

/*
 * 아래 문구는 Figma 상태 프레임에 적힌 예시 값이다. 실제 화면에서는 서버 오류 message·응답 값이 들어간다.
 * Figma에 없는 상태(figmaNodes 빈 배열)의 문구는 화면 모양을 보기 위한 예시다.
 */
const FIGMA_LOGIN_FAILED = '아이디 또는 비밀번호가 맞지 않아요. 다시 입력해 주세요.';
const FIGMA_ADMIN_LOGIN_FAILED = '운영자 ID 또는 비밀번호가 맞지 않아요. 다시 확인해 주세요.';
const FIGMA_BIZ_REG_NO_TAKEN = '이미 가입된 사업자등록번호입니다.';
const VERIFIED_COMPANY = { name: '가온식품', maskedBizRegNo: '123-45-*****' };

/**
 * 소비자 화면은 소비자 레이아웃(헤더·모바일 하단 탭) 안에 그려 Figma 프레임 전체와 비교한다.
 * 미리보기 주소(/__dev/screens/...) 대신 실제 화면 주소를 activePath로 줘서 헤더·하단 탭의 현재 메뉴 표시가 Figma와 같게 한다.
 * <Routes location>으로 주소를 바꾸면 상위 라우트(/__dev/screens/:stateId)와 맞지 않아 react-router가 오류를 낸다.
 */
function withConsumerLayout(path: string, page: ReactNode, header: ConsumerHeaderProps = {}) {
  return (
    <ConsumerLayout header={{ ...DEV_CONSUMER_HEADER, ...header }} activePath={path}>
      {page}
    </ConsumerLayout>
  );
}

const homeScreen = (page: ReactNode, header?: ConsumerHeaderProps) =>
  withConsumerLayout(ROUTES.consumerHome.path, page, header);
const shopScreen = (page: ReactNode, header?: ConsumerHeaderProps) =>
  withConsumerLayout(ROUTES.shop.path, page, header);
const myScreen = (page: ReactNode) => withConsumerLayout(ROUTES.myPage.path, page);
const detailScreen = (page: ReactNode) =>
  withConsumerLayout(productDetailPath(DEV_PRODUCT_DETAIL.id), page);

/** 조회 오류 예시. 서버 message가 없는 경우라 화면은 기본 문구를 보여 준다(Figma에 없는 상태). */
const DEV_LOAD_ERROR: LoadError = { requestId: 'req_7f3c21' };

/**
 * 배송 완료 모습의 상품 이미지 예시(Figma 753:4441): 상품 줄 이미지는 Image/Product Default(47:22)이고, 첫째 주문의 둘째 줄 하나만 imageUrl이 없는 대체 이미지다.
 * 주문 예시(MOCK_VIRTUAL_ORDERS)는 이미지가 모두 null이라 미리보기에서만 이미지를 채운다.
 */
const DEV_PLACEHOLDER_ITEM_INDEX = 1;
const DEV_ORDERS = MOCK_VIRTUAL_ORDERS.map((order, orderIndex) => ({
  ...order,
  items: order.items.map((item, index) => ({
    ...item,
    imageUrl: orderIndex === 0 && index === DEV_PLACEHOLDER_ITEM_INDEX ? null : devProductImage,
  })),
}));

/**
 * SCR-011 예시. Figma 예시는 첫 카드가 상품 담는 중, 둘째 카드가 도착이다(108:1264·452:4048).
 * 가상 배송 단계가 보는 시각에 따라 바뀌지 않게 시각을 고정한다(첫 주문이 상품 담는 중에 들어선 지 2초 뒤).
 */
const MY_PAGE_DEFAULT: MyPageProps = {
  profile: { nickname: '장보는곰', ageGroup: '20대', gender: '여', loginMethod: '카카오 로그인' },
  orders: DEV_ORDERS,
  now: Date.parse(MOCK_VIRTUAL_ORDERS[0].createdAt) + DELIVERY_STAGE_AFTER_MS.packing + 2_000,
  // 지킨 돈 카드(ROC-339, Figma 933:8254·933:8364): 가상 주문 2건, 합계 16,900원.
  savedMoney: { summary: { totalAmount: 16_900, orderCount: 2 } },
};

/** SCR-011 주문 없음의 지킨 돈 카드(Figma 933:8467): 0원은 기본 글자색이다. */
const SAVED_MONEY_EMPTY = { summary: { totalAmount: 0, orderCount: 0 } };

/** SCR-011 배송 완료 예시(ROC-296, Figma 753:4441·753:4608): 두 주문 모두 도착한 뒤다. */
const MY_PAGE_DELIVERED: MyPageProps = {
  ...MY_PAGE_DEFAULT,
  now: Date.parse(MOCK_VIRTUAL_ORDERS[0].createdAt) + DELIVERY_STAGE_AFTER_MS.arrived + 60_000,
};

/**
 * SCR-012 가격 평가 예시(ROC-315, Figma 787:4863·787:5171): 도착한 첫째 주문의 테스트 상품 두 개(콜라향 제로 탄산수·떡갈비 냉동 김밥)가 아직 가격 평가 전이다.
 * 답을 고르면 저장된 것으로 다루고(저장 요청 없음) 확인을 잠깐 보인 뒤 그 줄이 사라지는 것까지 미리 볼 수 있다.
 */
const MY_PAGE_PRICE_RATING: MyPageProps = {
  ...MY_PAGE_DELIVERED,
  orders: DEV_ORDERS.map((order) => ({
    ...order,
    items: order.items.map((item) => ({ ...item, priceRating: null })),
  })),
};

/**
 * SCR-012 가격 평가 묶음이 카드 폭을 넘는 예시(ROC-315, Figma 791:5560): 첫째 주문에 테스트 상품 여섯 개가 아직 가격 평가 전이라
 * 묶음 영역(폭 1118)에만 가로 스크롤이 생긴다. 모바일 390(카드 폭 326)에서는 둘만 있어도 같은 상태다(Figma 787:5171).
 */
const MY_PAGE_PRICE_RATING_MANY: MyPageProps = {
  ...MY_PAGE_PRICE_RATING,
  orders: MY_PAGE_PRICE_RATING.orders?.map((order, orderIndex) =>
    orderIndex === 0
      ? {
          ...order,
          items: [
            ...order.items,
            ...['불향 마라 비빔면', '달콤 바삭 쿠키', '단짠 견과 믹스', '곤약 쌀국수'].map(
              (productName, index) => ({
                ...order.items[0],
                productId: `dev-price-rating-extra-${index}`,
                productName,
              }),
            ),
          ],
        }
      : order,
  ),
};

/**
 * SCR-011 내려간 상품 안내 예시(ROC-296, Figma 753:4752·753:4770): 주문 하나, 둘째 상품이 진열에서 내려갔다.
 * 그 줄을 누르면 이동하지 않고 Toast가 뜬다.
 */
const MY_PAGE_HIDDEN_PRODUCT: MyPageProps = {
  ...MY_PAGE_DELIVERED,
  orders: [
    {
      ...DEV_ORDERS[0],
      items: DEV_ORDERS[0].items.map((item, index) =>
        index === DEV_PLACEHOLDER_ITEM_INDEX ? { ...item, productStatus: 'hidden' as const } : item,
      ),
    },
  ],
};

/**
 * SCR-011 가상 배송 장면 단계별 정지 예시(ROC-293). 같은 고정 시각에 각 단계 안(주문 완료 1초, 상품 담는 중·배송 출발은 시작 1초 뒤,
 * 배송 중은 시작 1.5초 뒤)인 주문 4건이라 주문 완료·상품 담는 중·배송 출발·배송 중(지도, 약 2초 뒤 도착) 장면이 한 화면에 나온다.
 * 경과 시간은 단계 전환 시각(DELIVERY_STAGE_AFTER_MS)에서 끌어와 전환 시각이 바뀌어도 단계가 어긋나지 않는다.
 * 도착 장면은 처음 그릴 때 이미 도착한 주문이면 숨기므로 실시간 미리보기(my-page-delivery-live)에서 본다.
 */
const DELIVERY_STAGE_BASE_MS = Date.parse(MOCK_VIRTUAL_ORDERS[0].createdAt);
const MY_PAGE_DELIVERY_STAGES: MyPageProps = {
  ...MY_PAGE_DEFAULT,
  orders: [
    1000,
    DELIVERY_STAGE_AFTER_MS.packing + 1000,
    DELIVERY_STAGE_AFTER_MS.departed + 1000,
    DELIVERY_STAGE_AFTER_MS.shipping + 1500,
  ].map((elapsedMs, index) => ({
    ...MOCK_VIRTUAL_ORDERS[index % MOCK_VIRTUAL_ORDERS.length],
    id: `stage-order-${index}`,
    orderNo: `20261028-00000${4 - index}`,
    createdAt: new Date(DELIVERY_STAGE_BASE_MS - elapsedMs).toISOString(),
  })),
  now: DELIVERY_STAGE_BASE_MS,
};

const SHOP_DEFAULT: ShopPageProps = {
  categories: DEV_CATEGORIES,
  products: DEV_SHOP_PRODUCTS,
  totalCount: 24,
};

const DETAIL_DEFAULT: ProductDetailPageProps = {
  product: DEV_PRODUCT_DETAIL,
  categoryName: DEV_PRODUCT_CATEGORY_NAME,
  categoryPath: DEV_PRODUCT_CATEGORY_PATH,
};

/** 소비자 홈 기본 화면. SCR-009·010 모달 프레임(100:500 등)의 배경도 이 화면이다. */
const homeDefaultPage = () => (
  <ConsumerHomePage banners={DEV_HOME_BANNERS} sections={DEV_HOME_SECTIONS} />
);

/*
 * 장바구니·가상 주문·결제·완료 모달은 연 화면 위에 뜬다. 장바구니와 여러 상품(장바구니 결제)은 Figma처럼 홈 위에,
 * 바로 구매(상품 1개)는 상품 상세 위에 그린다. 미리보기라 닫기는 아무 일도 하지 않는다.
 */
const overHome = (modal: ReactNode) =>
  homeScreen(
    <>
      {homeDefaultPage()}
      {modal}
    </>,
  );
const noop = () => {};

const KAKAO_CONSENT: SocialConsentProps = {
  provider: 'kakao',
  profile: { nickname: '장보는곰', ageRange: null, gender: null },
};

/** SCR-004 선택 완료 예시(Figma 181:1809·182:1794: 20대·여성). */
const JOIN_SELECTED: JoinPageProps = {
  nickname: '장보는곰',
  initialNickname: '장보는곰',
  initialAgeGroup: '20대',
  initialGender: '여',
};

/** 내 정보 수정 기존 값 예시(Figma 199:2126·199:2247: 20대·여성). */
const PROFILE_EDIT_DEFAULT: ProfileEditPageProps = {
  nickname: '장보는곰',
  initialAgeGroup: '20대',
  initialGender: '여',
  header: DEV_CONSUMER_HEADER,
};

/*
 * SCR-019 상품 페이지 작성(바로 만들기, ROC-43). 기업 레이아웃 안에 그린다.
 * 헤더는 BusinessLayout(Header/Business·Header/Mobile)이고, 회사명은 Figma 예시 값(가온식품)이다.
 */
const bizCreateScreen = (props: Partial<ProductCreatePageProps> = {}) => (
  <BusinessLayout companyName="가온식품" onLogout={noop}>
    <ProductCreatePage
      categories={MOCK_CATEGORIES.items}
      priceReference={{ status: 'idle' }}
      {...props}
    />
  </BusinessLayout>
);

/*
 * SCR-016 기업 상품·진열 요청 관리(ROC-47). 기업 레이아웃의 /biz/admin 상품·진열 요청 탭 안에 그린다. 값은 목데이터(Figma 예시 값)다.
 * 헤더는 BusinessLayout(Header/Business·Header/Mobile)이고, 회사명은 Figma 예시 값(가온식품)이다.
 */
const DEV_LISTED_ROW = MOCK_COMPANY_PRODUCT_ROWS[2];
const bizProductsScreen = (props: Partial<CompanyProductsPageProps> = {}) => (
  <BusinessLayout companyName="가온식품" onLogout={noop}>
    <BizAdminPage companyName="가온식품" tab="products">
      <CompanyProductsPage
        rows={MOCK_COMPANY_PRODUCT_ROWS}
        counts={countCompanyProducts(MOCK_COMPANY_PRODUCT_ROWS)}
        onHide={() => Promise.resolve({ status: 'hidden' })}
        {...props}
      />
    </BizAdminPage>
  </BusinessLayout>
);

/*
 * SCR-022 반려 상품 재요청(ROC-47). SCR-019 작성 화면(ProductCreatePage)을 재요청 모드로 그린다. 값은 목데이터(Figma 50:935 예시 값)다.
 * 대표 이미지는 Figma가 기본 이미지(D7)로 대신 보이므로 개발용 사진을 쓴다.
 */
const [DEV_REJECTION_REVIEW] = MOCK_REJECTED_DRAFT_DETAIL.reviews;
const bizResubmitScreen = (props: Partial<ProductCreatePageProps> = {}) => (
  <BusinessLayout companyName="가온식품" onLogout={noop}>
    <ProductCreatePage
      categories={MOCK_CATEGORIES.items}
      priceReference={{ status: 'ok', stats: DEV_SNACK_STATS }}
      resubmit={{
        rejectionReason: DEV_REJECTION_REVIEW.reason,
        rejectedAt: DEV_REJECTION_REVIEW.reviewedAt,
        cancelTo: bizAdminTabPath('products'),
        onNewProduct: noop,
      }}
      routeNotice="반려 전 입력한 내용을 불러왔어요 · 분류 과자/떡/베이커리 > 쿠키. 고친 부분만 다시 검토돼요."
      initialValues={toResubmitValues(MOCK_REJECTED_DRAFT_REVISION, MOCK_CATEGORIES.items)}
      image={DEV_UPLOADED_IMAGE}
      onRemoveImage={noop}
      {...props}
    />
  </BusinessLayout>
);

/*
 * SCR-017·018 아이디어 사전 분석(ROC-41). 기업 레이아웃 안에 그린다. 값은 목데이터(Figma 예시 값)다.
 * 헤더는 BusinessLayout(Header/Business·Header/Mobile)이고, 회사명은 Figma 예시 값(가온식품)이다.
 */
const IDEA_ONE_LINER = MOCK_IDEA_ANALYSIS_RESULT.oneLiner;
const bizIdeaInputScreen = (props: Parameters<typeof IdeaInputPreview>[0] = {}) => (
  <BusinessLayout companyName="가온식품" onLogout={noop}>
    <IdeaInputPreview {...props} />
  </BusinessLayout>
);
const bizIdeaFailedScreen = (error: AiJobError) =>
  bizIdeaInputScreen({
    initialOneLiner: IDEA_ONE_LINER,
    analysis: { status: 'failed', error, agents: agentStatusesForError(error.code) },
    onStartDirect: noop,
  });
const bizIdeaResultScreen = (result: IdeaAnalysisResult) => (
  <BusinessLayout companyName="가온식품" onLogout={noop}>
    <IdeaResultPage result={result} onEditInput={noop} onContinue={noop} />
  </BusinessLayout>
);

/** 긴 조합명 확인용(ROC-274). 조합 줄에서 이름·설명·월 검색 수가 좁은 화면에서도 모두 보여야 한다. */
const DEV_LONG_COMBINATION_RESULT: IdeaAnalysisResult = {
  ...MOCK_IDEA_ANALYSIS_RESULT,
  trend: MOCK_IDEA_ANALYSIS_RESULT.trend && {
    ...MOCK_IDEA_ANALYSIS_RESULT.trend,
    combinations: [{ term: '트러플짜장크림치즈로제불닭마라라면', monthlySearches: '20회 이상' }],
  },
};

/** Figma 50:347 예시 값(스낵 · 중앙값 4,350원 · 25~75% 1,500~8,900원 · 비교 상품 12개). */
const DEV_SNACK_STATS = MOCK_PRICE_STATS[101] as PriceStatsOk;
/** Figma 50:347·50:537 입력 값. */
const BIZ_CREATE_FILLED: ProductCreatePageProps['initialValues'] = {
  name: '버터풍미 오징어채',
  midCategoryId: '10',
  subCategoryId: '101',
  price: '4,900',
  keywords: '오징어채, 버터',
  unitLabel: '200g · 1개',
  totalAmount: '200',
  keyFeatures: '버터 풍미 / 부드러운 식감 / 오징어 90%',
  description: '고소한 버터풍미로 더욱 맛있는 부드러운 오징어채.\n간편하게 즐기는 영양 간식입니다.',
};
/** 상세 설명 500자 초과 상태 미리보기용(ROC-292). 앞뒤 공백을 뺀 글자 수가 539자다. */
const DEV_LONG_DESCRIPTION = '고소한 버터풍미로 부드럽게 즐기는 오징어채예요. '.repeat(20).trim();
/** Figma Upload Box Filled(30:61) 예시 파일. 이미지는 Figma Image/Product Default(47:22)와 같은 개발용 사진이다. */
const DEV_SELECTED_IMAGE: SelectedProductImage = {
  name: 'butter_squid.png',
  byteSize: 2_202_009,
  previewUrl: devProductImage,
};
const DEV_UPLOADED_IMAGE: ProductImageState = {
  status: 'uploaded',
  selected: DEV_SELECTED_IMAGE,
  image: {
    id: '6f1c2a10-0000-4000-8000-000000000001',
    imageType: 'upload',
    mimeType: 'image/png',
    byteSize: DEV_SELECTED_IMAGE.byteSize,
    url: devProductImage,
    createdAt: '2026-11-02T00:00:00Z',
  },
};
/** 업로드 실패(502 UPLOAD_FAILED). 서버 message가 없는 예시라 화면 기본 문구가 보인다. */
const DEV_UPLOAD_FAILED: ProductImageState = {
  status: 'failed',
  selected: DEV_SELECTED_IMAGE,
  error: { requestId: 'req_7f3c21' },
};
/** AI로 만들어 적용한 대표 이미지(Figma 적용 후, Upload Box Filled). 이미지는 개발용 사진이다. */
const DEV_GENERATED_IMAGE: ProductImageState = {
  status: 'uploaded',
  selected: { name: 'AI로 만든 대표 이미지', byteSize: 0, isGenerated: true },
  image: {
    id: 'img-mock-1',
    imageType: 'generated',
    mimeType: 'image/webp',
    url: devProductImage,
  },
};
const BIZ_CREATE_FILLED_PRICE: Partial<ProductCreatePageProps> = {
  initialValues: BIZ_CREATE_FILLED,
  image: DEV_UPLOADED_IMAGE,
};
/** 대표 이미지 상태 미리보기용. 상품 정보는 채우고 이미지만 바꾼다. */
const bizCreateImageScreen = (props: Partial<ProductCreatePageProps>) =>
  bizCreateScreen({
    initialValues: BIZ_CREATE_FILLED,
    priceReference: { status: 'ok', stats: DEV_SNACK_STATS },
    onRemoveImage: noop,
    ...props,
  });

/**
 * 대표 이미지 AI 생성(ROC-306) 상태 미리보기용. 상품 정보는 Figma 50:347 예시로 채우고 대표 이미지는 비워 둔다(적용 후만 이미지가 있다).
 * 처음 상태(결과 카드·진행·오류)를 정해 넘기고, 미리보기에서 "AI로 만들기"를 누르면 계속 생성 중이다.
 */
const bizCreateGenerationScreen = (
  scenario: MockImageGenerationScenario | null,
  props: Partial<ProductCreatePageProps> = {},
) => {
  const values = { ...EMPTY_PRODUCT_CREATE_VALUES, ...BIZ_CREATE_FILLED };
  const request = buildImageGenerationRequest(values, MOCK_GENERATION_GROUP_ID);
  return (
    <GenerationPreview
      initialState={
        scenario && request
          ? mockImageGenerationState(scenario, devProductImage, request)
          : undefined
      }
      render={(imageGeneration) =>
        bizCreateImageScreen({
          imageGeneration,
          generationGroupId: MOCK_GENERATION_GROUP_ID,
          onApplyGeneratedImage: noop,
          ...props,
        })
      }
    />
  );
};

/*
 * SCR-023 수요 검증 대시보드(ROC-53). 기업 레이아웃의 /biz/admin 대시보드 탭 안에 그린다. 숫자는 목데이터(Figma 예시 값).
 * 헤더는 BusinessLayout(Header/Business·Header/Mobile)이고, 회사명은 Figma 예시 값(가온식품)이다.
 */
const [DEV_DASHBOARD_PRODUCT, DEV_DASHBOARD_PARTIAL_PRODUCT, DEV_DASHBOARD_SMALL_PRODUCT] =
  MOCK_COMPANY_PRODUCTS;
const [DEV_DASHBOARD_PERIOD] = MOCK_DASHBOARD_PERIODS;
const bizDashboardScreen = (props: Partial<DemandDashboardProps> = {}) => {
  const productId = props.selectedProductId ?? DEV_DASHBOARD_PRODUCT.id;
  const unit = props.unit ?? 'week';
  return (
    <BusinessLayout companyName="가온식품" onLogout={noop}>
      <BizAdminPage companyName="가온식품" tab="dashboard">
        <DemandDashboard
          products={MOCK_COMPANY_PRODUCTS}
          selectedProductId={productId}
          onProductChange={noop}
          periods={MOCK_DASHBOARD_PERIODS}
          selectedPeriodId={DEV_DASHBOARD_PERIOD.id}
          onPeriodChange={noop}
          unit={unit}
          onUnitChange={noop}
          metrics={mockProductMetrics(productId, DEV_DASHBOARD_PERIOD, unit)}
          {...props}
        />
      </BizAdminPage>
    </BusinessLayout>
  );
};

/**
 * 상품 간 비교(ROC-59) 상태 미리보기용 지표. 첫 상품 지표의 categoryBaseline만 바꾼다(null이면 빼서 응답에 없는 모양).
 * 서버가 주는 상태(비교 대상 없음·testProducts null·소표본·100% 초과·평균 구간 없음)를 목 상품을 늘리지 않고 만든다.
 * change는 목 값 위에 덮어쓰므로 평균을 바꾸는 상태는 구간(conversionInterval)도 함께 정한다(구간이 없는 상태는 undefined로 둔다).
 */
const devComparisonMetrics = (
  change: Partial<NonNullable<ProposedDashboardMetrics['categoryBaseline']>> | null,
) => {
  const metrics = mockProductMetrics(DEV_DASHBOARD_PRODUCT.id, DEV_DASHBOARD_PERIOD, 'week');
  if (!metrics) return undefined;
  const { categoryBaseline, ...rest } = metrics.proposed ?? {};
  return {
    ...metrics,
    proposed:
      change === null || !categoryBaseline
        ? rest
        : { ...rest, categoryBaseline: { ...categoryBaseline, ...change } },
  };
};

/**
 * 핵심 퍼널·테스트 가격 위치(ROC-200) 상태 미리보기용 지표. 첫 상품 지표의 proposed 블록과 core를 바꿔
 * 서버가 주는 상태(노출 없음·구매자가 조회자보다 많음·가격 위치 없음·띠 밖 테스트 가격)를 만든다.
 */
const devFunnelMetrics = (change: {
  core?: Partial<NonNullable<ReturnType<typeof mockProductMetrics>>['core']>;
  conversionRate?: number | null;
  proposed?: (proposed: ProposedDashboardMetrics) => ProposedDashboardMetrics;
}) => {
  const metrics = mockProductMetrics(DEV_DASHBOARD_PRODUCT.id, DEV_DASHBOARD_PERIOD, 'week');
  if (!metrics) return undefined;
  return {
    ...metrics,
    core: { ...metrics.core, ...change.core },
    conversionRate:
      change.conversionRate === undefined ? metrics.conversionRate : change.conversionRate,
    proposed: change.proposed ? change.proposed({ ...metrics.proposed }) : metrics.proposed,
  };
};

/** 고른 상품의 운영 기간 전체·주별로 그린다(ROC-57 표본·수집 상태). */
const bizDashboardProductScreen = (product: CompanyProduct) => {
  const periods = periodOptions(product.listedAt, MOCK_TODAY);
  return bizDashboardScreen({
    selectedProductId: product.id,
    periods,
    selectedPeriodId: periods[0].id,
    metrics: mockProductMetrics(product.id, periods[0], 'week'),
  });
};

/*
 * SCR-023 AI 인사이트 탭(ROC-61). 첫 상품 전체 기간 지표(Figma 예시 값) 위에 리포트 칸 상태만 바꿔 그린다.
 */
const bizInsightsScreen = (props: Partial<InsightsTabProps> = {}) => (
  <BusinessLayout companyName="가온식품" onLogout={noop}>
    <BizAdminPage companyName="가온식품" tab="insights">
      <InsightsTab
        products={MOCK_COMPANY_PRODUCTS}
        selectedProductId={DEV_DASHBOARD_PRODUCT.id}
        onProductChange={noop}
        periods={MOCK_DASHBOARD_PERIODS}
        selectedPeriodId={DEV_DASHBOARD_PERIOD.id}
        onPeriodChange={noop}
        // 인사이트 화면도 대시보드 목 값을 그대로 쓴다(가격 카드 숫자는 Figma 507:4729와 같은 값).
        metrics={mockProductMetrics(DEV_DASHBOARD_PRODUCT.id, DEV_DASHBOARD_PERIOD, 'week')}
        insight={{ kind: 'idle' }}
        onCreateInsight={noop}
        onRetryInsight={noop}
        {...props}
      />
    </BizAdminPage>
  </BusinessLayout>
);
/**
 * 소표본 조합: 판정 보류 상품(ROC-57, 2026-10-20 ~ 2026-10-25, 고유 조회자 23명). Figma 382:3892·382:4010·382:4127과 같은 숫자다.
 * 생성은 막지 않고 경고만 보인다(ADR-039 제안).
 */
const DEV_SMALL_SAMPLE_PERIODS = periodOptions(MOCK_HELD_PRODUCT.listedAt, MOCK_TODAY);
const [DEV_SMALL_SAMPLE_PERIOD] = DEV_SMALL_SAMPLE_PERIODS;
const DEV_SMALL_SAMPLE_METRICS = mockProductMetrics(
  MOCK_HELD_PRODUCT.id,
  DEV_SMALL_SAMPLE_PERIOD,
  'week',
);
const bizInsightsSmallSampleScreen = (insight: InsightPanelState) =>
  bizInsightsScreen({
    selectedProductId: MOCK_HELD_PRODUCT.id,
    periods: DEV_SMALL_SAMPLE_PERIODS,
    selectedPeriodId: DEV_SMALL_SAMPLE_PERIOD.id,
    metrics: DEV_SMALL_SAMPLE_METRICS,
    insight,
  });
/**
 * 고른 기간 반응 없음(ROC-181): 10/05 진열 상품에서 최근 1주(2026-10-19 ~ 2026-10-25)만 골랐는데 그 기간 반응이 0이다.
 * 앞선 기간 반응은 목에 그대로 있고, 고른 기간 지표만 0으로 둔다(Figma 399:4055와 같은 조합).
 */
const DEV_PARTIAL_EMPTY_PERIOD = MOCK_DASHBOARD_PERIODS[MOCK_DASHBOARD_PERIODS.length - 1];
const DEV_PARTIAL_EMPTY_METRICS = mockEmptyPeriodMetrics(
  DEV_DASHBOARD_PRODUCT.id,
  DEV_PARTIAL_EMPTY_PERIOD,
  'week',
);
/**
 * 생성 기록이 있는 AI 인사이트 화면(ROC-229). "지금"은 MOCK_INSIGHT_NOW(2026-10-26 12:00 한국 시간)라 10-26 기록이 오늘이다.
 */
const bizInsightsHistoryScreen = (
  items: readonly InsightHistoryItem[],
  props: Partial<InsightsTabProps> = {},
) => (
  <InsightsHistoryPreview
    items={items}
    render={(history) => bizInsightsScreen({ now: new Date(MOCK_INSIGHT_NOW), history, ...props })}
  />
);

const insightJob = (job: Omit<InsightJob, 'jobId' | 'type'>): InsightPanelState => ({
  kind: 'job',
  job: { jobId: '9d1c7f20-0000-4000-8000-000000000001', type: 'insight', ...job },
});

/*
 * SCR-025·026 운영자 진열 심사(ROC-50). 운영자 레이아웃 안에 그린다. 데스크톱 전용(Guide D26).
 * 헤더는 OperatorLayout(Header/Admin)이다.
 */
const adminListScreen = (props: Partial<ReviewListPageProps> = {}) => (
  <OperatorLayout onLogout={noop}>
    <ReviewListPage
      counts={MOCK_REVIEW_COUNTS}
      items={MOCK_REVIEW_LIST}
      statusFilter="all"
      onStatusFilterChange={noop}
      {...props}
    />
  </OperatorLayout>
);
const [DEV_REVIEW_PENDING, , DEV_REVIEW_BANNED_WORD, DEV_REVIEW_REJECTED] = MOCK_REVIEW_DETAILS;
const adminDetailScreen = (props: Partial<ReviewDetailPageProps> = {}) => {
  const detail = props.detail ?? DEV_REVIEW_PENDING;
  return (
    <OperatorLayout onLogout={noop}>
      <ReviewDetailPage
        detail={detail}
        categoryPath={mockReviewCategoryPath(detail.revision.categoryId)}
        onApprove={noop}
        onReject={noop}
        {...props}
      />
    </OperatorLayout>
  );
};

export const SCREEN_STATES: readonly ScreenState[] = [
  {
    id: 'landing',
    screenId: 'SCR-001',
    title: '랜딩 v3 · 기본',
    figmaNodes: ['208:2835', '209:2866'],
    render: () => <LandingPage />,
  },
  {
    id: 'landing-logged-out',
    screenId: 'SCR-001',
    title: '랜딩 · 로그아웃 후 Toast',
    figmaNodes: ['201:3795', '201:3923'],
    render: () => <LandingPage showLoggedOutToast />,
  },
  {
    id: 'consumer-login',
    screenId: 'SCR-002',
    title: '소비자 로그인·회원가입 · 기본',
    figmaNodes: ['181:1696', '182:1769'],
    render: () => <ConsumerLoginPage />,
  },
  {
    id: 'consumer-login-error',
    screenId: 'SCR-002',
    title: '소비자 로그인 · 오류(Figma에 없음)',
    figmaNodes: [],
    render: () => (
      <ConsumerLoginPage errorMessage="탈퇴한 계정이에요. 다른 계정으로 시작해 주세요." />
    ),
  },
  {
    id: 'consumer-login-pending',
    screenId: 'SCR-002',
    title: '소비자 로그인 · 요청 중(Figma에 없음)',
    figmaNodes: [],
    render: () => <ConsumerLoginPage isPending />,
  },
  {
    id: 'social-consent',
    screenId: 'SCR-003',
    title: '소셜 모의 인증 · 기본(카카오)',
    figmaNodes: ['181:1751'],
    render: () => <ConsumerLoginPage consent={KAKAO_CONSENT} />,
  },
  {
    id: 'social-consent-provided',
    screenId: 'SCR-003',
    title: '소셜 모의 인증 · 연령대·성별 제공(네이버, Figma에 없음)',
    figmaNodes: [],
    render: () => (
      <ConsumerLoginPage
        consent={{
          provider: 'naver',
          profile: { nickname: '장보는곰', ageRange: '30대', gender: '여성' },
        }}
      />
    ),
  },
  {
    id: 'social-consent-error',
    screenId: 'SCR-003',
    title: '소셜 모의 인증 · 오류(Figma에 없음)',
    figmaNodes: [],
    render: () => (
      <ConsumerLoginPage
        consent={{
          ...KAKAO_CONSENT,
          errorMessage: '이미 쓰고 있는 닉네임이에요. 닉네임을 바꿔 주세요.',
        }}
      />
    ),
  },
  {
    id: 'join',
    screenId: 'SCR-004',
    title: '추가 정보 입력 v2 · 선택 완료',
    figmaNodes: ['181:1809', '182:1794'],
    render: () => <JoinPage {...JOIN_SELECTED} />,
  },
  {
    id: 'join-unselected',
    screenId: 'SCR-004',
    title: '추가 정보 입력 v2 · 미선택',
    figmaNodes: ['181:1871'],
    render: () => <JoinPage nickname="장보는곰" />,
  },
  {
    id: 'join-submitting',
    screenId: 'SCR-004',
    title: '추가 정보 입력 · 저장 중(Figma에 없음)',
    figmaNodes: [],
    render: () => <JoinPage {...JOIN_SELECTED} isSubmitting />,
  },
  {
    id: 'join-error',
    screenId: 'SCR-004',
    title: '추가 정보 입력 · 저장 실패(Figma에 없음)',
    figmaNodes: [],
    render: () => (
      <JoinPage
        {...JOIN_SELECTED}
        error={{ message: '연령대와 성별을 모두 골라 주세요.', requestId: 'req_7f3c21' }}
      />
    ),
  },
  {
    id: 'join-nickname-error',
    screenId: 'SCR-004',
    title: '추가 정보 입력 · 닉네임 오류(Figma에 없음)',
    figmaNodes: [],
    render: () => <JoinPage {...JOIN_SELECTED} nicknameError="이미 사용 중인 닉네임입니다." />,
  },
  {
    id: 'join-welcome',
    screenId: 'SCR-004',
    title: '가입 완료 v2 · 환영',
    figmaNodes: ['181:1935', '182:1827'],
    render: () => <JoinPage {...JOIN_SELECTED} step="welcome" />,
  },
  {
    id: 'profile-edit',
    screenId: 'SCR-004',
    title: '내 정보 수정 · 기본',
    figmaNodes: ['199:2126', '199:2247'],
    render: () => <ProfileEditPage {...PROFILE_EDIT_DEFAULT} />,
  },
  {
    id: 'profile-edit-saved',
    screenId: 'SCR-004',
    // Figma 199:2188은 타일이 20대인데 안내 문구가 "30대·여성"이다. 화면은 지금 선택과 같은 저장 값일 때만 안내를 보이므로 30대로 맞췄다.
    title: '내 정보 수정 · 저장 완료(타일은 30대로 맞춤)',
    figmaNodes: ['199:2188'],
    render: () => (
      <ProfileEditPage
        {...PROFILE_EDIT_DEFAULT}
        initialAgeGroup="30대"
        savedProfile={{ ageGroup: '30대', gender: '여' }}
      />
    ),
  },
  {
    id: 'profile-edit-loading',
    screenId: 'SCR-004',
    title: '내 정보 수정 · 불러오는 중(Figma에 없음)',
    figmaNodes: [],
    render: () => <ProfileEditPage nickname="장보는곰" header={DEV_CONSUMER_HEADER} isLoading />,
  },
  {
    id: 'profile-edit-load-error',
    screenId: 'SCR-004',
    title: '내 정보 수정 · 불러오기 실패(Figma에 없음)',
    figmaNodes: [],
    render: () => (
      <ProfileEditPage
        nickname="장보는곰"
        header={DEV_CONSUMER_HEADER}
        loadError={DEV_LOAD_ERROR}
        onRetry={() => {}}
      />
    ),
  },
  {
    id: 'profile-edit-submitting',
    screenId: 'SCR-004',
    title: '내 정보 수정 · 저장 중(Figma에 없음)',
    figmaNodes: [],
    render: () => <ProfileEditPage {...PROFILE_EDIT_DEFAULT} isSubmitting />,
  },
  {
    id: 'profile-edit-save-error',
    screenId: 'SCR-004',
    title: '내 정보 수정 · 저장 실패(Figma에 없음)',
    figmaNodes: [],
    render: () => <ProfileEditPage {...PROFILE_EDIT_DEFAULT} saveError={DEV_LOAD_ERROR} />,
  },
  {
    id: 'my-page',
    screenId: 'SCR-011',
    title: '마이페이지·주문 내역 · 기본',
    figmaNodes: ['108:1264', '108:1396', '933:8254', '933:8364'],
    render: () => myScreen(<MyPage {...MY_PAGE_DEFAULT} />),
  },
  {
    id: 'my-page-delivered',
    screenId: 'SCR-011',
    title: '마이페이지·주문 내역 · 배송 완료',
    figmaNodes: ['753:4441', '753:4608'],
    render: () => myScreen(<MyPage {...MY_PAGE_DELIVERED} />),
  },
  {
    id: 'my-page-price-rating',
    // 화면은 마이페이지(SCR-011)이고 Figma 프레임 이름이 SCR-012다(가격 평가 시안).
    screenId: 'SCR-011',
    title:
      'SCR-012 마이페이지 · 배송 완료 카드 하단 가격 평가(답을 고르면 확인 뒤 사라짐, 제출 직후 787:5015·787:5301)',
    figmaNodes: ['787:4863', '787:5171', '787:5015', '787:5301'],
    render: () => myScreen(<MyPage {...MY_PAGE_PRICE_RATING} />),
  },
  {
    id: 'my-page-price-rating-many',
    screenId: 'SCR-011',
    title: 'SCR-012 마이페이지 · 가격 평가 묶음이 넘쳐 영역 안에서 가로 스크롤(테스트 상품 6개)',
    figmaNodes: ['791:5560'],
    render: () => myScreen(<MyPage {...MY_PAGE_PRICE_RATING_MANY} />),
  },
  {
    id: 'my-page-hidden-product',
    screenId: 'SCR-011',
    title: '마이페이지·주문 내역 · 내려간 상품 안내(둘째 상품 줄을 누르면 Toast)',
    figmaNodes: ['753:4752', '753:4770'],
    render: () => myScreen(<MyPage {...MY_PAGE_HIDDEN_PRODUCT} />),
  },
  {
    id: 'my-page-delivery-stages',
    screenId: 'SCR-011',
    title: '마이페이지·주문 내역 · 가상 배송 장면 단계별(정지)',
    figmaNodes: ['681:145', '681:182', '681:216', '681:260'],
    render: () => myScreen(<MyPage {...MY_PAGE_DELIVERY_STAGES} />),
  },
  {
    id: 'my-page-delivery-live',
    screenId: 'SCR-011',
    title: '마이페이지·주문 내역 · 가상 배송 장면 실시간(연 채 도착까지)',
    figmaNodes: ['681:427'],
    render: () => myScreen(<DeliveryLivePreview />),
  },
  {
    id: 'my-page-has-more',
    screenId: 'SCR-011',
    title: '마이페이지·주문 내역 · 주문 더 있음(더 보기)',
    figmaNodes: ['452:4048'],
    render: () => myScreen(<MyPage {...MY_PAGE_DEFAULT} hasMore onLoadMore={() => {}} />),
  },
  {
    id: 'my-page-empty',
    screenId: 'SCR-011',
    title: '마이페이지·주문 내역 · 주문 없음',
    figmaNodes: ['108:1340', '933:8467'],
    render: () =>
      myScreen(<MyPage {...MY_PAGE_DEFAULT} orders={[]} savedMoney={SAVED_MONEY_EMPTY} />),
  },
  {
    id: 'my-page-saved-money-loading',
    screenId: 'SCR-011',
    title: '마이페이지 · 지킨 돈 불러오는 중(Figma에 없음, 주문 내역은 그대로)',
    figmaNodes: [],
    render: () => myScreen(<MyPage {...MY_PAGE_DEFAULT} savedMoney={{ isLoading: true }} />),
  },
  {
    id: 'my-page-saved-money-error',
    screenId: 'SCR-011',
    title: '마이페이지 · 지킨 돈 불러오기 실패(Figma에 없음, 주문 내역은 그대로)',
    figmaNodes: [],
    render: () =>
      myScreen(
        <MyPage {...MY_PAGE_DEFAULT} savedMoney={{ error: DEV_LOAD_ERROR, onRetry: () => {} }} />,
      ),
  },
  {
    id: 'my-page-loading',
    screenId: 'SCR-011',
    title: '마이페이지·주문 내역 · 불러오는 중(Figma에 없음)',
    figmaNodes: [],
    render: () => myScreen(<MyPage {...MY_PAGE_DEFAULT} orders={[]} isLoading />),
  },
  {
    id: 'my-page-error',
    screenId: 'SCR-011',
    title: '마이페이지·주문 내역 · 불러오기 실패(Figma에 없음)',
    figmaNodes: [],
    render: () =>
      myScreen(
        <MyPage {...MY_PAGE_DEFAULT} orders={[]} error={DEV_LOAD_ERROR} onRetry={() => {}} />,
      ),
  },
  {
    id: 'consumer-home',
    screenId: 'SCR-005',
    title: '소비자 홈 · 기본',
    figmaNodes: ['96:5', '102:944'],
    render: () => homeScreen(homeDefaultPage()),
  },
  {
    id: 'consumer-home-loading',
    screenId: 'SCR-005',
    title: '소비자 홈 · 불러오는 중',
    figmaNodes: ['199:2817', '199:3103'],
    render: () => homeScreen(<ConsumerHomePage isLoading />),
  },
  {
    id: 'consumer-home-error',
    screenId: 'SCR-005',
    title: '소비자 홈 · 조회 오류(Figma에 없음)',
    figmaNodes: [],
    render: () => homeScreen(<ConsumerHomePage error={DEV_LOAD_ERROR} onRetry={() => {}} />),
  },
  {
    id: 'consumer-home-category-menu',
    screenId: 'SCR-005',
    title: '소비자 홈 · 카테고리 메뉴 펼침(마우스 오버)',
    figmaNodes: ['187:1756'],
    render: () =>
      homeScreen(homeDefaultPage(), {
        categoryMenuPreview: { activeCategoryId: MIDDLE_CATEGORY_IDS.noodle },
      }),
  },
  {
    id: 'consumer-header-category-sheet',
    screenId: 'SCR-005',
    title: '소비자 헤더 · 모바일 헤더의 카테고리 버튼으로 연 전체 화면(ROC-341)',
    figmaNodes: ['93:88', '187:2159'],
    render: () => homeScreen(homeDefaultPage(), { isMobileCategoryPreview: true }),
  },
  {
    id: 'consumer-header-cart-count',
    screenId: 'SCR-005',
    title: '소비자 헤더 · 장바구니 개수 바꿔 보기(애니메이션 확인, Figma에 없음)',
    figmaNodes: [],
    render: () => <CartCountPreview />,
  },
  {
    id: 'consumer-home-empty',
    screenId: 'SCR-005',
    title: '소비자 홈 · 진열 상품 없음(Figma에 없음)',
    figmaNodes: [],
    render: () => homeScreen(<ConsumerHomePage banners={DEV_HOME_BANNERS} />),
  },
  {
    id: 'shop',
    screenId: 'SCR-006',
    title: '장보기 · 기본',
    figmaNodes: ['97:116', '102:1054'],
    render: () => shopScreen(<ShopPage {...SHOP_DEFAULT} />),
  },
  {
    id: 'shop-subcategory-closed',
    screenId: 'SCR-006',
    title: '장보기 · 소분류 선택(스낵/과자 › 쿠키/비스킷), 패널 닫힘(초안 ROC-232)',
    figmaNodes: ['544:3191', '545:3519'],
    render: () =>
      shopScreen(
        <ShopPage
          {...SHOP_DEFAULT}
          selectedCategoryId={MIDDLE_CATEGORY_IDS.snack}
          subcategories={DEV_SNACK_SUBCATEGORIES}
          selectedSubcategoryId={DEV_SNACK_SUBCATEGORY_SELECTED_ID}
        />,
      ),
  },
  {
    id: 'shop-subcategory-open',
    screenId: 'SCR-006',
    title: '장보기 · 소분류 패널 열림(데스크톱 hover·모바일 탭, 초안 ROC-232)',
    figmaNodes: ['545:3295', '545:3605'],
    render: () =>
      shopScreen(
        <ShopPage
          {...SHOP_DEFAULT}
          selectedCategoryId={MIDDLE_CATEGORY_IDS.snack}
          subcategories={DEV_SNACK_SUBCATEGORIES}
          selectedSubcategoryId={DEV_SNACK_SUBCATEGORY_SELECTED_ID}
          isSubcategoryPanelDefaultOpen
        />,
      ),
  },
  {
    id: 'shop-subcategory-many',
    screenId: 'SCR-006',
    title: '장보기 · 소분류 19개 패널 열림(냉동/간편조리식품, 소분류 미선택, 초안 ROC-232)',
    figmaNodes: ['545:3400'],
    render: () =>
      shopScreen(
        <ShopPage
          {...SHOP_DEFAULT}
          selectedCategoryId={MIDDLE_CATEGORY_IDS.frozenMeal}
          subcategories={DEV_FROZEN_SUBCATEGORIES}
          isSubcategoryPanelDefaultOpen
        />,
      ),
  },
  {
    id: 'shop-loading',
    screenId: 'SCR-006',
    title: '장보기 · 불러오는 중(Figma에 없음)',
    figmaNodes: [],
    render: () => shopScreen(<ShopPage categories={DEV_CATEGORIES} isLoading />),
  },
  {
    id: 'shop-error',
    screenId: 'SCR-006',
    title: '장보기 · 조회 오류(Figma에 없음)',
    figmaNodes: [],
    render: () =>
      shopScreen(
        <ShopPage categories={DEV_CATEGORIES} error={DEV_LOAD_ERROR} onRetry={() => {}} />,
      ),
  },
  {
    id: 'shop-empty',
    screenId: 'SCR-006',
    title: '장보기 · 진열 상품 없음(Figma에 없음)',
    figmaNodes: [],
    render: () => shopScreen(<ShopPage categories={DEV_CATEGORIES} products={[]} totalCount={0} />),
  },
  {
    id: 'shop-search-empty',
    screenId: 'SCR-006',
    title: '장보기 · 검색 결과 없음',
    figmaNodes: ['97:251'],
    render: () =>
      shopScreen(
        <ShopPage categories={DEV_CATEGORIES} keyword="트러플 라면" products={[]} totalCount={0} />,
        { searchKeyword: '트러플 라면' },
      ),
  },
  {
    id: 'shop-search-result',
    screenId: 'SCR-006',
    title: '장보기 · 검색 결과(Figma에 없음)',
    figmaNodes: [],
    render: () =>
      shopScreen(<ShopPage {...SHOP_DEFAULT} keyword="비빔면" totalCount={3} />, {
        searchKeyword: '비빔면',
      }),
  },
  {
    id: 'shop-category-empty',
    screenId: 'SCR-006',
    title: '장보기 · 분류 결과 없음(Figma에 없음)',
    figmaNodes: [],
    render: () =>
      shopScreen(
        <ShopPage
          categories={DEV_CATEGORIES}
          selectedCategoryId={MIDDLE_CATEGORY_IDS.mealKit}
          products={[]}
          totalCount={0}
        />,
      ),
  },
  {
    id: 'shop-category-menu',
    screenId: 'SCR-006',
    title: '장보기 · 카테고리 메뉴 펼침(스낵/과자 오버)',
    figmaNodes: ['187:1965'],
    render: () =>
      shopScreen(<ShopPage {...SHOP_DEFAULT} />, {
        categoryMenuPreview: { activeCategoryId: MIDDLE_CATEGORY_IDS.snack },
      }),
  },
  {
    id: 'shop-mobile-search',
    screenId: 'SCR-006',
    title: '장보기 · 모바일 검색 전체 화면(새로 디자인, ROC-35)',
    figmaNodes: ['424:2933'],
    render: () => shopScreen(<ShopPage {...SHOP_DEFAULT} />, { isMobileSearchPreview: true }),
  },
  {
    id: 'shop-category-sheet',
    screenId: 'SCR-006',
    title: '장보기 · 모바일 카테고리 전체 화면',
    figmaNodes: ['187:2159'],
    render: () =>
      shopScreen(
        <ShopPage
          {...SHOP_DEFAULT}
          categoryItems={SHOP_CATEGORY_MOCKS_WITH_CLOSED.items}
          isCategoryMenuOpen
          onCloseCategoryMenu={() => {}}
        />,
      ),
  },
  {
    id: 'shop-categories-loading',
    screenId: 'SCR-006',
    title: '장보기 · 분류 불러오는 중(Figma에 없음)',
    figmaNodes: [],
    render: () =>
      shopScreen(
        <ShopPage
          products={DEV_SHOP_PRODUCTS}
          totalCount={24}
          categoryLoad={{ isLoading: true }}
          categoryItems={[]}
          isCategoryMenuOpen
          onCloseCategoryMenu={() => {}}
        />,
      ),
  },
  {
    id: 'shop-categories-error',
    screenId: 'SCR-006',
    title: '장보기 · 분류 조회 오류(Figma에 없음)',
    figmaNodes: [],
    render: () =>
      shopScreen(
        <ShopPage
          products={DEV_SHOP_PRODUCTS}
          totalCount={24}
          categoryLoad={{ error: DEV_LOAD_ERROR, onRetry: () => {} }}
        />,
      ),
  },
  {
    id: 'shop-has-more',
    screenId: 'SCR-006',
    title: '장보기 · 다음 페이지 있음(Figma에 없음)',
    figmaNodes: [],
    render: () => shopScreen(<ShopPage {...SHOP_DEFAULT} hasMore onLoadMore={() => {}} />),
  },
  {
    id: 'shop-loading-more',
    screenId: 'SCR-006',
    title: '장보기 · 다음 페이지 불러오는 중(Figma에 없음)',
    figmaNodes: [],
    render: () => shopScreen(<ShopPage {...SHOP_DEFAULT} hasMore isLoadingMore />),
  },
  {
    id: 'product-detail',
    screenId: 'SCR-007',
    title: '상품 상세 · 기본',
    figmaNodes: ['98:268', '102:1149'],
    render: () => detailScreen(<ProductDetailPage {...DETAIL_DEFAULT} />),
  },
  {
    id: 'product-detail-unavailable',
    screenId: 'SCR-007',
    title: '상품 상세 · 볼 수 없는 상품',
    figmaNodes: ['199:2280', '199:2321'],
    render: () => detailScreen(<ProductDetailPage isUnavailable />),
  },
  {
    id: 'product-detail-loading',
    screenId: 'SCR-007',
    title: '상품 상세 · 불러오는 중(Figma에 없음)',
    figmaNodes: [],
    render: () => detailScreen(<ProductDetailPage isLoading />),
  },
  {
    id: 'product-detail-error',
    screenId: 'SCR-007',
    title: '상품 상세 · 조회 오류(Figma에 없음)',
    figmaNodes: [],
    render: () => detailScreen(<ProductDetailPage error={DEV_LOAD_ERROR} onRetry={() => {}} />),
  },
  {
    id: 'product-detail-view-only',
    screenId: 'SCR-007',
    title: '상품 상세 · 담기·구매 불가(운영자 조회, Figma에 없음)',
    figmaNodes: [],
    render: () => detailScreen(<ProductDetailPage {...DETAIL_DEFAULT} canPurchase={false} />),
  },
  {
    id: 'cart',
    screenId: 'SCR-008',
    title: '장바구니 · 담은 상품 있음(3종 4개)',
    figmaNodes: ['100:320', '103:1109'],
    render: () => overHome(<CartPreview initialItems={DEV_CART_ITEMS} />),
  },
  {
    id: 'cart-empty',
    screenId: 'SCR-008',
    title: '장바구니 · 빈 장바구니(모바일은 Figma에 없음)',
    figmaNodes: ['100:442'],
    render: () => overHome(<CartModal open items={[]} onClose={noop} />),
  },
  {
    id: 'checkout',
    screenId: 'SCR-009',
    title: '가상 주문·결제 · 기본(3종 4개, 동의 체크)',
    figmaNodes: ['100:500', '103:1175'],
    render: () =>
      overHome(<CheckoutModal open items={DEV_CHECKOUT_ITEMS} onClose={noop} initialIsAgreed />),
  },
  {
    id: 'checkout-easy-pay',
    screenId: 'SCR-009',
    title: '가상 주문·결제 · 간편결제 선택(결제 앱 3칸)',
    figmaNodes: ['831:5609', '831:6033'],
    render: () =>
      overHome(
        <CheckoutModal
          open
          items={DEV_CHECKOUT_ITEMS}
          onClose={noop}
          initialPaymentMethod="easyPay"
          initialIsAgreed
        />,
      ),
  },
  {
    id: 'checkout-bank-transfer',
    screenId: 'SCR-009',
    title: '가상 주문·결제 · 무통장 입금 선택(은행 3칸·가상 계좌)',
    figmaNodes: ['831:5816', '831:6080'],
    render: () =>
      overHome(
        <CheckoutModal
          open
          items={DEV_CHECKOUT_ITEMS}
          onClose={noop}
          initialPaymentMethod="bankTransfer"
          initialIsAgreed
        />,
      ),
  },
  {
    id: 'checkout-single',
    screenId: 'SCR-009',
    title: '가상 주문·결제 · 상품 상세 바로 구매(1개, Figma에 없음)',
    figmaNodes: [],
    render: () =>
      detailScreen(
        <>
          <ProductDetailPage {...DETAIL_DEFAULT} />
          <CheckoutModal open items={DEV_BUY_NOW_ITEMS} onClose={noop} />
        </>,
      ),
  },
  {
    id: 'checkout-agree-error',
    screenId: 'SCR-009',
    title: '가상 주문·결제 · 동의 미체크 오류',
    figmaNodes: ['199:2392'],
    render: () =>
      overHome(
        <CheckoutModal open items={DEV_CHECKOUT_ITEMS} onClose={noop} initialHasSubmitAttempt />,
      ),
  },
  {
    id: 'checkout-processing',
    screenId: 'SCR-009',
    title: '가상 주문·결제 · 결제 처리 중',
    figmaNodes: ['100:602'],
    render: () =>
      overHome(
        <CheckoutModal
          open
          items={DEV_CHECKOUT_ITEMS}
          onClose={noop}
          initialIsAgreed
          isSubmitting
        />,
      ),
  },
  {
    id: 'checkout-failed',
    screenId: 'SCR-009',
    title: '가상 주문·결제 · 결제 실패(Figma에 없음)',
    figmaNodes: [],
    render: () =>
      overHome(
        <CheckoutModal
          open
          items={DEV_CHECKOUT_ITEMS}
          onClose={noop}
          initialIsAgreed
          submitError={DEV_LOAD_ERROR}
        />,
      ),
  },
  {
    id: 'order-complete',
    screenId: 'SCR-010',
    // Figma 100:1165·103:1225는 가격 평가 영역이 있는 이전안이다(ROC-315). 이 모습은 그 영역만 뺀 것으로, Figma 프레임에 수정 방향 메모가 있다.
    title: '가상 주문 완료 · 가격 평가 영역 없음(Figma는 영역이 있는 이전안, 영역만 뺀 모습)',
    figmaNodes: ['100:1165', '103:1225'],
    render: () => overHome(<OrderCompleteModal open order={DEV_COMPLETED_ORDER} onClose={noop} />),
  },
  {
    id: 'biz-login',
    screenId: 'SCR-014',
    title: '기업 로그인 · 기본',
    figmaNodes: ['188:3313', '189:3398'],
    render: () => <BizLoginPage />,
  },
  {
    id: 'biz-login-failed',
    screenId: 'SCR-014',
    title: '기업 로그인 · 로그인 실패',
    figmaNodes: ['188:3371'],
    render: () => <BizLoginPage errorMessage={FIGMA_LOGIN_FAILED} />,
  },
  {
    id: 'biz-login-submitting',
    screenId: 'SCR-014',
    title: '기업 로그인 · 요청 중(Figma에 없음)',
    figmaNodes: [],
    render: () => <BizLoginPage isSubmitting />,
  },
  {
    id: 'biz-signup-company',
    screenId: 'SCR-015',
    title: '기업 회원가입 · 1단계 회사 정보',
    figmaNodes: ['188:3429', '189:3430'],
    render: () => <BizSignupPage step="company" />,
  },
  {
    id: 'biz-signup-duplicate',
    screenId: 'SCR-015',
    title: '기업 회원가입 · 1단계 번호 중복',
    figmaNodes: ['188:3493'],
    render: () => (
      <BizSignupPage
        step="company"
        companyDefaults={{ name: '가온식품', bizRegNo: '123-45-67890' }}
        fieldErrors={{ bizRegNo: FIGMA_BIZ_REG_NO_TAKEN }}
      />
    ),
  },
  {
    id: 'biz-signup-checking',
    screenId: 'SCR-015',
    title: '기업 회원가입 · 1단계 번호 확인 중(Figma에 없음)',
    figmaNodes: [],
    render: () => (
      <BizSignupPage
        step="company"
        companyDefaults={{ name: '가온식품', bizRegNo: '123-45-67890' }}
        isSubmitting
      />
    ),
  },
  {
    id: 'biz-signup-check-failed',
    screenId: 'SCR-015',
    title: '기업 회원가입 · 1단계 번호 확인 통신 오류(Figma에 없음)',
    figmaNodes: [],
    render: () => (
      <BizSignupPage
        step="company"
        companyDefaults={{ name: '가온식품', bizRegNo: '123-45-67890' }}
        errorMessage="잠시 후 다시 시도해 주세요."
      />
    ),
  },
  {
    id: 'biz-signup-account',
    screenId: 'SCR-015',
    title: '기업 회원가입 · 2단계 로그인 계정',
    figmaNodes: ['188:3557', '195:3877'],
    render: () => (
      <BizSignupPage step="account" verifiedCompany={VERIFIED_COMPANY} onBack={() => {}} />
    ),
  },
  {
    id: 'biz-signup-account-error',
    screenId: 'SCR-015',
    title: '기업 회원가입 · 2단계 입력 오류(Figma에 없음)',
    figmaNodes: [],
    render: () => (
      <BizSignupPage
        step="account"
        verifiedCompany={VERIFIED_COMPANY}
        onBack={() => {}}
        fieldErrors={{
          loginId: '이미 쓰고 있는 아이디예요.',
          passwordConfirm: '비밀번호가 서로 달라요.',
        }}
      />
    ),
  },
  {
    id: 'biz-signup-complete',
    screenId: 'SCR-015',
    title: '기업 회원가입 · 가입 완료',
    figmaNodes: ['188:3629', '189:3465'],
    render: () => <BizSignupPage step="complete" verifiedCompany={VERIFIED_COMPANY} />,
  },
  {
    id: 'biz-idea',
    screenId: 'SCR-017',
    title: '아이디어 사전 분석 입력 · 기본 · 카테고리 범위 안내(모바일은 997:9293)',
    figmaNodes: ['992:9169', '997:9293'],
    render: () => bizIdeaInputScreen({ initialOneLiner: IDEA_ONE_LINER }),
  },
  {
    id: 'biz-idea-missing',
    screenId: 'SCR-017',
    title: '아이디어 사전 분석 입력 · 소개 누락',
    figmaNodes: ['171:2972'],
    render: () => bizIdeaInputScreen({ initialHasSubmitAttempt: true }),
  },
  {
    id: 'biz-idea-running',
    screenId: 'SCR-017',
    title: '아이디어 사전 분석 입력 · 분석 중(분류 완료·가격 진행 중)',
    figmaNodes: ['171:3105'],
    render: () =>
      bizIdeaInputScreen({
        initialOneLiner: IDEA_ONE_LINER,
        analysis: { status: 'running', agents: mockAgentStatuses(2) },
      }),
  },
  {
    id: 'biz-idea-running-server',
    screenId: 'SCR-017',
    title:
      '아이디어 사전 분석 입력 · 분석 중(실제 API 기준: 서버 상태 하나라 모든 단계 진행 중, Figma 171:3105와 다름)',
    figmaNodes: [],
    render: () =>
      bizIdeaInputScreen({
        initialOneLiner: IDEA_ONE_LINER,
        analysis: {
          status: 'running',
          agents: agentStatusesForRunning('RUNNING'),
        },
      }),
  },
  {
    id: 'biz-idea-unmapped',
    screenId: 'SCR-017',
    title: '아이디어 사전 분석 입력 · 분류 불가(CATEGORY_UNMAPPED) · 카테고리 범위 안내',
    figmaNodes: ['992:9249'],
    render: () => bizIdeaFailedScreen({ code: 'CATEGORY_UNMAPPED', message: '' }),
  },
  {
    id: 'biz-idea-saved',
    screenId: 'SCR-017',
    title: '아이디어 사전 분석 입력 · 임시 저장됨',
    figmaNodes: ['193:3826'],
    render: () =>
      bizIdeaInputScreen({ initialOneLiner: IDEA_ONE_LINER, draftSavedAt: '2026-10-28T05:32:00Z' }),
  },
  {
    id: 'biz-idea-ai-error',
    screenId: 'SCR-017',
    title: '아이디어 사전 분석 입력 · AI 오류(다시 시도·바로 만들기, Figma에 없음)',
    figmaNodes: [],
    render: () =>
      bizIdeaFailedScreen({
        code: 'AI_UNAVAILABLE',
        message: 'LLM 응답 오류로 3번 시도 모두 실패했습니다.',
        requestId: 'req_7f3c21',
      }),
  },
  {
    id: 'biz-idea-wait-expired',
    screenId: 'SCR-017',
    title:
      '아이디어 사전 분석 입력 · 네이버 조회 결과를 제때 받지 못함(WAIT_EXPIRED, Figma에 없음)',
    figmaNodes: [],
    render: () =>
      bizIdeaFailedScreen({
        code: 'WAIT_EXPIRED',
        message: '네이버 조회 결과를 받지 못했습니다.',
        requestId: 'req_7f3c21',
      }),
  },
  {
    id: 'biz-idea-internal-error',
    screenId: 'SCR-017',
    title: '아이디어 사전 분석 입력 · 서버 내부 오류(INTERNAL_ERROR, Figma에 없음)',
    figmaNodes: [],
    render: () =>
      bizIdeaFailedScreen({
        code: 'INTERNAL_ERROR',
        message: '서버 내부 오류가 발생했습니다.',
        requestId: 'req_7f3c21',
      }),
  },
  {
    id: 'biz-idea-job-not-found',
    screenId: 'SCR-017',
    title: '아이디어 사전 분석 입력 · 이어 조회하던 작업이 없음(JOB_NOT_FOUND, Figma에 없음)',
    figmaNodes: [],
    render: () =>
      bizIdeaFailedScreen({
        code: 'JOB_NOT_FOUND',
        message: '작업이 없거나 보관 기간이 지났습니다.',
        requestId: 'req_7f3c21',
      }),
  },
  {
    id: 'biz-idea-budget',
    screenId: 'SCR-017',
    title: '아이디어 사전 분석 입력 · AI 월 예산 상한(AI_BUDGET_EXCEEDED, Figma에 없음)',
    figmaNodes: [],
    render: () =>
      bizIdeaFailedScreen({
        code: 'AI_BUDGET_EXCEEDED',
        message: '이번 달 AI 분석 한도에 도달했어요. 상품 페이지는 바로 만들 수 있어요.',
        requestId: 'req_7f3c21',
      }),
  },
  {
    id: 'biz-idea-result',
    screenId: 'SCR-018',
    title: '아이디어 사전 분석 결과 · 기본(모바일은 172:3535)',
    figmaNodes: ['172:3147', '172:3535'],
    render: () => bizIdeaResultScreen(MOCK_IDEA_ANALYSIS_RESULT),
  },
  {
    id: 'biz-idea-result-partial',
    screenId: 'SCR-018',
    title: '아이디어 사전 분석 결과 · 일부 결과 없음(합성어 값 없음·값 적음)',
    figmaNodes: ['172:3362'],
    render: () => bizIdeaResultScreen(MOCK_IDEA_ANALYSIS_PARTIAL),
  },
  {
    id: 'biz-idea-result-template',
    screenId: 'SCR-018',
    title: '아이디어 사전 분석 결과 · 템플릿 문장(요소 하나)',
    figmaNodes: ['486:4428'],
    render: () => bizIdeaResultScreen(MOCK_IDEA_ANALYSIS_TEMPLATE),
  },
  {
    id: 'biz-idea-result-price-insufficient',
    screenId: 'SCR-018',
    title:
      '아이디어 사전 분석 결과 · 가격 표본 부족(Figma 프레임은 기본과 같아 화면은 Figma에 없음)',
    figmaNodes: ['486:4944'],
    render: () => bizIdeaResultScreen(MOCK_IDEA_ANALYSIS_PRICE_INSUFFICIENT),
  },
  {
    id: 'biz-idea-result-price-unavailable',
    screenId: 'SCR-018',
    title: '아이디어 사전 분석 결과 · 가격 참고를 받지 못함(priceStats null, Figma에 없음)',
    figmaNodes: [],
    render: () => bizIdeaResultScreen(MOCK_IDEA_ANALYSIS_PRICE_UNAVAILABLE),
  },
  {
    id: 'biz-idea-result-all-failed',
    screenId: 'SCR-018',
    title: '아이디어 사전 분석 결과 · 모든 요소 조회 실패(고정 문장, Figma에 없음)',
    figmaNodes: [],
    render: () => bizIdeaResultScreen(MOCK_IDEA_ANALYSIS_ALL_FAILED),
  },
  {
    id: 'biz-idea-result-no-trend',
    screenId: 'SCR-018',
    title: '아이디어 사전 분석 결과 · 조회할 요소 없음(trend 없음, Figma에 없음)',
    figmaNodes: [],
    render: () => bizIdeaResultScreen(MOCK_IDEA_ANALYSIS_NO_TREND),
  },
  {
    id: 'biz-idea-result-long-combination',
    screenId: 'SCR-018',
    title:
      '아이디어 사전 분석 결과 · 긴 조합명(좁은 화면에서 이름이 길어도 월 검색 수가 잘리지 않는지 확인용, Figma에 없음)',
    figmaNodes: [],
    render: () => bizIdeaResultScreen(DEV_LONG_COMBINATION_RESULT),
  },
  {
    id: 'biz-create-from-idea',
    screenId: 'SCR-019',
    title: '상품 페이지 작성 · 1차 분석 결과 불러옴(분류·키워드 채움, 상단·안내는 50:347 참고)',
    figmaNodes: ['50:347'],
    render: () =>
      bizCreateScreen({
        route: 'idea',
        initialValues: toProductPrefill(MOCK_IDEA_ANALYSIS_RESULT, MOCK_CATEGORIES.items),
        routeNotice: loadedAnalysisNotice(MOCK_IDEA_ANALYSIS_RESULT),
        priceReference: toPriceReferenceState(
          MOCK_PRICE_STATS[MOCK_IDEA_ANALYSIS_RESULT.category.id],
        ),
      }),
  },
  {
    id: 'biz-create',
    screenId: 'SCR-019',
    title: '상품 페이지 작성 · 바로 만들기 · 기본(가격 참고 미선택)',
    figmaNodes: ['193:3440'],
    render: () => bizCreateScreen(),
  },
  {
    id: 'biz-create-filled',
    screenId: 'SCR-019',
    title:
      '상품 페이지 작성 · 값·대표 이미지 채움 + 가격 참고 정상 + 미리보기(입력 칸은 50:347 참고)',
    figmaNodes: ['50:347', '53:1312'],
    render: () =>
      bizCreateScreen({
        ...BIZ_CREATE_FILLED_PRICE,
        priceReference: { status: 'ok', stats: DEV_SNACK_STATS },
      }),
  },
  {
    id: 'biz-create-draft-running',
    screenId: 'SCR-019',
    title:
      '상품 페이지 작성 · 설명 초안 만드는 중(상세 설명을 비우고 "설명 초안 만들기"를 누르면 계속 진행 중. 상단 안내는 193:3640 참고)',
    figmaNodes: ['193:3640'],
    render: () =>
      bizCreateScreen({
        ...BIZ_CREATE_FILLED_PRICE,
        initialValues: { ...BIZ_CREATE_FILLED, description: '' },
        priceReference: { status: 'ok', stats: DEV_SNACK_STATS },
        introDraftApi: createMockIntroDraftApi('running'),
      }),
  },
  {
    id: 'biz-create-draft-completed',
    screenId: 'SCR-019',
    title:
      '상품 페이지 작성 · 설명 초안 완료(상세 설명을 비우고 "설명 초안 만들기"를 누르면 초안이 채워지고 검사 통과. 입력 칸은 50:347 참고)',
    figmaNodes: ['50:347'],
    render: () =>
      bizCreateScreen({
        ...BIZ_CREATE_FILLED_PRICE,
        initialValues: { ...BIZ_CREATE_FILLED, description: '' },
        priceReference: { status: 'ok', stats: DEV_SNACK_STATS },
        introDraftApi: createMockIntroDraftApi('completed'),
      }),
  },
  {
    id: 'biz-create-draft-warnings',
    screenId: 'SCR-019',
    title:
      '상품 페이지 작성 · 설명 초안 완료 · 금지어 검사 미통과·확인할 숫자(상세 설명을 비우고 버튼을 누른다, Figma에 없음)',
    figmaNodes: [],
    render: () =>
      bizCreateScreen({
        ...BIZ_CREATE_FILLED_PRICE,
        initialValues: { ...BIZ_CREATE_FILLED, description: '' },
        priceReference: { status: 'ok', stats: DEV_SNACK_STATS },
        introDraftApi: createMockIntroDraftApi('completed-with-warnings'),
      }),
  },
  {
    id: 'biz-create-draft-failed',
    screenId: 'SCR-019',
    title:
      '상품 페이지 작성 · 설명 초안 실패(상세 설명을 비우고 "설명 초안 만들기"를 누르면 실패 안내와 다시 시도. 50:736 참고)',
    figmaNodes: ['50:736'],
    render: () =>
      bizCreateScreen({
        ...BIZ_CREATE_FILLED_PRICE,
        initialValues: { ...BIZ_CREATE_FILLED, description: '' },
        priceReference: { status: 'ok', stats: DEV_SNACK_STATS },
        introDraftApi: createMockIntroDraftApi('failed'),
      }),
  },
  {
    id: 'biz-create-description-too-long',
    screenId: 'SCR-019',
    title:
      '상품 페이지 작성 · 상세 설명 500자 초과(글자 수·오류 표시, 임시 저장·최종 미리보기 막힘, ROC-292. Figma에 없음)',
    figmaNodes: [],
    render: () =>
      bizCreateScreen({
        ...BIZ_CREATE_FILLED_PRICE,
        initialValues: { ...BIZ_CREATE_FILLED, description: DEV_LONG_DESCRIPTION },
        priceReference: { status: 'ok', stats: DEV_SNACK_STATS },
      }),
  },
  {
    id: 'biz-create-price-loading',
    screenId: 'SCR-019',
    title: '상품 페이지 작성 · 가격 참고 불러오는 중(Figma에 없음)',
    figmaNodes: [],
    render: () =>
      bizCreateScreen({ ...BIZ_CREATE_FILLED_PRICE, priceReference: { status: 'loading' } }),
  },
  {
    id: 'biz-create-price-insufficient',
    screenId: 'SCR-019',
    title: '상품 페이지 작성 · 가격 참고 표본 부족(Figma에 없음)',
    figmaNodes: [],
    render: () =>
      bizCreateScreen({
        ...BIZ_CREATE_FILLED_PRICE,
        priceReference: { status: 'insufficient', sampleCount: 2 },
      }),
  },
  {
    id: 'biz-create-price-not-found',
    screenId: 'SCR-019',
    title: '상품 페이지 작성 · 가격 참고 통계 없음(Figma에 없음)',
    figmaNodes: [],
    render: () =>
      bizCreateScreen({ ...BIZ_CREATE_FILLED_PRICE, priceReference: { status: 'not-found' } }),
  },
  {
    id: 'biz-create-price-error',
    screenId: 'SCR-019',
    title: '상품 페이지 작성 · 가격 참고 조회 오류(Figma에 없음)',
    figmaNodes: [],
    render: () =>
      bizCreateScreen({
        ...BIZ_CREATE_FILLED_PRICE,
        priceReference: { status: 'error', error: DEV_LOAD_ERROR },
        onRetryPriceReference: noop,
      }),
  },
  {
    id: 'biz-create-error',
    screenId: 'SCR-019',
    title: '상품 페이지 작성 · 입력 오류(필수값·이미지 누락·금지어)',
    figmaNodes: ['50:537'],
    render: () =>
      bizCreateScreen({
        initialValues: {
          ...BIZ_CREATE_FILLED,
          price: '',
          subCategoryId: '',
          description:
            '비비고 스타일의 고소한 버터풍미 오징어채.\n간편하게 즐기는 영양 간식입니다.',
        },
        initialHasSubmitAttempt: true,
        forbiddenHits: [{ field: 'description', words: ['비비고'] }],
        priceReference: { status: 'ok', stats: DEV_SNACK_STATS },
      }),
  },
  {
    id: 'biz-create-categories-loading',
    screenId: 'SCR-019',
    title: '상품 페이지 작성 · 분류 목록 불러오는 중(Figma에 없음)',
    figmaNodes: [],
    render: () => bizCreateScreen({ categories: undefined, isCategoryLoading: true }),
  },
  {
    id: 'biz-create-categories-error',
    screenId: 'SCR-019',
    title: '상품 페이지 작성 · 분류 목록 조회 오류(Figma에 없음)',
    figmaNodes: [],
    render: () =>
      bizCreateScreen({
        categories: undefined,
        categoryLoadError: DEV_LOAD_ERROR,
        onRetryCategories: noop,
      }),
  },
  {
    id: 'biz-create-image-gen-default',
    screenId: 'SCR-019',
    title: '상품 페이지 작성 · 대표 이미지 AI 생성 · 기본 (Figma 데스크톱 1440·모바일 390)',
    figmaNodes: ['774:6402', '777:7842'],
    render: () => bizCreateGenerationScreen(null),
  },
  {
    id: 'biz-create-image-gen-required-missing',
    screenId: 'SCR-019',
    title: '상품 페이지 작성 · 대표 이미지 AI 생성 · 필수값 비어 막힘',
    figmaNodes: ['774:6607', '777:8008'],
    render: () => (
      <GenerationPreview
        render={(imageGeneration) =>
          bizCreateScreen({
            imageGeneration,
            generationGroupId: MOCK_GENERATION_GROUP_ID,
            onApplyGeneratedImage: noop,
          })
        }
      />
    ),
  },
  {
    id: 'biz-create-image-gen-running',
    screenId: 'SCR-019',
    title: '상품 페이지 작성 · 대표 이미지 AI 생성 · 생성 중',
    figmaNodes: ['774:6806', '777:8174'],
    render: () => bizCreateGenerationScreen('running'),
  },
  {
    id: 'biz-create-image-gen-result',
    screenId: 'SCR-019',
    title:
      '상품 페이지 작성 · 대표 이미지 AI 생성 · 결과 (입력을 고친 뒤라 다시 만들 수 있는 모양)',
    figmaNodes: ['774:7014', '777:8343'],
    render: () => bizCreateGenerationScreen('result'),
  },
  {
    id: 'biz-create-image-gen-unchanged',
    screenId: 'SCR-019',
    title: '상품 페이지 작성 · 대표 이미지 AI 생성 · 다시 만들기 막힘 (입력 그대로)',
    figmaNodes: ['775:7222', '777:8880'],
    render: () => bizCreateGenerationScreen('unchanged'),
  },
  {
    id: 'biz-create-image-gen-applied',
    screenId: 'SCR-019',
    title: '상품 페이지 작성 · 대표 이미지 AI 생성 · 적용 후',
    figmaNodes: ['775:7437', '777:9056'],
    render: () => bizCreateGenerationScreen('applied', { image: DEV_GENERATED_IMAGE }),
  },
  {
    id: 'biz-create-image-gen-failed',
    screenId: 'SCR-019',
    title: '상품 페이지 작성 · 대표 이미지 AI 생성 · 오류 (생성 실패)',
    figmaNodes: ['775:7641', '777:9198'],
    render: () => bizCreateGenerationScreen('failed'),
  },
  {
    id: 'biz-create-image-gen-limit',
    screenId: 'SCR-019',
    title: '상품 페이지 작성 · 대표 이미지 AI 생성 · 오류 (횟수 소진)',
    figmaNodes: ['775:7849', '777:9367'],
    render: () => bizCreateGenerationScreen('limit'),
  },
  {
    id: 'biz-create-image-gen-daily-limit',
    screenId: 'SCR-019',
    title: '상품 페이지 작성 · 대표 이미지 AI 생성 · 오류 (하루 상한)',
    figmaNodes: ['775:8067', '777:9546'],
    render: () => bizCreateGenerationScreen('daily-limit'),
  },
  {
    id: 'biz-create-image-gen-unavailable',
    screenId: 'SCR-019',
    title: '상품 페이지 작성 · 대표 이미지 AI 생성 · 오류 (AI 사용 불가)',
    figmaNodes: ['775:8275', '777:9715'],
    render: () => bizCreateGenerationScreen('unavailable'),
  },
  {
    id: 'biz-create-image-gen-budget',
    screenId: 'SCR-019',
    title: '상품 페이지 작성 · 대표 이미지 AI 생성 · 오류 (예산 초과)',
    figmaNodes: ['780:9263', '780:9435'],
    render: () => bizCreateGenerationScreen('budget'),
  },
  {
    id: 'biz-create-image-uploading',
    screenId: 'SCR-019',
    title: '상품 페이지 작성 · 대표 이미지 올리는 중(Figma에 없음, Filled 모양)',
    figmaNodes: [],
    render: () =>
      bizCreateImageScreen({ image: { status: 'uploading', selected: DEV_SELECTED_IMAGE } }),
  },
  {
    id: 'biz-create-image-type-error',
    screenId: 'SCR-019',
    title: '상품 페이지 작성 · 대표 이미지 형식 오류(Upload Box Error 30:71 모양)',
    figmaNodes: ['30:71'],
    render: () => bizCreateImageScreen({ initialImageSelectionError: 'type' }),
  },
  {
    id: 'biz-create-image-size-error',
    screenId: 'SCR-019',
    title: '상품 페이지 작성 · 대표 이미지 크기 오류(Upload Box Error 30:71 모양)',
    figmaNodes: ['30:71'],
    render: () => bizCreateImageScreen({ initialImageSelectionError: 'size' }),
  },
  {
    id: 'biz-create-image-replace-error',
    screenId: 'SCR-019',
    title: '상품 페이지 작성 · 올린 이미지가 있는데 바꾼 파일이 형식 오류(Figma에 없음)',
    figmaNodes: [],
    render: () =>
      bizCreateImageScreen({ image: DEV_UPLOADED_IMAGE, initialImageSelectionError: 'type' }),
  },
  {
    id: 'biz-create-image-upload-failed',
    screenId: 'SCR-019',
    title: '상품 페이지 작성 · 대표 이미지 업로드 실패(Upload Box Error 30:71 모양 + 다시 시도)',
    figmaNodes: ['30:71'],
    render: () => bizCreateImageScreen({ image: DEV_UPLOAD_FAILED, onRetryImageUpload: noop }),
  },
  {
    id: 'biz-final',
    screenId: 'SCR-020',
    title: '최종 미리보기·기업 확인 · 기본(확인 동의 체크, 모바일은 53:1451)',
    figmaNodes: ['51:962', '53:1451'],
    render: () =>
      bizCreateImageScreen({
        image: DEV_UPLOADED_IMAGE,
        initialStep: 'final',
        initialIsAgreed: true,
      }),
  },
  {
    id: 'biz-final-check-failed',
    screenId: 'SCR-020',
    title: '최종 미리보기·기업 확인 · 검사 미통과(금지어)',
    figmaNodes: ['51:1061'],
    render: () =>
      bizCreateImageScreen({
        image: DEV_UPLOADED_IMAGE,
        initialStep: 'final',
        productCheck: {
          result: 'fail',
          hits: [{ text: '비비고', field: 'description', start: 0, end: 3 }],
          checkedAt: '2026-11-02T00:00:00Z',
        },
      }),
  },
  {
    id: 'biz-final-submit-failed',
    screenId: 'SCR-020',
    title: '최종 미리보기·기업 확인 · 진열 요청 실패(409, "확정 및 진열 요청"을 누르면 나타남)',
    figmaNodes: [],
    render: () =>
      bizCreateImageScreen({
        image: DEV_UPLOADED_IMAGE,
        initialStep: 'final',
        initialIsAgreed: true,
        onSubmit: async () => ({
          status: 'failed',
          failure: {
            error: {
              message: '이미 심사 대기 중인 진열 요청이 있습니다.',
              requestId: 'req_7f3c21',
            },
            isDraftMissing: false,
          },
        }),
      }),
  },
  {
    id: 'biz-final-submitting',
    screenId: 'SCR-020',
    title:
      '최종 미리보기·기업 확인 · 진열 요청 중(Figma에 없음, "확정 및 진열 요청"을 누르면 나타남)',
    figmaNodes: [],
    render: () =>
      bizCreateImageScreen({
        image: DEV_UPLOADED_IMAGE,
        initialStep: 'final',
        initialIsAgreed: true,
        // 응답하지 않는 요청. 요청하는 동안 버튼이 막힌 모습을 보인다.
        onSubmit: () => new Promise<never>(() => {}),
      }),
  },
  {
    id: 'biz-final-before-agree',
    screenId: 'SCR-020',
    title: '최종 미리보기·기업 확인 · 확인 동의 전',
    figmaNodes: ['51:1169'],
    render: () => bizCreateImageScreen({ image: DEV_UPLOADED_IMAGE, initialStep: 'final' }),
  },
  {
    id: 'biz-final-check-pending',
    screenId: 'SCR-020',
    title: '최종 미리보기·기업 확인 · 금지어 검사 결과 없음(Figma에 없음)',
    figmaNodes: [],
    render: () =>
      bizCreateImageScreen({ image: DEV_UPLOADED_IMAGE, initialStep: 'final', productCheck: null }),
  },
  {
    id: 'biz-complete',
    screenId: 'SCR-021',
    title: '진열 요청 완료 · 기본(모바일은 171:3525, 단계 3 완료가 현재)',
    figmaNodes: ['171:3376', '171:3525'],
    render: () => bizCreateImageScreen({ image: DEV_UPLOADED_IMAGE, initialStep: 'complete' }),
  },
  {
    id: 'biz-complete-long-name',
    screenId: 'SCR-021',
    title: '진열 요청 완료 · 긴 상품명(전체 이름을 볼 수 있는지 확인용, Figma에 없음)',
    figmaNodes: [],
    render: () =>
      bizCreateImageScreen({
        image: DEV_UPLOADED_IMAGE,
        initialStep: 'complete',
        initialValues: {
          ...BIZ_CREATE_FILLED,
          name: '버터풍미 오징어채 대용량 가족 나눔 세트 (오징어 90% 부드러운 식감 간편 간식 200g 5봉)',
        },
      }),
  },
  {
    id: 'biz-products',
    screenId: 'SCR-016',
    title:
      '기업 상품·진열 요청 · 기본(진열 중 수정 요청·수정 검수 중은 BR-018로 제외, 요청 내용 보기·내린 상품 줄 추가)',
    figmaNodes: ['49:919', '53:1157'],
    render: () => bizProductsScreen(),
  },
  {
    id: 'biz-products-empty',
    screenId: 'SCR-016',
    title: '기업 상품·진열 요청 · 빈 상태(등록한 상품 없음)',
    figmaNodes: ['49:1100'],
    render: () => bizProductsScreen({ rows: [], counts: countCompanyProducts([]) }),
  },
  {
    id: 'biz-products-loading',
    screenId: 'SCR-016',
    title: '기업 상품·진열 요청 · 불러오는 중(제목·탭은 그대로 두고 건수·목록만 자리표시)',
    figmaNodes: ['200:3865'],
    render: () => bizProductsScreen({ rows: undefined, counts: undefined, isLoading: true }),
  },
  {
    id: 'biz-products-error',
    screenId: 'SCR-016',
    title: '기업 상품·진열 요청 · 조회 오류(Figma에 없음)',
    figmaNodes: [],
    render: () =>
      bizProductsScreen({
        rows: undefined,
        counts: undefined,
        error: DEV_LOAD_ERROR,
        onRetry: noop,
      }),
  },
  {
    id: 'biz-products-hide-confirm',
    screenId: 'SCR-016',
    title: '기업 상품·진열 요청 · 진열 중단 확인(모달)',
    figmaNodes: ['49:1268'],
    render: () => bizProductsScreen({ initialHideDraftId: DEV_LISTED_ROW.draftId }),
  },
  {
    id: 'biz-products-hide-failed',
    screenId: 'SCR-016',
    title: '기업 상품·진열 요청 · 진열 중단 실패(모달 안 서버 안내, Figma에 없음)',
    figmaNodes: [],
    render: () =>
      bizProductsScreen({
        initialHideDraftId: DEV_LISTED_ROW.draftId,
        initialHideError: {
          message: '다른 기업의 상품은 내릴 수 없습니다.',
          requestId: 'req_7f3c21',
        },
      }),
  },
  {
    id: 'biz-resubmit',
    screenId: 'SCR-022',
    title: '반려 상품 재요청 · 기본(반려 사유 + 이전 입력 채움, 전체 중량은 Figma 이후 추가)',
    figmaNodes: ['50:935', '195:3732'],
    render: () => bizResubmitScreen(),
  },
  {
    id: 'biz-resubmit-description-too-long',
    screenId: 'SCR-022',
    title: '반려 상품 재요청 · 상세 설명 500자 초과("수정하고 재요청" 막힘, ROC-292. Figma에 없음)',
    figmaNodes: [],
    render: () =>
      bizResubmitScreen({
        initialValues: {
          ...toResubmitValues(MOCK_REJECTED_DRAFT_REVISION, MOCK_CATEGORIES.items),
          description: DEV_LONG_DESCRIPTION,
        },
      }),
  },
  {
    id: 'biz-resubmit-error',
    screenId: 'SCR-022',
    title: '반려 상품 재요청 · 입력 오류(상품명을 지우고 재요청, Figma에 없음)',
    figmaNodes: [],
    render: () =>
      bizResubmitScreen({
        initialValues: {
          ...toResubmitValues(MOCK_REJECTED_DRAFT_REVISION, MOCK_CATEGORIES.items),
          name: '',
        },
        initialHasSubmitAttempt: true,
      }),
  },
  {
    id: 'biz-dashboard',
    screenId: 'SCR-023',
    title:
      '수요 검증 대시보드 · 주별(추이·핵심 퍼널·상품 간 비교·고객군·테스트 가격 위치 포함, 모바일은 123:2363. 모바일 가격 위치 패널은 Figma에 없음)',
    figmaNodes: [
      '116:1935',
      '116:2061',
      '117:2024',
      '117:2049',
      '117:2075',
      '117:2123',
      '117:2189',
      '123:2472',
      '123:2363',
      '123:2494',
      '125:2478',
      '125:2532',
    ],
    render: () => bizDashboardScreen(),
  },
  {
    id: 'biz-dashboard-daily',
    screenId: 'SCR-023',
    title: '수요 검증 대시보드 · 일별(조회자 30명 미만 칸은 빈 원, 95% 구간은 띠)',
    figmaNodes: ['124:2441', '124:2473'],
    render: () => bizDashboardScreen({ unit: 'day' }),
  },
  {
    id: 'biz-dashboard-loading',
    screenId: 'SCR-023',
    title: '수요 검증 대시보드 · 처음 불러오는 중(제목·탭은 실제 글자)',
    figmaNodes: ['200:4267'],
    render: () => bizDashboardScreen({ metrics: undefined, isLoading: true }),
  },
  {
    id: 'biz-dashboard-metrics-loading',
    screenId: 'SCR-023',
    title: '수요 검증 대시보드 · 조건 변경 후 지표만 불러오는 중(조건 선택 유지, Figma에 없음)',
    figmaNodes: [],
    render: () => bizDashboardScreen({ unit: 'day', metrics: undefined, isMetricsLoading: true }),
  },
  {
    id: 'biz-dashboard-error',
    screenId: 'SCR-023',
    title: '수요 검증 대시보드 · 조회 오류(Figma에 없음)',
    figmaNodes: [],
    render: () => bizDashboardScreen({ metrics: undefined, error: DEV_LOAD_ERROR, onRetry: noop }),
  },
  {
    id: 'biz-dashboard-empty',
    screenId: 'SCR-023',
    title: '수요 검증 대시보드 · 진열한 상품 없음(Figma에 없음)',
    figmaNodes: [],
    render: () =>
      bizDashboardScreen({ products: [], selectedProductId: undefined, metrics: undefined }),
  },
  {
    id: 'biz-dashboard-partial',
    screenId: 'SCR-023',
    title: '수요 검증 대시보드 · 응답에 없는 지표 카드 빠짐(가격 위치 없음, Figma에 없음)',
    figmaNodes: [],
    render: () => bizDashboardScreen({ selectedProductId: DEV_DASHBOARD_PARTIAL_PRODUCT.id }),
  },
  {
    id: 'biz-dashboard-comparison-no-test-products',
    screenId: 'SCR-023',
    title:
      '수요 검증 대시보드 · 상품 간 비교: 다른 기업이 적어 다른 테스트 상품 평균이 없음(testProducts null, Figma에 없음)',
    figmaNodes: ['117:2049', '123:2494'],
    render: () => bizDashboardScreen({ metrics: devComparisonMetrics({ testProducts: null }) }),
  },
  {
    id: 'biz-dashboard-comparison-no-interval',
    screenId: 'SCR-023',
    title:
      '수요 검증 대시보드 · 상품 간 비교: 두 평균의 95% 구간이 없음(conversionInterval null, 구간만 빠지고 줄은 그대로, Figma에 없음)',
    figmaNodes: ['117:2049', '123:2494'],
    render: () =>
      bizDashboardScreen({
        metrics: devComparisonMetrics({
          conversionInterval: undefined,
          testProducts: {
            conversionRate: 0.239,
            uniqueViewers: 402,
            smallSample: false,
          },
        }),
      }),
  },
  {
    id: 'biz-dashboard-comparison-no-baseline',
    screenId: 'SCR-023',
    title:
      '수요 검증 대시보드 · 상품 간 비교: 비교할 기존 상품이 없음(평균·ratio null, 조회자 0, 판정 보류, Figma에 없음)',
    figmaNodes: ['117:2049', '123:2494'],
    render: () =>
      bizDashboardScreen({
        metrics: devComparisonMetrics({
          conversionRate: null,
          uniqueViewers: 0,
          smallSample: true,
          conversionInterval: undefined,
          ratio: null,
          judgement: { code: 'insufficient', tone: 'neutral', label: '판정 보류' },
          testProducts: null,
        }),
      }),
  },
  {
    id: 'biz-dashboard-comparison-small-baseline',
    screenId: 'SCR-023',
    title:
      '수요 검증 대시보드 · 상품 간 비교: 기존 상품·다른 테스트 상품 평균이 소표본(조회자 30명 미만, 값은 보이고 표본 적음, Figma에 없음)',
    figmaNodes: ['117:2049', '123:2494'],
    render: () =>
      bizDashboardScreen({
        metrics: devComparisonMetrics({
          conversionRate: 0.5,
          conversionInterval: { lower: 0.254, upper: 0.746 },
          uniqueViewers: 12,
          smallSample: true,
          judgement: { code: 'insufficient', tone: 'neutral', label: '판정 보류' },
          testProducts: {
            conversionRate: 0.3,
            conversionInterval: { lower: 0.071, upper: 0.591 },
            uniqueViewers: 8,
            smallSample: true,
          },
        }),
      }),
  },
  {
    id: 'biz-dashboard-comparison-over-100',
    screenId: 'SCR-023',
    title:
      '수요 검증 대시보드 · 상품 간 비교: 평균 전환율이 100%를 넘음(구매자가 조회자보다 많은 경우, 축을 0~1로 고정하지 않음, Figma에 없음)',
    figmaNodes: ['117:2049', '123:2494'],
    render: () =>
      bizDashboardScreen({
        metrics: devComparisonMetrics({
          conversionRate: 1.5,
          // 서버는 구매자가 조회자보다 많으면 조회자 수로 잘라 구간을 낸다(backend ADR 2026-11-05-category-baseline-interval).
          conversionInterval: { lower: 0.994, upper: 1 },
          ratio: 0.22,
          judgement: { code: 'lower', tone: 'caution', label: '낮음' },
          testProducts: {
            conversionRate: 2,
            conversionInterval: { lower: 0.912, upper: 1 },
            uniqueViewers: 40,
            smallSample: false,
          },
        }),
      }),
  },
  {
    id: 'biz-dashboard-comparison-none',
    screenId: 'SCR-023',
    title:
      '수요 검증 대시보드 · 상품 간 비교: categoryBaseline 없음(카테고리 없음·세부 카테고리 아님, 비교 패널·기존 평균 대비 카드 빠짐, Figma에 없음)',
    figmaNodes: [],
    render: () => bizDashboardScreen({ metrics: devComparisonMetrics(null) }),
  },
  {
    id: 'biz-dashboard-funnel-no-impression',
    screenId: 'SCR-023',
    title:
      '수요 검증 대시보드 · 핵심 퍼널: 고유 노출자 0명이라 impression 없음(노출 값 "-"·안내, 노출 대비 조회율 카드 빠짐, Figma에 없음)',
    figmaNodes: [],
    render: () =>
      bizDashboardScreen({
        metrics: devFunnelMetrics({
          proposed: (proposed) => {
            delete proposed.impression;
            return proposed;
          },
        }),
      }),
  },
  {
    id: 'biz-dashboard-funnel-buyers-over-viewers',
    screenId: 'SCR-023',
    title:
      '수요 검증 대시보드 · 핵심 퍼널: 조회 없이 구매해 구매자가 조회자보다 많음(이탈 0명, 막대는 가장 큰 단계 기준, Figma에 없음)',
    figmaNodes: [],
    render: () =>
      bizDashboardScreen({
        metrics: devFunnelMetrics({
          core: { uniqueViewers: 60, uniqueBuyers: 71 },
          conversionRate: 1.183,
          proposed: (proposed) => ({
            ...proposed,
            impression: { uniqueImpressed: 780, viewRate: 0.077 },
          }),
        }),
      }),
  },
  {
    id: 'biz-dashboard-price-position-none',
    screenId: 'SCR-023',
    title:
      '수요 검증 대시보드 · 테스트 가격 위치: pricePosition 없음(중량 정보 없음·표본 부족 등, 이유 안내·가격 위치 카드 빠짐, Figma에 없음)',
    figmaNodes: [],
    render: () =>
      bizDashboardScreen({
        metrics: devFunnelMetrics({
          proposed: (proposed) => {
            delete proposed.pricePosition;
            return proposed;
          },
        }),
      }),
  },
  {
    id: 'biz-dashboard-price-position-out-of-range',
    screenId: 'SCR-023',
    title:
      '수요 검증 대시보드 · 테스트 가격 위치: 테스트 가격이 75% 값을 넘음(점은 그림 안에, 글에 "75% 값 초과", Figma에 없음)',
    figmaNodes: [],
    render: () =>
      bizDashboardScreen({
        metrics: devFunnelMetrics({
          proposed: (proposed) => ({
            ...proposed,
            pricePosition: {
              diffRate: 0.9,
              medianPrice: 870,
              p25Price: 760,
              p75Price: 1010,
              unitPrice: 1653,
              amountUnit: 'g',
            },
          }),
        }),
      }),
  },
  {
    id: 'biz-dashboard-price-survey-small',
    screenId: 'SCR-023',
    title:
      '수요 검증 대시보드 · 가격 평가 분포: 응답 12건(30건 미만, 비율과 함께 "표본 적음", 고유 조회자는 충분함, Figma에 없음)',
    figmaNodes: [],
    render: () =>
      bizDashboardScreen({
        metrics: devFunnelMetrics({
          proposed: (proposed) => ({
            ...proposed,
            priceSurvey: {
              responses: 12,
              expensiveCount: 6,
              fairCount: 4,
              cheapCount: 2,
              expensiveRate: 0.5,
              fairRate: 0.333,
              cheapRate: 0.167,
              smallSample: true,
            },
          }),
        }),
      }),
  },
  {
    id: 'biz-dashboard-price-survey-none',
    screenId: 'SCR-023',
    title:
      '수요 검증 대시보드 · 가격 평가 분포: 응답 0건("아직 가격 평가 응답이 없습니다.", 수 0·비율 null, Figma에 없음)',
    figmaNodes: [],
    render: () =>
      bizDashboardScreen({
        metrics: devFunnelMetrics({
          proposed: (proposed) => ({
            ...proposed,
            priceSurvey: {
              responses: 0,
              expensiveCount: 0,
              fairCount: 0,
              cheapCount: 0,
              expensiveRate: null,
              fairRate: null,
              cheapRate: null,
              smallSample: true,
            },
          }),
        }),
      }),
  },
  {
    id: 'biz-dashboard-small-sample',
    screenId: 'SCR-023',
    title:
      '수요 검증 대시보드 · 표본이 적은 상품·최근 1주(고객군·추이 칸 대부분 표본 적음, Figma에 없음)',
    figmaNodes: [],
    render: () => {
      const lastWeek = MOCK_DASHBOARD_PERIODS[MOCK_DASHBOARD_PERIODS.length - 1];
      return bizDashboardScreen({
        selectedProductId: DEV_DASHBOARD_SMALL_PRODUCT.id,
        selectedPeriodId: lastWeek.id,
        unit: 'day',
        metrics: mockProductMetrics(DEV_DASHBOARD_SMALL_PRODUCT.id, lastWeek, 'day'),
      });
    },
  },
  {
    id: 'biz-dashboard-no-data',
    screenId: 'SCR-023',
    title: '수요 검증 대시보드 · 수집 데이터 없음(core 모두 0, 진열 상태·수집 시작일)',
    figmaNodes: ['122:2114'],
    render: () => bizDashboardProductScreen(MOCK_NO_DATA_PRODUCT),
  },
  {
    id: 'biz-dashboard-no-data-in-period',
    screenId: 'SCR-023',
    title:
      '수요 검증 대시보드 · 고른 기간 반응 없음(진열일 이후 최근 1주만 골랐고 그 기간 core 모두 0, 전체 기간 보기)',
    figmaNodes: ['399:4055'],
    render: () =>
      bizDashboardScreen({
        selectedPeriodId: DEV_PARTIAL_EMPTY_PERIOD.id,
        metrics: DEV_PARTIAL_EMPTY_METRICS,
      }),
  },
  {
    id: 'biz-dashboard-held',
    screenId: 'SCR-023',
    title: '수요 검증 대시보드 · 표본 부족(판정 보류, 고유 조회자 23명·수집 6일째)',
    figmaNodes: ['122:2433'],
    render: () => bizDashboardProductScreen(MOCK_HELD_PRODUCT),
  },
  {
    id: 'biz-insights-idle',
    screenId: 'SCR-023',
    title: 'AI 인사이트 · 요청 전(리포트 만들기, Figma에 없음)',
    figmaNodes: [],
    render: () => bizInsightsScreen(),
  },
  {
    id: 'biz-insights-running',
    screenId: 'SCR-023',
    title: 'AI 인사이트 · 리포트 생성 중(RUNNING)',
    figmaNodes: ['511:4702'],
    render: () =>
      bizInsightsScreen({
        insight: insightJob({ status: 'RUNNING' }),
      }),
  },
  {
    id: 'biz-insights-created',
    screenId: 'SCR-023',
    title: 'AI 인사이트 · 접수 직후(CREATED)',
    figmaNodes: ['511:4702'],
    render: () => bizInsightsScreen({ insight: insightJob({ status: 'CREATED' }) }),
  },
  {
    id: 'biz-insights-completed',
    screenId: 'SCR-023',
    title:
      'AI 인사이트 · 리포트 생성 완료(생성 기록 3건 중 최신, 오늘 만든 기록이 있어 새로 만들기 막힘)',
    figmaNodes: ['507:4691', '512:4787'],
    render: () => bizInsightsHistoryScreen(MOCK_INSIGHT_HISTORY),
  },
  {
    id: 'biz-insights-history-past',
    screenId: 'SCR-023',
    title: 'AI 인사이트 · 지난 기록만 있음(새로 만들기 가능, 하루 한 번 안내)',
    figmaNodes: ['517:5036'],
    render: () => bizInsightsHistoryScreen(MOCK_INSIGHT_PAST_HISTORY),
  },
  {
    id: 'biz-insights-history-empty',
    screenId: 'SCR-023',
    title: 'AI 인사이트 · 생성 기록 없음(요청 전, 리포트 만들기)',
    figmaNodes: [],
    render: () => bizInsightsHistoryScreen([]),
  },
  {
    id: 'biz-insights-history-empty-locked',
    screenId: 'SCR-023',
    title:
      'AI 인사이트 · 기록 없음인데 서버가 오늘은 더 만들 수 없다고 함(요청 전, 리포트 만들기 막힘, Figma에 없음)',
    figmaNodes: [],
    render: () => (
      <InsightsHistoryPreview
        items={[]}
        canCreateToday={false}
        render={(history) => bizInsightsScreen({ history })}
      />
    ),
  },
  {
    id: 'biz-insights-failed-locked',
    screenId: 'SCR-023',
    title:
      'AI 인사이트 · 기록 없음 실패 화면인데 서버가 오늘은 더 만들 수 없다고 함(다시 시도 막힘, 이유 안내, Figma에 없음)',
    figmaNodes: [],
    render: () => (
      <InsightsHistoryPreview
        items={[]}
        canCreateToday={false}
        render={(history) =>
          bizInsightsScreen({
            history,
            insight: insightJob({
              status: 'FAILED',
              error: MOCK_VALIDATION_FAILED,
            }),
          })
        }
      />
    ),
  },
  {
    id: 'biz-insights-failed-retry-wait',
    screenId: 'SCR-023',
    title:
      'AI 인사이트 · 실패 직후 30초 동안 다시 시도 막힘(ROC-64, 하루 한 번 제한으로 막힐 때와 같은 비활성 모양, Figma에 없음)',
    figmaNodes: [],
    render: () =>
      bizInsightsScreen({
        isRetryWaiting: true,
        insight: insightJob({
          status: 'FAILED',
          error: MOCK_VALIDATION_FAILED,
        }),
      }),
  },
  {
    id: 'biz-insights-history-loading',
    screenId: 'SCR-023',
    title: 'AI 인사이트 · 생성 기록 불러오는 중(Figma에 없음)',
    figmaNodes: [],
    render: () =>
      bizInsightsScreen({
        history: {
          status: 'loading',
          items: [],
          canCreateToday: true,
          select: noop,
          reload: noop,
          retrySelected: noop,
        },
      }),
  },
  {
    id: 'biz-insights-completed-job',
    screenId: 'SCR-023',
    title: 'AI 인사이트 · 방금 만든 리포트(생성 기록 연결 전 작업 결과 그대로)',
    figmaNodes: ['507:4691'],
    render: () =>
      bizInsightsScreen({
        insight: insightJob({
          status: 'COMPLETED',
          result: MOCK_INSIGHT_RESULT,
        }),
      }),
  },
  {
    id: 'biz-insights-failed',
    screenId: 'SCR-023',
    title: 'AI 인사이트 · 리포트 생성 실패(INSIGHT_VALIDATION_FAILED, 다시 시도)',
    figmaNodes: ['122:2965'],
    render: () =>
      bizInsightsScreen({
        insight: insightJob({
          status: 'FAILED',
          error: MOCK_VALIDATION_FAILED,
        }),
      }),
  },
  {
    id: 'biz-insights-generation-failed',
    screenId: 'SCR-023',
    title:
      'AI 인사이트 · 그 외 실패(INSIGHT_FAILED, 생성 중 오류 일반 안내, Figma에 두 갈래 프레임 없음 — 122:2965 구성)',
    figmaNodes: ['122:2965'],
    render: () =>
      bizInsightsScreen({
        insight: insightJob({
          status: 'FAILED',
          error: MOCK_INSIGHT_FAILED,
        }),
      }),
  },
  {
    id: 'biz-insights-unavailable',
    screenId: 'SCR-023',
    title: 'AI 인사이트 · 리포트 생성 실패(AI_UNAVAILABLE)',
    figmaNodes: ['122:2965'],
    render: () =>
      bizInsightsScreen({
        insight: insightJob({
          status: 'FAILED',
          error: MOCK_AI_UNAVAILABLE,
        }),
      }),
  },
  {
    id: 'biz-insights-paused',
    screenId: 'SCR-023',
    title: 'AI 인사이트 · 월 예산 상한(AI_BUDGET_EXCEEDED, 생성 일시 중단, Figma에 없음)',
    figmaNodes: [],
    render: () => bizInsightsScreen({ insight: { kind: 'rejected', error: MOCK_BUDGET_EXCEEDED } }),
  },
  {
    id: 'biz-insights-history-failed',
    screenId: 'SCR-023',
    title:
      'AI 인사이트 · 지난 기록이 있는데 새로 만들기 실패(지난 리포트·기록 고르기 그대로, 머리 아래에 실패 안내, Figma에 없음 — 122:2965 요소 조합)',
    figmaNodes: ['122:2965', '517:5036'],
    render: () =>
      bizInsightsHistoryScreen(MOCK_INSIGHT_PAST_HISTORY, {
        insight: insightJob({
          status: 'FAILED',
          error: MOCK_VALIDATION_FAILED,
        }),
      }),
  },
  {
    id: 'biz-insights-history-paused',
    screenId: 'SCR-023',
    title:
      'AI 인사이트 · 지난 기록이 있는데 월 예산 상한(지난 리포트 그대로, 머리 아래에 일시 중단 안내, 다시 시도 없음, Figma에 없음)',
    figmaNodes: ['517:5036'],
    render: () =>
      bizInsightsHistoryScreen(MOCK_INSIGHT_PAST_HISTORY, {
        insight: { kind: 'rejected', error: MOCK_BUDGET_EXCEEDED },
      }),
  },
  {
    id: 'biz-insights-no-data-job-failed',
    screenId: 'SCR-023',
    title:
      'AI 인사이트 · 표본 부족(작업 조회의 NO_DATA 실패, 데이터 없음 안내 + 강조하지 않는 다시 만들기, Figma에 프레임 없음 — 511:4970 구성)',
    figmaNodes: ['511:4970'],
    render: () =>
      bizInsightsScreen({
        insight: insightJob({ status: 'FAILED', error: MOCK_NO_DATA }),
      }),
  },
  {
    id: 'biz-insights-no-data',
    screenId: 'SCR-023',
    title: 'AI 인사이트 · 표본 부족(접수 거절 422 NO_DATA, 데이터 없음 안내 + 다시 만들기)',
    figmaNodes: ['511:4970'],
    render: () => bizInsightsScreen({ insight: { kind: 'rejected', error: MOCK_NO_DATA } }),
  },
  {
    id: 'biz-insights-no-data-in-period',
    screenId: 'SCR-023',
    title: 'AI 인사이트 · 고른 기간 반응 없음(진열일 이후 최근 1주, 데이터 없음과 같은 안내)',
    figmaNodes: ['511:4970'],
    render: () =>
      bizInsightsScreen({
        selectedPeriodId: DEV_PARTIAL_EMPTY_PERIOD.id,
        metrics: DEV_PARTIAL_EMPTY_METRICS,
      }),
  },
  {
    id: 'biz-insights-small-sample-idle',
    screenId: 'SCR-023',
    title: 'AI 인사이트 · 표본 부족 요청 전(고유 조회자 23명 경고, 만들기 가능)',
    figmaNodes: ['382:3892'],
    render: () => bizInsightsSmallSampleScreen({ kind: 'idle' }),
  },
  {
    id: 'biz-insights-small-sample-running',
    screenId: 'SCR-023',
    title: 'AI 인사이트 · 표본 부족 생성 중(경고 유지)',
    figmaNodes: ['382:4010'],
    render: () => bizInsightsSmallSampleScreen(insightJob({ status: 'RUNNING' })),
  },
  {
    id: 'biz-insights-small-sample-completed',
    screenId: 'SCR-023',
    title: 'AI 인사이트 · 표본 부족 리포트 완료(경고 유지)',
    figmaNodes: ['382:4127'],
    render: () => {
      return bizInsightsSmallSampleScreen(
        insightJob({
          status: 'COMPLETED',
          result: mockSmallSampleInsightResult(DEV_SMALL_SAMPLE_METRICS!),
        }),
      );
    },
  },
  {
    id: 'biz-insights-completed-adr061',
    screenId: 'SCR-023',
    title:
      'AI 인사이트 · 공통 ADR-061 예시 응답(정상): 강조 굵게·근거 지표 단위·차트 5개(ROC-219, 문장 숫자는 목 지표와 다름)',
    figmaNodes: ['507:4691'],
    render: () =>
      bizInsightsScreen({
        insight: insightJob({
          status: 'COMPLETED',
          generatedAt: '2026-11-10T00:12:00Z',
          result: ADR_061_NORMAL_RESULT,
        }),
      }),
  },
  {
    id: 'biz-insights-small-sample-completed-adr061',
    screenId: 'SCR-023',
    title:
      'AI 인사이트 · 공통 ADR-061 예시 응답(소표본 24명): 핵심 타깃·가격·위험 요인은 차트 없이 문장만(ROC-219, Figma에 없음)',
    figmaNodes: [],
    render: () =>
      bizInsightsSmallSampleScreen(
        insightJob({
          status: 'COMPLETED',
          generatedAt: '2026-11-10T00:12:00Z',
          result: ADR_061_SMALL_SAMPLE_RESULT,
        }),
      ),
  },
  {
    id: 'biz-insights-completed-item-fallback',
    screenId: 'SCR-023',
    title:
      'AI 인사이트 · 결과 항목 일부가 빠짐(결론·핵심 타깃·추가 검증·근거 지표 대체 문구, ROC-219, Figma에 없음)',
    figmaNodes: [],
    render: () =>
      bizInsightsScreen({
        insight: insightJob({
          status: 'COMPLETED',
          generatedAt: '2026-11-10T00:12:00Z',
          // 서버 응답은 항목이 빠지거나 타입이 다를 수 있어 일부러 어긋난 값을 넣는다.
          result: {
            ...ADR_061_NORMAL_RESULT,
            insight: {
              ...ADR_061_NORMAL_RESULT.insight,
              conclusion: undefined,
              target: 42,
              next: [null],
              evidence: 'x',
            },
          } as unknown as InsightResult,
        }),
      }),
  },
  {
    id: 'biz-insights-loading',
    screenId: 'SCR-023',
    title: 'AI 인사이트 · 처음 불러오는 중(Figma에 없음)',
    figmaNodes: [],
    render: () => bizInsightsScreen({ metrics: undefined, isLoading: true }),
  },
  {
    id: 'admin-login',
    screenId: 'SCR-024',
    title: '운영자 로그인 · 기본',
    figmaNodes: ['201:534'],
    render: () => <AdminLoginPage />,
  },
  {
    id: 'admin-login-failed',
    screenId: 'SCR-024',
    title: '운영자 로그인 · 로그인 실패',
    figmaNodes: ['201:592'],
    render: () => <AdminLoginPage errorMessage={FIGMA_ADMIN_LOGIN_FAILED} />,
  },
  {
    id: 'admin-login-logged-out',
    screenId: 'SCR-024',
    title: '운영자 로그인 · 로그아웃 후',
    figmaNodes: ['201:661'],
    render: () => <AdminLoginPage showLoggedOutToast />,
  },
  {
    id: 'admin-review-list',
    screenId: 'SCR-025',
    title: '진열 요청 목록 · 기본(기업·요청 구분 필터, 분류·요청 구분 열, 탭 제외)',
    figmaNodes: ['142:65'],
    render: () => adminListScreen(),
  },
  {
    id: 'admin-review-list-empty',
    screenId: 'SCR-025',
    title: '진열 요청 목록 · 검토할 요청 없음',
    figmaNodes: ['142:232'],
    render: () => adminListScreen({ counts: { pending: 0, approved: 0, rejected: 0 }, items: [] }),
  },
  {
    id: 'admin-review-list-filter-empty',
    screenId: 'SCR-025',
    title: '진열 요청 목록 · 필터 결과 없음(반려)',
    figmaNodes: ['201:722'],
    render: () => adminListScreen({ statusFilter: 'rejected', items: [] }),
  },
  {
    id: 'admin-review-list-approved',
    screenId: 'SCR-025',
    title: '진열 요청 목록 · 승인 처리 후 복귀(알림)',
    figmaNodes: ['201:807'],
    render: () =>
      adminListScreen({
        toastMessage: '‘매콤 닭가슴살 컵밥’ 진열을 승인했어요 · 장보기에 바로 보여요',
      }),
  },
  {
    id: 'admin-review-list-loading',
    screenId: 'SCR-025',
    title: '진열 요청 목록 · 불러오는 중(제목은 그대로, 건수 카드 없이 표 자리표시)',
    figmaNodes: ['201:973'],
    render: () => adminListScreen({ counts: undefined, items: undefined, isLoading: true }),
  },
  {
    id: 'admin-review-list-error',
    screenId: 'SCR-025',
    title: '진열 요청 목록 · 조회 오류(Figma에 없음)',
    figmaNodes: [],
    render: () => adminListScreen({ items: undefined, error: DEV_LOAD_ERROR, onRetry: noop }),
  },
  {
    id: 'admin-review-list-has-more',
    screenId: 'SCR-025',
    title: '진열 요청 목록 · 다음 페이지 있음(Figma에 없음)',
    figmaNodes: [],
    render: () => adminListScreen({ hasMore: true, onLoadMore: noop }),
  },
  {
    id: 'admin-review-detail',
    screenId: 'SCR-026',
    title: '진열 요청 상세 · 신규 요청(테스트 가격은 판매 가격만, 143:221)',
    figmaNodes: ['143:166'],
    render: () => adminDetailScreen(),
  },
  {
    id: 'admin-review-detail-reason-missing',
    screenId: 'SCR-026',
    title: '진열 요청 상세 · 반려 사유 미입력',
    figmaNodes: ['143:273'],
    render: () => adminDetailScreen({ initialShowRequiredError: true }),
  },
  {
    id: 'admin-review-detail-approve-confirm',
    screenId: 'SCR-026',
    title: '진열 요청 상세 · 진열 승인 확인(모달)',
    figmaNodes: ['143:380'],
    render: () => adminDetailScreen({ initialIsConfirmOpen: true }),
  },
  {
    id: 'admin-review-detail-banned-word',
    screenId: 'SCR-026',
    title: '진열 요청 상세 · 금지어 검사 확인 필요(Figma에 없음, Check Item Fail 모양)',
    figmaNodes: [],
    render: () => adminDetailScreen({ detail: DEV_REVIEW_BANNED_WORD }),
  },
  {
    id: 'admin-review-detail-no-check',
    screenId: 'SCR-026',
    title: '진열 요청 상세 · 검사 기록 없음(Figma에 없음, Check Item Pending 모양)',
    figmaNodes: [],
    render: () =>
      adminDetailScreen({ detail: { ...DEV_REVIEW_PENDING, latestProductCheck: null } }),
  },
  {
    id: 'admin-review-detail-rejected',
    screenId: 'SCR-026',
    title: '진열 요청 상세 · 반려된 재요청 보기(Figma에 없음)',
    figmaNodes: [],
    render: () => adminDetailScreen({ detail: DEV_REVIEW_REJECTED }),
  },
  {
    id: 'admin-review-detail-decision-error',
    screenId: 'SCR-026',
    title: '진열 요청 상세 · 처리 실패(이미 심사 끝남, Figma에 없음)',
    figmaNodes: [],
    render: () =>
      adminDetailScreen({
        decisionError: { message: '이미 심사가 끝난 진열 요청입니다.', requestId: 'req_7f3c21' },
      }),
  },
  {
    id: 'admin-review-detail-loading',
    screenId: 'SCR-026',
    title: '진열 요청 상세 · 불러오는 중(Figma에 없음)',
    figmaNodes: [],
    render: () => adminDetailScreen({ isLoading: true }),
  },
  {
    id: 'admin-review-detail-not-found',
    screenId: 'SCR-026',
    title: '진열 요청 상세 · 없는 요청(Figma에 없음)',
    figmaNodes: [],
    render: () => adminDetailScreen({ isNotFound: true }),
  },
  {
    id: 'admin-review-detail-error',
    screenId: 'SCR-026',
    title: '진열 요청 상세 · 조회 오류(Figma에 없음)',
    figmaNodes: [],
    render: () => adminDetailScreen({ isLoading: false, error: DEV_LOAD_ERROR, onRetry: noop }),
  },
];
