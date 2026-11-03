import { Link } from 'react-router';
import stepCheckIcon from '../../assets/checkout/step-check.svg';
import { TabChip } from '../../components/ui';
import { cx, FOCUS_RING } from '../../components/ui/classNames';
import { ROUTES } from '../../routes/paths';
import type { CreateRoute } from './createFlow';

/** 시작 방식 탭 글자. 모바일(171:3481)은 짧은 글자를 쓴다. */
const ROUTE_TABS: ReadonlyArray<{ route: CreateRoute; label: string; shortLabel: string }> = [
  { route: 'idea', label: '1차 · 아이디어 사전 분석', shortLabel: '아이디어 분석부터' },
  { route: 'direct', label: '2차 · 상품 페이지 바로 만들기', shortLabel: '바로 만들기' },
];

/** 모바일(xl 미만)에서 보일 요소. Figma 모바일 프레임마다 다르다. */
export interface CreateFlowHeaderMobile {
  /** "← 기업 관리자 페이지" */
  backLink?: boolean;
  /** "상품 생성 도우미" 제목. 숨겨도 화면 읽기 프로그램에는 남는다. */
  title?: boolean;
  routeTabs?: boolean;
  steps?: boolean;
}

export interface CreateFlowHeaderProps {
  route: CreateRoute;
  /** 시작 방식 탭을 누르면 알린다. 지금 방식을 다시 누르면 부르지 않는다. */
  onRouteChange?: (route: CreateRoute) => void;
  steps: readonly string[];
  /** 지금 단계. steps.length면 모두 끝난 상태(1차 경로의 진열 요청 완료 171:3386). */
  currentStepIndex: number;
  mobile?: CreateFlowHeaderMobile;
}

function RouteTabs({
  route,
  onRouteChange,
  isShort,
  className,
}: Pick<CreateFlowHeaderProps, 'route' | 'onRouteChange'> & {
  isShort: boolean;
  className: string;
}) {
  return (
    <div role="group" aria-label="시작 방식" className={cx('gap-2', className)}>
      {ROUTE_TABS.map((tab) => (
        <TabChip
          key={tab.route}
          selected={tab.route === route}
          onClick={tab.route === route ? undefined : () => onRouteChange?.(tab.route)}
        >
          {isShort ? tab.shortLabel : tab.label}
        </TabChip>
      ))}
    </div>
  );
}

/**
 * 단계 표시. 데스크톱은 세 단계를 같은 너비로, 모바일은 현재 단계만 "1/3 · " 앞말과 함께 보인다(53:1325).
 * 끝난 단계는 Figma Step Done(51:995) 모양(ok-tint 바탕에 체크, 글자 text/caption)이다.
 */
function CreateSteps({
  steps,
  currentIndex,
  className,
}: {
  steps: readonly string[];
  currentIndex: number;
  className?: string;
}) {
  return (
    <ol aria-label="진행 단계" className={cx('flex gap-2', className)}>
      {steps.map((label, index) => {
        const isCurrent = index === currentIndex;
        const isDone = index < currentIndex;
        return (
          <li
            key={label}
            aria-current={isCurrent ? 'step' : undefined}
            className={cx(
              'flex items-center gap-2 xl:min-w-0 xl:flex-1',
              !isCurrent && 'max-xl:hidden',
            )}
          >
            <span
              aria-hidden="true"
              className={cx(
                'flex size-6.5 shrink-0 items-center justify-center rounded-full text-caption',
                isCurrent
                  ? 'bg-primary text-on-primary'
                  : isDone
                    ? 'bg-ok-tint'
                    : 'bg-sunk2 text-sub',
              )}
            >
              {isDone ? <img src={stepCheckIcon} alt="" width={14} height={14} /> : index + 1}
            </span>
            <span
              className={cx(
                'whitespace-nowrap',
                isCurrent ? 'text-body-sm-strong text-fg' : 'text-body-sm text-cap',
              )}
            >
              {isCurrent && (
                <span className="xl:hidden">
                  {index + 1}/{steps.length} ·{' '}
                </span>
              )}
              {label}
            </span>
          </li>
        );
      })}
    </ol>
  );
}

/**
 * 상품 생성 도우미(SCR-017~021) 공통 머리: 기업 관리자 페이지로 가는 링크, 제목, 시작 방식 탭, 단계 표시.
 * main의 직접 자식으로 그려 화면별 main 간격(gap)을 그대로 받는다.
 */
export function CreateFlowHeader({
  route,
  onRouteChange,
  steps,
  currentStepIndex,
  mobile = {},
}: CreateFlowHeaderProps) {
  return (
    <>
      <Link
        to={ROUTES.bizAdmin.path}
        className={cx(
          'self-start rounded-xs text-caption text-sub hover:text-fg xl:text-body-sm',
          !mobile.backLink && 'max-xl:hidden',
          FOCUS_RING,
        )}
      >
        <span aria-hidden="true">← </span>기업 관리자 페이지
      </Link>
      {/* 제목을 숨길 때는 묶음을 contents로 풀어 빈 묶음이 main 간격을 차지하지 않게 한다(h1은 sr-only라 자리를 차지하지 않는다). */}
      <div className={cx('flex flex-col gap-1.5', !mobile.title && 'max-xl:contents')}>
        {/* 같은 주소 안에서 화면이 바뀌면 컨테이너가 이 제목으로 포커스를 옮긴다(ProductCreateContainer). */}
        <h1
          tabIndex={-1}
          className={cx(
            'text-h2 text-fg outline-none xl:text-h1',
            !mobile.title && 'max-xl:sr-only',
          )}
        >
          {ROUTES.bizCreate.screenName}
        </h1>
        <p className="text-body text-sub max-xl:hidden">
          한 줄 아이디어를 분석하고, 테스트할 상품 페이지까지 만들어 보세요.
        </p>
      </div>
      <RouteTabs
        route={route}
        onRouteChange={onRouteChange}
        isShort={false}
        className="hidden xl:flex"
      />
      {mobile.routeTabs && (
        <RouteTabs route={route} onRouteChange={onRouteChange} isShort className="flex xl:hidden" />
      )}
      <CreateSteps
        steps={steps}
        currentIndex={currentStepIndex}
        className={mobile.steps ? undefined : 'max-xl:hidden'}
      />
    </>
  );
}
