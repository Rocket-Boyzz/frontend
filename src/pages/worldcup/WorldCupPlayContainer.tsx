import { type ReactNode, useRef, useState } from 'react';
import { Link, useParams } from 'react-router';
import type { WorldCupDetail, WorldCupPick } from '../../api/worldCups';
import { EmptyState } from '../../components/shop/EmptyState';
import { LoadErrorNotice } from '../../components/shop/LoadErrorNotice';
import { buttonClassName, Skeleton, SkeletonGroup } from '../../components/ui';
import { ROUTES } from '../../routes/paths';
import {
  currentMatch,
  isPlayableBracketSize,
  matchCount,
  pickWinner,
  startGame,
} from './worldCupGame';
import { WORLD_CUP_MAIN_CLASS, WORLD_CUP_SCREEN_ID } from './worldCupLayout';
import { WorldCupMatchPage } from './WorldCupMatchPage';
import { WorldCupResultPage } from './WorldCupResultPage';
import { useWorldCupPlay } from './useWorldCupPlay';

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
  onPick: (pick: WorldCupPick) => void;
}

/** 진행 상태를 들고 대결과 결과를 번갈아 그린다. 다시 하기로 새 대진을 받으면 key가 바뀌어 처음부터 다시 시작한다. */
function WorldCupPlay({ worldCup, onRestart, onPick }: WorldCupPlayProps) {
  const [game, setGame] = useState(() => startGame(worldCup.candidates));
  // 같은 경기에서 카드를 빠르게 두 번 눌러도 선택은 한 번만 제출한다(다시 그리기 전에는 game이 그대로라 막아야 한다).
  const submittedMatchRef = useRef<string | null>(null);

  if (game.champion) {
    return (
      <WorldCupResultPage
        worldCupTitle={worldCup.title}
        champion={game.champion}
        onRestart={onRestart}
      />
    );
  }

  const match = currentMatch(game);
  if (!match) return null;

  return (
    <WorldCupMatchPage
      worldCupTitle={worldCup.title}
      organizer={worldCup.organizer}
      roundSize={game.round.length}
      matchNumber={game.matchIndex + 1}
      matchCount={matchCount(game)}
      match={match}
      onPick={(winner) => {
        const matchKey = `${game.round.length}:${game.matchIndex}`;
        if (submittedMatchRef.current === matchKey) return;
        submittedMatchRef.current = matchKey;
        const loser = match.find((candidate) => candidate.id !== winner.id);
        if (loser) {
          onPick({
            worldCupId: worldCup.id,
            roundSize: game.round.length,
            matchNumber: game.matchIndex + 1,
            winnerProductId: winner.id,
            loserProductId: loser.id,
          });
        }
        setGame(pickWinner(game, winner.id));
      }}
    />
  );
}

/**
 * 상품 월드컵 진행(ROC-271): 대진 조회 → 대결 → 라운드 진행 → 우승 결과. 데이터는 worldCupApi(지금은 목업)에서 받는다.
 * 없는 월드컵·후보 수가 맞지 않는 월드컵은 목록으로 돌아가는 안내를, 조회 실패는 다시 시도를 보여 준다.
 * 월드컵 화면에서는 impression을 보내지 않고, 선택은 submitPick으로만 넘긴다(이벤트는 계약이 정해질 때까지 보내지 않는다).
 */
export function WorldCupPlayContainer() {
  const { worldCupId = '' } = useParams();
  const { worldCup, isLoading, error, isNotFound, playId, retry, restart, submitPick } =
    useWorldCupPlay(worldCupId);

  if (isLoading) return <MatchSkeleton />;

  if (isNotFound || (worldCup && !isPlayableBracketSize(worldCup.candidates.length))) {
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

  return <WorldCupPlay key={playId} worldCup={worldCup} onRestart={restart} onPick={submitPick} />;
}
