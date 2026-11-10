import { Link } from 'react-router';
import type { WorldCupCandidate, WorldCupOrganizer } from '../../api/worldCups';
import { formatPrice } from '../../components/shop/formatPrice';
import { ProductImage } from '../../components/shop/ProductImage';
import { Button } from '../../components/ui';
import { cx, FOCUS_RING } from '../../components/ui/classNames';
import { ROUTES } from '../../routes/paths';
import { ORGANIZER_LABEL, WORLD_CUP_MAIN_CLASS, WORLD_CUP_SCREEN_ID } from './worldCupLayout';
import { roundLabel, type WorldCupMatch } from './worldCupGame';

export interface WorldCupMatchPageProps {
  worldCupTitle: string;
  organizer: WorldCupOrganizer;
  /** 지금 라운드의 후보 수(8강이면 8). */
  roundSize: number;
  /** 지금 경기 번호(1부터)와 라운드의 경기 수. */
  matchNumber: number;
  matchCount: number;
  match: WorldCupMatch;
  onPick: (candidate: WorldCupCandidate) => void;
}

interface PickCardProps {
  candidate: WorldCupCandidate;
  onPick: (candidate: WorldCupCandidate) => void;
}

/**
 * 후보 카드(Figma pick 173:1606 데스크톱·173:1748 모바일). 선택 버튼이 카드 전체를 덮어 카드를 눌러도 고른다(모바일 안내 문구).
 * 상품 유형(테스트·기존)과 브랜드는 보이지 않는다.
 */
function PickCard({ candidate, onPick }: PickCardProps) {
  return (
    <div className="relative flex min-w-0 flex-1 flex-col gap-1.5 rounded-md border border-line bg-surface px-2.5 pt-2.5 pb-3 xl:w-110 xl:flex-none xl:gap-2.5 xl:p-4">
      <ProductImage imageUrl={candidate.imageUrl} alt="" className="w-full" />
      <h2 className="text-body-sm-strong text-fg xl:text-h3">{candidate.name}</h2>
      <p className="text-caption text-sub xl:text-body-sm">
        {candidate.unitLabel} · {formatPrice(candidate.price)}
      </p>
      <Button
        size="sm"
        aria-label={`${candidate.name} 이 상품 선택`}
        className="w-full after:absolute after:inset-0 after:rounded-md xl:h-12 xl:px-5 xl:text-body-lg"
        onClick={() => onPick(candidate)}
      >
        <span className="max-xl:hidden">이 상품 선택</span>
        <span className="xl:hidden">선택</span>
      </Button>
    </div>
  );
}

/**
 * 신상 월드컵 대결(Figma 173:1561 데스크톱·173:1727 모바일). 둘 중 하나를 고르면 다음 경기로 넘어간다.
 * 월드컵 이름과 진행 막대는 데스크톱에만 있다(모바일 프레임은 라운드 글자만). 모바일은 카드를 2열로 놓고 VS·나가기가 없다.
 * Figma의 "고른 결과는 이름 없이 집계돼요"는 선택을 어디에도 보내지 않는 동안(ADR 2026-11-10-worldcup-mock-first) 사실이 아니라 두지 않았다.
 */
export function WorldCupMatchPage({
  worldCupTitle,
  organizer,
  roundSize,
  matchNumber,
  matchCount,
  match,
  onPick,
}: WorldCupMatchPageProps) {
  const [first, second] = match;
  return (
    <main data-screen-id={WORLD_CUP_SCREEN_ID} className={WORLD_CUP_MAIN_CLASS}>
      <header className="flex flex-col items-center gap-3.5 text-center xl:gap-1.5">
        <p className="text-body-sm text-sub max-xl:hidden">
          {worldCupTitle} · {ORGANIZER_LABEL[organizer]}
        </p>
        <div className="flex items-center gap-2">
          <p aria-live="polite" className="text-body-sm-strong text-fg2">
            {roundLabel(roundSize)} · {matchNumber} / {matchCount}
          </p>
          <div
            role="progressbar"
            aria-label="라운드 진행"
            aria-valuemin={0}
            aria-valuemax={matchCount}
            aria-valuenow={matchNumber}
            className="h-1.5 w-60 overflow-hidden rounded-xs bg-sunk2 max-xl:hidden"
          >
            <div
              className="h-full rounded-xs bg-primary"
              style={{ width: `${(matchNumber / matchCount) * 100}%` }}
            />
          </div>
        </div>
        <h1 className="text-h2 text-fg xl:text-h1">둘 중 더 나왔으면 하는 상품은?</h1>
      </header>

      <section
        aria-label="후보 상품"
        className="flex items-start gap-2.5 xl:items-center xl:justify-center xl:gap-8"
      >
        <PickCard key={first.id} candidate={first} onPick={onPick} />
        <p aria-hidden="true" className="text-kpi text-point-ink max-xl:hidden">
          VS
        </p>
        <PickCard key={second.id} candidate={second} onPick={onPick} />
      </section>

      <footer className="flex flex-col items-center gap-1">
        <p className="text-caption text-cap xl:hidden">카드를 눌러 골라도 돼요</p>
        <Link
          to={ROUTES.worldCup.path}
          className={cx(
            'rounded-xs text-body-sm-strong text-fg2 hover:text-fg max-xl:hidden',
            FOCUS_RING,
          )}
        >
          나가기
        </Link>
      </footer>
    </main>
  );
}
