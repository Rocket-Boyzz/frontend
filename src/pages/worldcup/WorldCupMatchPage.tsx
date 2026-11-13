import { useEffect, useId, useRef } from 'react';
import { Link } from 'react-router';
import type { WorldCupCandidate } from '../../api/worldCups';
import { formatPrice } from '../../components/shop/formatPrice';
import { ProductImage } from '../../components/shop/ProductImage';
import { cx, FOCUS_RING } from '../../components/ui/classNames';
import { ROUTES } from '../../routes/paths';
import { WORLD_CUP_MAIN_CLASS, WORLD_CUP_SCREEN_ID } from './worldCupLayout';
import { roundLabel, type WorldCupMatch } from './worldCupGame';

export interface WorldCupMatchPageProps {
  worldCupTitle: string;
  /** 지금 라운드의 후보 수(8강이면 8). */
  roundSize: number;
  /** 지금 경기 번호(1부터)와 라운드의 경기 수. */
  matchNumber: number;
  matchCount: number;
  match: WorldCupMatch;
  /**
   * 방금 고른 후보의 id. 값이 있으면 선택 애니메이션 중이다(고른 카드는 강조, 다른 카드는 흐림, 추가 선택은 막힘).
   * 애니메이션이 끝나면 부모가 경기를 넘기면서 null로 돌린다.
   */
  pickedId?: string | null;
  onPick: (candidate: WorldCupCandidate) => void;
}

/** 카드의 선택 표시 상태. idle은 아직 고르기 전, picked는 고른 카드, dimmed는 고르지 않은 카드다. */
type PickState = 'idle' | 'picked' | 'dimmed';

interface PickCardProps {
  candidate: WorldCupCandidate;
  state: PickState;
  onPick: (candidate: WorldCupCandidate) => void;
}

/**
 * 후보 카드 전체가 하나의 버튼이다(ROC-321). 눌러서 고르고 Tab·Enter·Space도 된다.
 * Figma pick 173:1606 데스크톱·173:1748 모바일에서 선택하기 버튼을 뺐다. 상품 유형(테스트·기존)과 브랜드는 보이지 않는다.
 * 접근 가능한 이름은 "상품명 선택"이고 규격·가격은 설명(aria-describedby)으로 읽힌다. 버튼 안에는 phrasing content만 넣는다(span).
 * 선택 애니메이션 중에는 aria-disabled로 포커스를 남긴 채 누를 수 없게 한다. 전환 길이(duration-300)는 컨테이너의
 * 대기 시간(PICK_ANIMATION_MS)보다 짧아야 한다. 동작 줄이기 설정이면 컨테이너가 애니메이션 없이 바로 넘긴다.
 */
function PickCard({ candidate, state, onPick }: PickCardProps) {
  const detailId = useId();
  const isLocked = state !== 'idle';
  return (
    <button
      type="button"
      aria-label={`${candidate.name} 선택`}
      aria-describedby={detailId}
      aria-disabled={isLocked || undefined}
      onClick={() => {
        if (!isLocked) onPick(candidate);
      }}
      className={cx(
        'flex min-w-0 flex-1 cursor-pointer flex-col gap-1.5 rounded-md border border-line bg-surface px-2.5 pt-2.5 pb-3 text-left aria-disabled:cursor-default xl:w-110 xl:flex-none xl:gap-2.5 xl:p-4',
        'transition-[scale,opacity,border-color,box-shadow] duration-300 ease-out',
        FOCUS_RING,
        state === 'idle' && 'hover:border-primary',
        state === 'picked' && 'border-primary ring-1 ring-primary motion-safe:scale-[1.03]',
        state === 'dimmed' && 'opacity-40',
      )}
    >
      <ProductImage as="span" imageUrl={candidate.imageUrl} alt="" className="w-full" />
      <span className="block text-body-sm-strong text-fg xl:text-h3">{candidate.name}</span>
      <span id={detailId} className="block text-caption text-sub xl:text-body-sm">
        {candidate.unitLabel} · {formatPrice(candidate.price)}
      </span>
    </button>
  );
}

function pickStateOf(candidate: WorldCupCandidate, pickedId: string | null): PickState {
  if (pickedId === null) return 'idle';
  return candidate.id === pickedId ? 'picked' : 'dimmed';
}

/**
 * 상품 월드컵 대결(Figma 173:1561 데스크톱·173:1727 모바일). 카드 전체를 눌러 둘 중 하나를 고르면 다음 경기로 넘어간다.
 * 제목 자리(h1)에는 월드컵 제목을 둔다(ROC-321, 사용자 결정 2026-11-13로 고정 질문 문구를 뺐다). 진행 막대는 데스크톱에만 있다(모바일 프레임은 라운드 글자만).
 * 모바일은 카드를 2열로 놓고 VS·나가기가 없다. 고른 직후 선택 애니메이션 상태(pickedId)는 부모가 들고 있다.
 * Figma의 "고른 결과는 이름 없이 집계돼요"는 대결마다 고른 결과를 보내지 않고(판이 끝날 때 우승 1건만 보낸다, ADR-070) 사실이 아니라 두지 않았다.
 * 월드컵을 만든 쪽(운영진·기업)은 대결에도 표시하지 않는다.
 */
export function WorldCupMatchPage({
  worldCupTitle,
  roundSize,
  matchNumber,
  matchCount,
  match,
  pickedId = null,
  onPick,
}: WorldCupMatchPageProps) {
  const [first, second] = match;
  const sectionRef = useRef<HTMLElement>(null);
  const shouldRestoreFocusRef = useRef(false);

  // 카드는 경기마다 새로 그려져 키보드로 고른 카드의 포커스가 사라진다. 고를 때 카드에 포커스가 있었다면 다음 경기의 첫 카드로 옮겨 Tab 없이 이어서 고를 수 있게 한다.
  // 다만 애니메이션 중에 사용자가 포커스를 다른 요소(나가기 등)로 옮겼다면 빼앗지 않는다. 지금 포커스가 사라졌거나(body) 아직 이 영역 안일 때만 옮긴다.
  useEffect(() => {
    if (!shouldRestoreFocusRef.current) return;
    shouldRestoreFocusRef.current = false;
    const section = sectionRef.current;
    const active = document.activeElement;
    if (active && active !== document.body && !section?.contains(active)) return;
    section?.querySelector('button')?.focus();
  }, [first.id]);

  function handlePick(candidate: WorldCupCandidate) {
    shouldRestoreFocusRef.current = sectionRef.current?.contains(document.activeElement) ?? false;
    onPick(candidate);
  }

  return (
    <main data-screen-id={WORLD_CUP_SCREEN_ID} className={WORLD_CUP_MAIN_CLASS}>
      <header className="flex flex-col items-center gap-3.5 text-center xl:gap-1.5">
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
        {/* 제목 길이는 서버 값이라 공백 없는 긴 글자도 줄바꿈해 가로로 넘치지 않게 한다. */}
        <h1 className="w-full text-h2 break-words text-fg xl:text-h1">{worldCupTitle}</h1>
      </header>

      <section
        ref={sectionRef}
        aria-label="후보 상품"
        className="flex items-start gap-2.5 xl:items-center xl:justify-center xl:gap-8"
      >
        <PickCard
          key={first.id}
          candidate={first}
          state={pickStateOf(first, pickedId)}
          onPick={handlePick}
        />
        <p aria-hidden="true" className="text-kpi text-point-ink max-xl:hidden">
          VS
        </p>
        <PickCard
          key={second.id}
          candidate={second}
          state={pickStateOf(second, pickedId)}
          onPick={handlePick}
        />
      </section>

      <footer className="flex flex-col items-center gap-1">
        <p className="text-caption text-cap xl:hidden">카드를 눌러 골라 주세요</p>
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
