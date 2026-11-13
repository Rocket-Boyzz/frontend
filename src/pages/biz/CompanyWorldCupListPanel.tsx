import { useEffect, useId, useRef, useState } from 'react';
import type { CompanyWorldCup, CompanyWorldCupStatus } from '../../api/companyWorldCups';
import { type LoadError, LoadErrorNotice } from '../../components/shop/LoadErrorNotice';
import { Button, Modal, Notice, Skeleton, SkeletonGroup } from '../../components/ui';
import { cx } from '../../components/ui/classNames';
import { MODAL_INITIAL_FOCUS_PROPS } from '../../components/ui/modalInitialFocus';
import { CompanyWorldCupRankingBlock } from './CompanyWorldCupRankingBlock';
import { formatMonthDay, quoteTitleWithObjectParticle } from './companyWorldCupForm';
import type { CloseWorldCup } from './companyWorldCupTypes';

/** 패널 틀(Figma panel · 등록된 월드컵 174:4975): 흰 바탕, border/subtle, radius/md, 안쪽 20, 간격 12. 남는 너비를 채운다. */
const PANEL_CLASS =
  'flex min-w-0 flex-col gap-3 rounded-md border border-line bg-surface p-5 xl:flex-1';

const CLOSE_FAILED_MESSAGE = '월드컵을 내리지 못했어요. 잠시 후 다시 시도해 주세요.';

/*
 * 안내(Figma 174:5005). 모이는 것은 판마다 우승 결과 1건이라(공통 ADR-070) "선택 기록"을 "우승 결과"로, 보관한 결과가 랭킹에 계속
 * 포함된다는 말을 더했다. "월드컵 결과는 대시보드에 표시하지 않아요"는 결정 1(대시보드에 넣지 않는다)과 같다.
 */
const NOTE_MESSAGE =
  '내린 월드컵은 소비자 화면에서 바로 빠지고, 모인 우승 결과는 보관돼 랭킹에 계속 포함돼요. 월드컵 결과는 대시보드에 표시하지 않아요.';

/**
 * 상태 배지(Figma Badge 29:41). 진행 중(open)은 ok-tint·ok(174:4998)이다.
 * 내림은 Figma에 변형이 없어 상품 관리의 진열 중단 배지(ProductStatusBadge)와 같은 모양(sunk2·cap)으로 뒀다.
 */
const STATUS_BADGE: Record<CompanyWorldCupStatus, { label: string; className: string }> = {
  open: { label: '진행 중', className: 'bg-ok-tint text-ok' },
  closed: { label: '내림', className: 'bg-sunk2 text-cap' },
};

export interface CompanyWorldCupListPanelProps {
  worldCups: readonly CompanyWorldCup[];
  isLoading: boolean;
  error?: LoadError;
  onRetry?: () => void;
  onClose: CloseWorldCup;
}

function WorldCupRow({
  worldCup,
  isRankingOpen,
  onToggleRanking,
  onAskClose,
}: {
  worldCup: CompanyWorldCup;
  isRankingOpen: boolean;
  onToggleRanking: (worldCupId: string) => void;
  onAskClose: (worldCup: CompanyWorldCup) => void;
}) {
  const badge = STATUS_BADGE[worldCup.status];
  const rankingId = useId();
  const rankingAction = isRankingOpen ? '랭킹 접기' : '랭킹 보기';
  return (
    <li className="border-t border-line3">
      <div className="flex items-center gap-3 py-3">
        <div className="flex min-w-0 flex-1 flex-col gap-0.5">
          <p className="text-body-strong break-words text-fg">{worldCup.title}</p>
          <p className="text-caption text-cap">
            {formatMonthDay(worldCup.createdAt)} 등록 · {worldCup.roundSize}강 · 완료{' '}
            {worldCup.completedCount}판
          </p>
        </div>
        <span
          className={cx(
            'inline-flex shrink-0 rounded-xs px-1.5 py-0.5 text-badge whitespace-nowrap',
            badge.className,
          )}
        >
          {badge.label}
        </span>
        <Button
          size="sm"
          className="shrink-0"
          aria-label={`${worldCup.title} ${rankingAction}`}
          aria-expanded={isRankingOpen}
          aria-controls={isRankingOpen ? rankingId : undefined}
          onClick={() => onToggleRanking(worldCup.id)}
        >
          {rankingAction}
        </Button>
        {worldCup.status === 'open' && (
          <Button
            size="sm"
            className="shrink-0"
            aria-label={`${worldCup.title} 내리기`}
            onClick={() => onAskClose(worldCup)}
          >
            내리기
          </Button>
        )}
      </div>
      {isRankingOpen && <CompanyWorldCupRankingBlock worldCupId={worldCup.id} id={rankingId} />}
    </li>
  );
}

function RowsSkeleton() {
  return (
    <SkeletonGroup label="등록한 월드컵을 불러오는 중" className="flex flex-col">
      {[0, 1].map((index) => (
        <div key={index} className="flex items-center gap-3 border-t border-line3 py-3">
          <div className="flex flex-1 flex-col gap-1.5">
            <Skeleton className="h-4 w-2/5" />
            <Skeleton className="h-3 w-3/5" />
          </div>
          <Skeleton className="h-5 w-12" />
          <Skeleton className="h-9 w-16" />
        </div>
      ))}
    </SkeletonGroup>
  );
}

/** 내리기 확인(Figma Modal/Confirm 30:122 틀). 되돌릴 수 없는 동작이라 첫 포커스는 취소다. 처리하는 동안은 닫지 않는다. */
function CloseConfirmModal({
  worldCup,
  isClosing,
  error,
  onConfirm,
  onCancel,
}: {
  worldCup: CompanyWorldCup;
  isClosing: boolean;
  error?: LoadError;
  onConfirm: () => void;
  onCancel: () => void;
}) {
  return (
    <Modal
      open
      onClose={() => {
        if (!isClosing) onCancel();
      }}
      title={`${quoteTitleWithObjectParticle(worldCup.title)} 내릴까요?`}
      description="소비자 화면에서 바로 빠지고, 모인 우승 결과는 보관돼요. 내린 월드컵은 다시 올릴 수 없어요."
      actions={
        <>
          <Button onClick={onCancel} aria-disabled={isClosing} {...MODAL_INITIAL_FOCUS_PROPS}>
            취소
          </Button>
          <Button
            variant="point"
            onClick={onConfirm}
            aria-disabled={isClosing}
            aria-busy={isClosing || undefined}
          >
            {isClosing ? '내리는 중…' : '내리기'}
          </Button>
        </>
      }
    >
      {error && (
        <Notice tone="error" requestId={error.requestId}>
          {error.message || CLOSE_FAILED_MESSAGE}
        </Notice>
      )}
    </Modal>
  );
}

/**
 * 등록한 월드컵 패널(Figma 174:4975). 항목은 제목, "10.25 등록 · 8강 · 완료 96판", 상태 배지, 랭킹 보기·내리기 버튼이다.
 * "랭킹 보기"를 누르면 행 아래에 그 월드컵의 우승 랭킹이 펼쳐진다(Figma 721:5736, 공통 ADR-070). 내린 월드컵도 볼 수 있다.
 * 내린 월드컵은 "내림"으로 목록에 남고 내리기 버튼이 없다(ADR-070 결정 8).
 * 불러오는 중·오류·등록한 월드컵 없음은 Figma에 없어 공통 컴포넌트로 만들었다.
 */
export function CompanyWorldCupListPanel({
  worldCups,
  isLoading,
  error,
  onRetry,
  onClose,
}: CompanyWorldCupListPanelProps) {
  const titleId = useId();
  const [closeTargetId, setCloseTargetId] = useState<string | undefined>();
  // 랭킹을 펼친 월드컵. 여러 건을 동시에 펼칠 수 있다.
  const [openRankingIds, setOpenRankingIds] = useState<readonly string[]>([]);
  const [isClosing, setIsClosing] = useState(false);
  const [closeError, setCloseError] = useState<LoadError | undefined>();
  const closeTarget = worldCups.find(({ id }) => id === closeTargetId);
  const titleRef = useRef<HTMLHeadingElement>(null);
  // 내리기를 확정하면 열었던 "내리기" 버튼이 목록에서 사라진다(내린 월드컵에는 버튼이 없다). 그러면 창이 닫힐 때
  // 포커스를 돌려받을 곳이 없어 body로 떨어지므로(WCAG 2.4.3), 창이 닫힌 뒤 목록 패널 제목으로 옮긴다.
  // 취소·Esc로 닫을 때는 ModalFrame이 열었던 버튼으로 돌려주므로 건드리지 않는다.
  const shouldFocusTitleRef = useRef(false);

  useEffect(() => {
    // 창의 정리(포커스 복귀 시도)가 끝난 같은 커밋의 효과라, 여기서 옮겨야 복귀 시도에 덮이지 않는다.
    if (closeTargetId === undefined && shouldFocusTitleRef.current) {
      shouldFocusTitleRef.current = false;
      titleRef.current?.focus();
    }
  }, [closeTargetId]);

  function toggleRanking(worldCupId: string) {
    setOpenRankingIds((current) =>
      current.includes(worldCupId)
        ? current.filter((id) => id !== worldCupId)
        : [...current, worldCupId],
    );
  }

  function openClose(worldCup: CompanyWorldCup) {
    setCloseError(undefined);
    setCloseTargetId(worldCup.id);
  }

  function dismissClose() {
    setCloseTargetId(undefined);
    setCloseError(undefined);
  }

  async function confirmClose() {
    if (!closeTarget || isClosing) return;
    setIsClosing(true);
    setCloseError(undefined);
    try {
      const outcome = await onClose(closeTarget.id);
      if (outcome.status === 'failed') {
        setCloseError(outcome.error);
        return;
      }
      shouldFocusTitleRef.current = true;
      setCloseTargetId(undefined);
    } finally {
      setIsClosing(false);
    }
  }

  function renderBody() {
    if (error) {
      return (
        <LoadErrorNotice
          error={{ title: '등록한 월드컵을 불러오지 못했어요', ...error }}
          onRetry={onRetry}
        />
      );
    }
    if (isLoading) return <RowsSkeleton />;
    return (
      <>
        {worldCups.length === 0 ? (
          <p className="border-t border-line3 py-6 text-body-sm text-sub">
            등록한 월드컵이 없어요. 왼쪽에서 월드컵을 만들어 보세요.
          </p>
        ) : (
          <ul>
            {worldCups.map((worldCup) => (
              <WorldCupRow
                key={worldCup.id}
                worldCup={worldCup}
                isRankingOpen={openRankingIds.includes(worldCup.id)}
                onToggleRanking={toggleRanking}
                onAskClose={openClose}
              />
            ))}
          </ul>
        )}
        <p className="text-caption break-keep text-cap">{NOTE_MESSAGE}</p>
      </>
    );
  }

  return (
    <section aria-labelledby={titleId} className={PANEL_CLASS}>
      <h2 id={titleId} ref={titleRef} tabIndex={-1} className="text-panel text-fg">
        우리 회사 월드컵
      </h2>
      {renderBody()}
      {closeTarget && (
        <CloseConfirmModal
          worldCup={closeTarget}
          isClosing={isClosing}
          error={closeError}
          onConfirm={() => void confirmClose()}
          onCancel={dismissClose}
        />
      )}
    </section>
  );
}
