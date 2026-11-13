import { Link } from 'react-router';
import { buttonClassName } from '../../components/ui';
import { BIZ_ENTRY_PATH } from './onboardingContent';

/**
 * 가입 안내 띠(Figma final-cta 906:16495, 모바일 final-cta). 데스크톱은 [로그인]·[테스트 상품 등록하기] 두 버튼,
 * 모바일은 [테스트 상품 등록하기] 하나다. 두 버튼 모두 기업 로그인(/biz/login)으로 간다. 가입은 로그인 화면의 링크로 이어진다.
 */
export function SignupBand() {
  return (
    <section
      aria-labelledby="biz-signup-title"
      className="mx-auto box-content max-w-288 px-4 pt-12 pb-8 xl:py-24"
    >
      <div className="flex flex-col gap-2.5 rounded-3xl bg-tint px-5 py-7 xl:flex-row xl:items-center xl:justify-between xl:gap-0 xl:px-10 xl:py-9">
        <div className="flex flex-col gap-2.5">
          <h2 id="biz-signup-title" className="text-h2 text-fg xl:whitespace-nowrap">
            첫 테스트 상품을 올려 보세요
          </h2>
          <p className="text-body-sm text-sub xl:text-body-lg xl:whitespace-nowrap">
            사업자등록번호만 있으면 2단계로 가입해요.
          </p>
        </div>
        <div className="flex items-center gap-3">
          {/* 링크에 hidden을 직접 걸면 버튼 모양의 inline-flex와 겹쳐 숨겨지지 않아 감싼다. */}
          <span className="hidden xl:contents">
            <Link to={BIZ_ENTRY_PATH} className={buttonClassName()}>
              로그인
            </Link>
          </span>
          <Link
            to={BIZ_ENTRY_PATH}
            className={buttonClassName({ variant: 'primary', className: 'w-full xl:w-auto' })}
          >
            테스트 상품 등록하기
          </Link>
        </div>
      </div>
    </section>
  );
}
