import type { ReactNode } from 'react';
import { Route, Routes } from 'react-router';
import type { Role } from './auth/types';
import { AdminLoginContainer } from './pages/auth/AdminLoginContainer';
import { BizLoginContainer } from './pages/auth/BizLoginContainer';
import { BizSignupContainer } from './pages/auth/BizSignupContainer';
import { ConsumerLoginContainer } from './pages/auth/ConsumerLoginContainer';
import { JoinContainer } from './pages/auth/JoinContainer';
import { OAuthCallbackPage } from './pages/auth/OAuthCallbackPage';
import { BizOnboardingContainer } from './pages/bizOnboarding/BizOnboardingContainer';
import { LandingContainer } from './pages/landing/LandingContainer';
import { LegalPage } from './pages/legal/LegalPage';
import { PRIVACY_DOCUMENT } from './pages/legal/privacyContent';
import { TERMS_DOCUMENT } from './pages/legal/termsContent';
import { ReviewDetailContainer } from './pages/admin/ReviewDetailContainer';
import { ReviewListContainer } from './pages/admin/ReviewListContainer';
import { ProductCreateContainer } from './pages/biz/ProductCreateContainer';
import { ProductResubmitContainer } from './pages/biz/ProductResubmitContainer';
import { NotFoundPage } from './pages/NotFoundPage';
import { BizAdminContainer } from './pages/biz/BizAdminContainer';
import { CompanyWorldCupContainer } from './pages/biz/CompanyWorldCupContainer';
import { MyPageContainer } from './pages/my/MyPageContainer';
import { PlaceholderPage } from './pages/PlaceholderPage';
import { ConsumerHomeContainer } from './pages/shop/ConsumerHomeContainer';
import { ProductDetailContainer } from './pages/shop/ProductDetailContainer';
import { ShopContainer } from './pages/shop/ShopContainer';
import { WorldCupListContainer } from './pages/worldcup/WorldCupListContainer';
import { WorldCupPlayContainer } from './pages/worldcup/WorldCupPlayContainer';
import { GuestOnlyGuard } from './routes/GuestOnlyGuard';
import { JoinGuard } from './routes/JoinGuard';
import { ROUTES } from './routes/paths';
import { RoleGuard } from './routes/RoleGuard';
import { RouteDocumentTitle } from './routes/RouteDocumentTitle';

const CONSUMER_ONLY: readonly Role[] = ['consumer'];
// 운영자는 장보기 상품을 조회할 수 있다(백엔드 API 명세 초안). 가상 주문·이벤트는 해당 화면에서 막는다.
const SHOP_VIEWERS: readonly Role[] = ['consumer', 'operator'];
const COMPANY_ONLY: readonly Role[] = ['company'];
const OPERATOR_ONLY: readonly Role[] = ['operator'];

interface AppProps {
  /** 개발 서버에서만 넘기는 추가 라우트(컴포넌트 미리보기). 운영 빌드와 테스트에서는 없다. */
  devRoutes?: ReactNode;
}

export default function App(props: AppProps) {
  return (
    <>
      {/* <Routes>보다 앞에 둔다: 화면이 useDocumentTitle로 정하는 구체적인 제목이 이 기본 제목에 덮이지 않게. */}
      <RouteDocumentTitle />
      <AppRoutes {...props} />
    </>
  );
}

function AppRoutes({ devRoutes }: AppProps) {
  return (
    <Routes>
      {/*
        개인정보 처리방침·이용약관(SCR-035·036, ROC-254)은 누구나 열 수 있는 공개 화면이라 어떤 가드 안에도 두지 않는다.
        로그인한 사용자·가입 진행 중 소비자도 그대로 열린다. 소셜 로그인 제공자 검수에 이 주소를 제출한다.
      */}
      {/* key: 탭으로 문서를 바꿀 때 같은 컴포넌트가 재사용돼 스크롤·목차 현재 항목이 남지 않게 문서마다 새로 그린다. */}
      <Route
        path={ROUTES.privacy.path}
        element={<LegalPage key={PRIVACY_DOCUMENT.screenId} content={PRIVACY_DOCUMENT} />}
      />
      <Route
        path={ROUTES.terms.path}
        element={<LegalPage key={TERMS_DOCUMENT.screenId} content={TERMS_DOCUMENT} />}
      />

      {/*
        기업 온보딩(SCR-037, ROC-333)도 공개 화면이라 가드 밖에 둔다. 로그인한 기업이 와도 온보딩을 그대로 보여 주고,
        헤더만 "관리자 페이지로"로 바뀐다(BizOnboardingContainer). 소비자·운영자 로그인 상태에서도 기본 헤더로 열린다.
      */}
      <Route path={ROUTES.bizOnboarding.path} element={<BizOnboardingContainer />} />

      {/* 로그인 화면은 API에 연결했다(ROC-27). 기업·운영자는 로그인되면 GuestOnlyGuard가 from 또는 역할 홈으로 보낸다. */}
      <Route element={<GuestOnlyGuard />}>
        <Route path={ROUTES.landing.path} element={<LandingContainer />} />
        <Route path={ROUTES.consumerLogin.path} element={<ConsumerLoginContainer />} />
        <Route path={ROUTES.bizLogin.path} element={<BizLoginContainer />} />
        <Route path={ROUTES.adminLogin.path} element={<AdminLoginContainer />} />
      </Route>

      {/*
        기업 회원가입은 가입 직후 로그인 상태에서도 완료 단계를 보여 줘야 해서 GuestOnlyGuard 밖에 둔다.
        로그인한 사용자를 돌려보내는 확인은 BizSignupContainer가 한다(ROC-27).
      */}
      <Route path={ROUTES.bizSignup.path} element={<BizSignupContainer />} />

      {/* 소셜 제공자 인가 후 콜백. 결과에 따라 직접 /home·/join·/login으로 보내므로 가드를 씌우지 않는다(ROC-27). */}
      <Route path={ROUTES.consumerLoginCallback.path} element={<OAuthCallbackPage />} />

      {/* 가입 완료 연동(ROC-29). 성공 후 환영 단계를 보이는 동안에는 세션을 바꾸지 않아 JoinGuard가 /home으로 보내지 않는다. */}
      <Route element={<JoinGuard />}>
        <Route path={ROUTES.join.path} element={<JoinContainer />} />
      </Route>

      <Route element={<RoleGuard group="consumerHome" allowedRoles={CONSUMER_ONLY} />}>
        {/* 홈 섹션 상품은 GET /products로 받는다(ROC-192). */}
        <Route path={ROUTES.consumerHome.path} element={<ConsumerHomeContainer />} />
      </Route>

      <Route element={<RoleGuard group="consumerMyPage" allowedRoles={CONSUMER_ONLY} />}>
        {/* 마이페이지·주문 내역은 목 데이터로 그린다(ROC-39). 주문 조회 연동은 ROC-40. */}
        <Route path={ROUTES.myPage.path} element={<MyPageContainer />} />
        <Route
          path={ROUTES.myProfile.path}
          element={<PlaceholderPage screen={ROUTES.myProfile} />}
        />
      </Route>

      {/* 장보기 목록·상품 상세는 API에 연결했다(ROC-32). 분류·검색 UI와 조건 조회는 ROC-35(주소 쿼리), 분류 API 연동은 ROC-36(useShopCategories), 담기·구매는 ROC-38·34. */}
      <Route element={<RoleGuard group="consumerShop" allowedRoles={SHOP_VIEWERS} />}>
        <Route path={ROUTES.shop.path} element={<ShopContainer />} />
        <Route path={ROUTES.shopProduct.path} element={<ProductDetailContainer />} />
      </Route>

      {/* 상품 월드컵(FR-043, ROC-271): 소비자 전용. 데이터는 /api/v1/world-cups로 받는다(ROC-291). */}
      <Route element={<RoleGuard group="consumerWorldCup" allowedRoles={CONSUMER_ONLY} />}>
        <Route path={ROUTES.worldCup.path} element={<WorldCupListContainer />} />
        <Route path={ROUTES.worldCupPlay.path} element={<WorldCupPlayContainer />} />
      </Route>

      <Route element={<RoleGuard group="business" allowedRoles={COMPANY_ONLY} />}>
        {/* SCR-016·023 탭 화면. 수요 검증 대시보드 탭은 목데이터로 그린다(ROC-53). */}
        <Route path={ROUTES.bizAdmin.path} element={<BizAdminContainer />} />
        {/*
          상품 생성 도우미는 1차 아이디어 사전 분석(SCR-017·018, ROC-41)부터 시작하고, 시작 방식 탭으로
          바로 만들기(SCR-019, ROC-43)로 갈 수 있다. 모두 목데이터로 그린다. API 연동은 ROC-42·44.
        */}
        <Route path={ROUTES.bizCreate.path} element={<ProductCreateContainer />} />
        {/* 기업 상품 월드컵 만들기(FR-044, ROC-285). 데이터는 /api/v1/company/world-cups로 받는다(ROC-291). */}
        <Route path={ROUTES.bizWorldCup.path} element={<CompanyWorldCupContainer />} />
        {/* 반려 상품 재요청(SCR-022). 등록 건 id(productDraftId)로 연다. 목데이터로 그린다(ROC-47, 연동 ROC-48). */}
        <Route path={ROUTES.bizProductEdit.path} element={<ProductResubmitContainer />} />
      </Route>

      <Route element={<RoleGuard group="operator" allowedRoles={OPERATOR_ONLY} />}>
        {/* 진열 요청 목록·상세 검토(ROC-50). 조회·승인·반려는 운영자 진열 심사 API로 한다(ROC-51). */}
        <Route path={ROUTES.adminHome.path} element={<ReviewListContainer />} />
        <Route path={ROUTES.adminRequest.path} element={<ReviewDetailContainer />} />
      </Route>

      {devRoutes}

      <Route path="*" element={<NotFoundPage />} />
    </Routes>
  );
}
