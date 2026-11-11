import { useState } from 'react';
import { Link } from 'react-router';
import type { WorldCupOrganizer, WorldCupSummary } from '../../api/worldCups';
import { EmptyState } from '../../components/shop/EmptyState';
import { type LoadError, LoadErrorNotice } from '../../components/shop/LoadErrorNotice';
import { buttonClassName, SkeletonGroup, Skeleton, TabChip } from '../../components/ui';
import { ROUTES } from '../../routes/paths';
import {
  ORGANIZER_LABEL,
  WORLD_CUP_MAIN_CLASS,
  WORLD_CUP_SCREEN_ID,
  WORLD_CUP_TITLE,
} from './worldCupLayout';
import { worldCupPlayPath } from './worldCupPaths';

/** 목록 탭. 앞에서부터 보이는 순서이고, 월드컵이 없는 탭도 숨기지 않는다(Figma 173:1538은 두 탭). */
const TABS: ReadonlyArray<{ organizer: WorldCupOrganizer; label: string }> = [
  { organizer: 'operator', label: '운영진 제작' },
  { organizer: 'company', label: '기업 등록' },
];

/*
 * Figma에는 있지만 구현하지 않은 문구(ADR 2026-11-10-worldcup-mock-first, 선택 이벤트·집계 계약 없음):
 * 부제·하단 안내의 "고르는 순간이 선호 데이터가 돼요", "고른 결과는 이름 없이 집계돼요"는 지금 선택을 어디에도 보내지 않아 사실이 아니다.
 * 카드의 "참여 N회"는 집계 API가 없어 보이지 않는다.
 */
const INTRO_MESSAGE = '둘 중 더 나왔으면 하는 상품을 골라 주세요.';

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
      <h2 className="text-h3 text-fg">{worldCup.title}</h2>
      <p className="text-body-sm text-sub">{worldCup.description}</p>
      <p className="text-caption text-cap">{ORGANIZER_LABEL[worldCup.organizer]}</p>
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
 * 상품 월드컵 목록(Figma 173:1498 데스크톱·199:2600 모바일). 운영진 제작·기업 등록 탭으로 거르고 월드컵마다 참여하기로 대결을 시작한다.
 * 불러오는 중·조회 오류·참여할 월드컵 없음(173:1683)을 모두 그린다. 오류·불러오는 중은 Figma에 없어 기존 공통 컴포넌트로 만들었다.
 */
export function WorldCupListPage({
  worldCups = [],
  isLoading = false,
  error,
  onRetry,
}: WorldCupListPageProps) {
  const [selectedOrganizer, setSelectedOrganizer] = useState<WorldCupOrganizer>('operator');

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
    const shownWorldCups = worldCups.filter(({ organizer }) => organizer === selectedOrganizer);
    return (
      <>
        <div className="flex gap-2 max-xl:justify-center">
          {TABS.map(({ organizer, label }) => (
            <TabChip
              key={organizer}
              selected={organizer === selectedOrganizer}
              onClick={() => setSelectedOrganizer(organizer)}
            >
              {label} {worldCups.filter((worldCup) => worldCup.organizer === organizer).length}
            </TabChip>
          ))}
        </div>
        {shownWorldCups.length === 0 ? (
          // Figma에 없는 상태. 탭에 월드컵이 없으면 안내만 보인다.
          <p className="text-body text-sub max-xl:text-center">
            이 탭에는 참여할 월드컵이 아직 없어요.
          </p>
        ) : (
          <ul className="grid gap-3.5 xl:grid-cols-3 xl:gap-4">
            {shownWorldCups.map((worldCup) => (
              <WorldCupCard key={worldCup.id} worldCup={worldCup} />
            ))}
          </ul>
        )}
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
