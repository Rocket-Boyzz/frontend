import { Link } from 'react-router';
import type { WorldCupSummary } from '../../api/worldCups';
import { EmptyState } from '../../components/shop/EmptyState';
import { type LoadError, LoadErrorNotice } from '../../components/shop/LoadErrorNotice';
import { buttonClassName, SkeletonGroup, Skeleton } from '../../components/ui';
import { ROUTES } from '../../routes/paths';
import { WORLD_CUP_MAIN_CLASS, WORLD_CUP_SCREEN_ID, WORLD_CUP_TITLE } from './worldCupLayout';
import { worldCupPlayPath } from './worldCupPaths';

/*
 * Figma에는 있지만 구현하지 않은 문구: 부제·하단 안내의 "고르는 순간이 선호 데이터가 돼요", "고른 결과는 이름 없이 집계돼요"는
 * 대결마다 고른 결과를 보내지 않는 지금(우승 결과 1건만 보낸다, 공통 ADR-070) 사실이 아니다. 카드의 "참여 N회"는 목록 응답에 없어 보이지 않는다.
 * 월드컵은 기업만 만들고 소비자 화면은 만든 쪽에 따른 구분(탭·표시)이 없다(ADR-070 후속, Figma 173:1498에서 탭 제거).
 */
const INTRO_MESSAGE = '두 상품 중 마음에 드는 쪽을 골라 우승 상품을 정해 보세요.';

export interface WorldCupListPageProps {
  worldCups?: readonly WorldCupSummary[];
  isLoading?: boolean;
  error?: LoadError;
  onRetry?: () => void;
}

function WorldCupCard({ worldCup }: { worldCup: WorldCupSummary }) {
  return (
    <li className="flex flex-col items-start gap-2 rounded-md border border-line3 bg-surface p-5">
      <span className="rounded-full bg-tint px-2 py-0.5 text-badge text-primary-ink">
        {worldCup.roundSize}강
      </span>
      {/* 제목 30자·소개 40자는 두 줄을 넘지 않는 길이지만 서버 값이 길어도 카드가 늘어나지 않게 2줄 말줄임을 건다(ADR-070 결정 11). */}
      <h2 className="line-clamp-2 text-h3 break-words text-fg">{worldCup.title}</h2>
      {worldCup.description && (
        <p className="line-clamp-2 text-body-sm break-words text-sub">{worldCup.description}</p>
      )}
      <Link
        to={worldCupPlayPath(worldCup.id)}
        aria-label={`${worldCup.title} 참여하기`}
        className={buttonClassName({ variant: 'point', className: 'w-full' })}
      >
        참여하기
      </Link>
    </li>
  );
}

function CardSkeleton() {
  return (
    <div className="flex flex-col items-start gap-2 rounded-md border border-line3 bg-surface p-5">
      <Skeleton className="h-4.5 w-8 rounded-full" />
      <Skeleton className="h-5 w-3/5" />
      <Skeleton className="h-3.5 w-4/5" />
      <Skeleton className="h-3 w-2/5" />
      <Skeleton className="h-12 w-full" />
    </div>
  );
}

function PageTitle() {
  return <h1 className="text-h2 text-fg max-xl:text-center xl:text-h1">{WORLD_CUP_TITLE}</h1>;
}

/**
 * 상품 월드컵 목록(Figma 173:1498 데스크톱·199:2600 모바일). 진행 중인 월드컵을 한 목록으로 보이고 월드컵마다 참여하기로 대결을 시작한다.
 * 불러오는 중·조회 오류·참여할 월드컵 없음(173:1683)을 모두 그린다. 오류·불러오는 중은 Figma에 없어 기존 공통 컴포넌트로 만들었다.
 */
export function WorldCupListPage({
  worldCups = [],
  isLoading = false,
  error,
  onRetry,
}: WorldCupListPageProps) {
  function renderBody() {
    if (error)
      return (
        <LoadErrorNotice
          error={{ title: '월드컵을 불러오지 못했어요', ...error }}
          onRetry={onRetry}
        />
      );
    if (isLoading) {
      return (
        <SkeletonGroup
          label="월드컵 목록을 불러오는 중"
          className="grid gap-3.5 xl:grid-cols-3 xl:gap-4"
        >
          <CardSkeleton />
          <CardSkeleton />
        </SkeletonGroup>
      );
    }
    if (worldCups.length === 0) {
      return (
        <EmptyState
          title="지금 참여할 수 있는 월드컵이 없어요."
          description="새 월드컵이 열리면 홈에서 알려 드려요. 그동안 장보기에서 상품을 둘러보세요."
          spacing="snug"
        >
          <Link to={ROUTES.shop.path} className={buttonClassName({ variant: 'primary' })}>
            장보기로 가기
          </Link>
        </EmptyState>
      );
    }
    return (
      <>
        <ul className="grid gap-3.5 xl:grid-cols-3 xl:gap-4">
          {worldCups.map((worldCup) => (
            <WorldCupCard key={worldCup.id} worldCup={worldCup} />
          ))}
        </ul>
        <p className="text-caption text-cap max-xl:text-center xl:hidden">{INTRO_MESSAGE}</p>
      </>
    );
  }

  // 참여할 월드컵이 없는 프레임(173:1683)은 제목만 있고 안내 문장이 없다.
  const hasWorldCups = !isLoading && !error && worldCups.length > 0;

  return (
    <main data-screen-id={WORLD_CUP_SCREEN_ID} className={WORLD_CUP_MAIN_CLASS}>
      <header className="flex flex-col gap-1">
        <PageTitle />
        {hasWorldCups && <p className="hidden text-body text-sub xl:block">{INTRO_MESSAGE}</p>}
      </header>
      {renderBody()}
    </main>
  );
}
