import { type ReactNode, useRef, useState } from 'react';
import { Link, useParams } from 'react-router';
import { WORLD_CUP_CANDIDATE_COUNT } from '../../api/companyWorldCupRules';
import type { WorldCupDetail } from '../../api/worldCups';
import { EmptyState } from '../../components/shop/EmptyState';
import { LoadErrorNotice } from '../../components/shop/LoadErrorNotice';
import { buttonClassName, Skeleton, SkeletonGroup } from '../../components/ui';
import { ROUTES } from '../../routes/paths';
import { currentMatch, matchCount, pickWinner, startGame } from './worldCupGame';
import { WORLD_CUP_MAIN_CLASS, WORLD_CUP_SCREEN_ID } from './worldCupLayout';
import { WorldCupMatchPage } from './WorldCupMatchPage';
import { WorldCupResultPage } from './WorldCupResultPage';
import { useFlushWorldCupResults } from './useFlushWorldCupResults';
import { useWorldCupPlay } from './useWorldCupPlay';
import { useWorldCupResult } from './useWorldCupResult';

function PlayFrame({ children }: { children: ReactNode }) {
  return (
    <main data-screen-id={WORLD_CUP_SCREEN_ID} className={WORLD_CUP_MAIN_CLASS}>
      {children}
    </main>
  );
}

/** 대진을 받는 중. 대결 화면(Figma 173:1561)의 머리·카드 두 장 자리를 막대로 그린다. Figma에 없는 상태다. */
function MatchSkeleton() {
  return (
    <PlayFrame>
      <SkeletonGroup label="월드컵을 불러오는 중" className="flex flex-col items-center gap-6">
        <Skeleton className="h-8 w-72" />
        <div className="flex w-full items-start justify-center gap-2.5 xl:gap-8">
          <Skeleton className="aspect-3/4 w-full xl:h-141 xl:w-110" />
          <Skeleton className="aspect-3/4 w-full xl:h-141 xl:w-110" />
        </div>
      </SkeletonGroup>
    </PlayFrame>
  );
}

interface WorldCupPlayProps {
  worldCup: WorldCupDetail;
  onRestart: () => void;
}

/** 진행 상태를 들고 대결과 결과를 번갈아 그린다. 다시 하기로 새 대진을 받으면 key가 바뀌어 처음부터 다시 시작한다. */
function WorldCupPlay({ worldCup, onRestart }: WorldCupPlayProps) {
  const [game, setGame] = useState(() => startGame(worldCup.candidates));
  const { submit, ranking, isRankingLoading, rankingError, retryRanking } = useWorldCupResult(
    worldCup.id,
  );
  // 같은 경기에서 카드를 빠르게 두 번 눌러도 선택은 한 번만 처리한다(다시 그리기 전에는 game이 그대로라 막아야 한다).
  // 우승 결과를 보내는 일도 결승 경기를 한 번만 처리하므로 한 판에 한 번만 나간다.
  const pickedMatchRef = useRef<string | null>(null);

  if (game.champion) {
    return (
      <WorldCupResultPage
        worldCupTitle={worldCup.title}
        champion={game.champion}
        ranking={ranking}
        isRankingLoading={isRankingLoading}
        rankingError={rankingError}
        onRetryRanking={retryRanking}
        onRestart={onRestart}
      />
    );
  }

  const match = currentMatch(game);
  if (!match) return null;

  return (
    <WorldCupMatchPage
      worldCupTitle={worldCup.title}
      roundSize={game.round.length}
      matchNumber={game.matchIndex + 1}
      matchCount={matchCount(game)}
      match={match}
      onPick={(winner) => {
        const matchKey = `${game.round.length}:${game.matchIndex}`;
        if (pickedMatchRef.current === matchKey) return;
        pickedMatchRef.current = matchKey;
        const next = pickWinner(game, winner.id);
        // 대결마다 보내지 않고 결승까지 마친 판의 우승 상품 1건만 보낸다(공통 ADR-070).
        if (next.champion) submit(next.champion.id);
        setGame(next);
      }}
    />
  );
}

/**
 * 상품 월드컵 진행(ROC-271): 대진 조회 → 대결 → 라운드 진행 → 우승 결과. 데이터는 worldCupApi(/api/v1)에서 받는다.
 * 없는 월드컵·후보가 8개가 아닌 월드컵은 목록으로 돌아가는 안내를, 조회 실패는 다시 시도를 보여 준다.
 * 월드컵 화면에서는 impression을 보내지 않는다. 결승까지 마친 판의 우승 결과만 한 번 보내고(useWorldCupResult), 중간에 그만둔 판은 보내지 않는다.
 */
export function WorldCupPlayContainer() {
  const { worldCupId = '' } = useParams();
  const { worldCup, isLoading, error, isNotFound, playId, retry, restart } =
    useWorldCupPlay(worldCupId);
  useFlushWorldCupResults();

  if (isLoading) return <MatchSkeleton />;

  if (isNotFound || (worldCup && worldCup.candidates.length !== WORLD_CUP_CANDIDATE_COUNT)) {
    return (
      <PlayFrame>
        <EmptyState
          title="참여할 수 없는 월드컵이에요."
          description="월드컵이 닫혔거나 후보가 모자라요. 다른 월드컵을 골라 주세요."
          spacing="snug"
        >
          <Link to={ROUTES.worldCup.path} className={buttonClassName({ variant: 'primary' })}>
            월드컵 목록으로
          </Link>
        </EmptyState>
      </PlayFrame>
    );
  }

  if (error || !worldCup) {
    return (
      <PlayFrame>
        <LoadErrorNotice
          error={{ title: '월드컵을 불러오지 못했어요', ...error }}
          onRetry={retry}
        />
      </PlayFrame>
    );
  }

  return <WorldCupPlay key={playId} worldCup={worldCup} onRestart={restart} />;
}
