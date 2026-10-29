import type { ReactNode } from 'react';
import { Link, Route, Routes } from 'react-router';
import type { Role } from './auth/types';
import { NotFoundPage } from './pages/NotFoundPage';
import { PlaceholderPage } from './pages/PlaceholderPage';
import { GuestOnlyGuard } from './routes/GuestOnlyGuard';
import { JoinGuard } from './routes/JoinGuard';
import { ROUTES } from './routes/paths';
import { RoleGuard } from './routes/RoleGuard';

const CONSUMER_ONLY: readonly Role[] = ['consumer'];
// 운영자는 장보기 상품을 조회할 수 있다(백엔드 API 명세 초안). 가상 주문·이벤트는 해당 화면에서 막는다.
const SHOP_VIEWERS: readonly Role[] = ['consumer', 'operator'];
const COMPANY_ONLY: readonly Role[] = ['company'];
const OPERATOR_ONLY: readonly Role[] = ['operator'];

interface AppProps {
  /** 개발 서버에서만 넘기는 추가 라우트(컴포넌트 미리보기). 운영 빌드와 테스트에서는 없다. */
  devRoutes?: ReactNode;
}

export default function App({ devRoutes }: AppProps) {
  return (
    <Routes>
      <Route element={<GuestOnlyGuard />}>
        <Route path={ROUTES.landing.path} element={<PlaceholderPage screen={ROUTES.landing} />} />
        <Route
          path={ROUTES.consumerLogin.path}
          element={<PlaceholderPage screen={ROUTES.consumerLogin} />}
        />
        <Route path={ROUTES.bizLogin.path} element={<PlaceholderPage screen={ROUTES.bizLogin} />} />
        <Route
          path={ROUTES.bizSignup.path}
          element={<PlaceholderPage screen={ROUTES.bizSignup} />}
        />
        <Route
          path={ROUTES.adminLogin.path}
          element={<PlaceholderPage screen={ROUTES.adminLogin} />}
        />
      </Route>

      <Route element={<JoinGuard />}>
        <Route path={ROUTES.join.path} element={<PlaceholderPage screen={ROUTES.join} />} />
      </Route>

      <Route element={<RoleGuard group="consumerHome" allowedRoles={CONSUMER_ONLY} />}>
        <Route
          path={ROUTES.consumerHome.path}
          element={<PlaceholderPage screen={ROUTES.consumerHome} />}
        />
      </Route>

      <Route element={<RoleGuard group="consumerMyPage" allowedRoles={CONSUMER_ONLY} />}>
        <Route path={ROUTES.myPage.path} element={<PlaceholderPage screen={ROUTES.myPage} />} />
        <Route
          path={ROUTES.myProfile.path}
          element={<PlaceholderPage screen={ROUTES.myProfile} />}
        />
      </Route>

      <Route element={<RoleGuard group="consumerShop" allowedRoles={SHOP_VIEWERS} />}>
        <Route path={ROUTES.shop.path} element={<PlaceholderPage screen={ROUTES.shop} />} />
        <Route
          path={ROUTES.shopProduct.path}
          element={<PlaceholderPage screen={ROUTES.shopProduct} />}
        />
      </Route>

      <Route element={<RoleGuard group="business" allowedRoles={COMPANY_ONLY} />}>
        <Route
          path={ROUTES.bizAdmin.path}
          element={
            <PlaceholderPage screen={ROUTES.bizAdmin}>
              <Link to={ROUTES.bizCreate.path} className="text-fg2 underline hover:text-fg">
                상품 생성 도우미
              </Link>
            </PlaceholderPage>
          }
        />
        <Route
          path={ROUTES.bizCreate.path}
          element={<PlaceholderPage screen={ROUTES.bizCreate} />}
        />
        <Route
          path={ROUTES.bizProductEdit.path}
          element={<PlaceholderPage screen={ROUTES.bizProductEdit} />}
        />
      </Route>

      <Route element={<RoleGuard group="operator" allowedRoles={OPERATOR_ONLY} />}>
        <Route
          path={ROUTES.adminHome.path}
          element={<PlaceholderPage screen={ROUTES.adminHome} />}
        />
        <Route
          path={ROUTES.adminRequest.path}
          element={<PlaceholderPage screen={ROUTES.adminRequest} />}
        />
      </Route>

      {devRoutes}

      <Route path="*" element={<NotFoundPage />} />
    </Routes>
  );
}
