import { useEffect, useId, useRef, useState } from 'react';
import type { PriceRating, VirtualOrder, VirtualOrderItem } from '../../api/virtualOrders';
import { PriceRatingCard, type PriceRatingStatus } from '../../components/checkout/PriceRatingCard';
import { cx, FOCUS_RING } from '../../components/ui/classNames';

/** 가격 평가 한 번의 제출 요청. */
export interface PriceRatingSubmission {
  orderId: string;
  productId: string;
  rating: PriceRating;
}

/**
 * 가격 평가를 저장하는 일. 저장됐으면(이미 저장돼 있어 409로 돌아온 경우도 포함) 이행하고, 저장하지 못했으면 거절한다.
 * 저장 요청과 주문 목록 갱신은 부르는 쪽(MyPageContainer)이 한다.
 */
export type SubmitPriceRating = (submission: PriceRatingSubmission) => Promise<void>;

/** 확인("응답했어요")을 보이는 시간(ms). 이 뒤에 그 묶음이 사라진다. 바뀔 수 있으니 이 상수 한 곳에서만 고친다. */
export const PRICE_RATING_CONFIRM_HOLD_MS = 1500;

/** 저장하지 못했을 때의 안내. Figma에 없는 상태라 정했다(묶음을 그대로 두고 다시 고를 수 있다). */
export const PRICE_RATING_SAVE_ERROR_MESSAGE = '저장하지 못했어요. 잠시 후 다시 골라 주세요.';

const SECTION_TITLE = '이 가격, 어떠세요? (선택)';

interface RowEntry {
  status: Exclude<PriceRatingStatus, 'idle'>;
  /** 고른 답. 저장하지 못했으면 null(다시 고르게 한다). */
  rating: PriceRating | null;
}

interface OrderPriceRatingsProps {
  order: VirtualOrder;
  onSubmit: SubmitPriceRating;
}

/** 물을 품목: 테스트(출시 예정) 상품이고 아직 가격 평가하지 않은 것. 진열에서 내려간 상품도 주문 품목이면 묻는다. */
function isUnanswered(item: VirtualOrderItem): boolean {
  return item.productType === 'upcoming' && item.priceRating === null;
}

/**
 * 배송 완료 주문 카드 맨 아래의 가격 평가(ROC-315, 공통 ADR-071 결정 10, Figma SCR-012 "카드 하단").
 * 구분선 아래 제목과, 상품마다 묶음 하나(PriceRatingCard: 상품 이름 + 답 3개)를 가로로 나열한 스크롤 영역을 둔다. 제출한 묶음이 사라지면 남은 묶음이 왼쪽으로 당겨진다. 물을 품목이 없으면 아무것도 그리지 않는다.
 * 답을 고르면 바로 제출하고, 저장되면 확인을 PRICE_RATING_CONFIRM_HOLD_MS 동안 보인 뒤 그 묶음이 사라진다.
 * 다시 들어왔을 때 묻지 않는 것은 서버 주문 응답의 priceRating이 정한다(주문 목록을 갱신하면 그 품목은 물을 품목이 아니다).
 * 제출한 묶음은 목록이 먼저 갱신돼도 확인을 보이는 동안 남도록 이 컴포넌트가 상태(entries)로 붙들고, 저장한 품목(savedProductIds)은
 * 목록 갱신이 늦거나 실패해 priceRating이 아직 null이어도 다시 묻지 않는다.
 * 저장하지 못하면 묶음을 그대로 두고 안내를 보인 뒤 다시 고를 수 있다.
 * 묶음이 사라질 때 포커스가 그 안에 있었으면 남은 첫 칩으로, 남은 묶음이 없으면 주문번호 제목으로 옮긴다(WCAG 2.4.3).
 */
export function OrderPriceRatings({ order, onSubmit }: OrderPriceRatingsProps) {
  const titleId = useId();
  const sectionRef = useRef<HTMLDivElement>(null);
  const [entries, setEntries] = useState<Readonly<Record<string, RowEntry>>>({});
  // 이 화면에서 저장한 품목. 주문 목록 갱신이 늦거나 실패해 priceRating이 아직 null이어도 다시 묻지 않는다.
  const [savedProductIds, setSavedProductIds] = useState<readonly string[]>([]);
  // 확인 뒤 묶음이 사라질 때 포커스를 옮겨야 하는지, 그리고 묶음이 없어지면 옮겨 갈 제목.
  const focusRestoreRef = useRef<{ fallback: HTMLElement | null } | null>(null);
  const timersRef = useRef(new Map<string, ReturnType<typeof setTimeout>>());
  const isMountedRef = useRef(true);

  useEffect(() => {
    isMountedRef.current = true;
    const timers = timersRef.current;
    return () => {
      isMountedRef.current = false;
      timers.forEach((timerId) => clearTimeout(timerId));
      timers.clear();
    };
  }, []);

  const rows = order.items.filter(
    (item) =>
      entries[item.productId] || (isUnanswered(item) && !savedProductIds.includes(item.productId)),
  );

  useEffect(() => {
    const restore = focusRestoreRef.current;
    if (!restore) return;
    focusRestoreRef.current = null;
    const nextChip = sectionRef.current?.querySelector<HTMLElement>('button');
    (nextChip ?? restore.fallback)?.focus();
  }, [rows.length]);

  function setEntry(productId: string, entry: RowEntry | null) {
    setEntries((current) => {
      const next = { ...current };
      if (entry) next[productId] = entry;
      else delete next[productId];
      return next;
    });
  }

  function finishConfirmation(productId: string) {
    timersRef.current.delete(productId);
    if (!isMountedRef.current) return;
    const section = sectionRef.current;
    if (section?.contains(document.activeElement)) {
      focusRestoreRef.current = {
        fallback: section.closest('article')?.querySelector<HTMLElement>('h3') ?? null,
      };
    }
    setEntry(productId, null);
  }

  async function handleSelect(productId: string, rating: PriceRating) {
    setEntry(productId, { status: 'submitting', rating });
    try {
      await onSubmit({ orderId: order.id, productId, rating });
    } catch {
      // 오류 내용은 사용자에게 보이지 않고(고정 안내), 묶음을 그대로 두어 다시 고르게 한다.
      if (isMountedRef.current) setEntry(productId, { status: 'error', rating: null });
      return;
    }
    if (!isMountedRef.current) return;
    setSavedProductIds((current) => [...current, productId]);
    setEntry(productId, { status: 'confirmed', rating });
    timersRef.current.set(
      productId,
      setTimeout(() => finishConfirmation(productId), PRICE_RATING_CONFIRM_HOLD_MS),
    );
  }

  if (rows.length === 0) return null;

  return (
    <div ref={sectionRef} className="flex min-w-0 flex-col gap-3 border-t border-line3 pt-3">
      <p id={titleId} className="text-body-sm text-sub">
        {SECTION_TITLE}
      </p>
      {/* 품목마다 묶음 하나를 가로로 나열하고, 카드 폭을 넘으면 이 영역에만 가로 스크롤이 생긴다(페이지 전체에는 생기지 않는다). 스크롤 영역이라 키보드로 포커스할 수 있게 둔다(SegmentPanels와 같은 방식). */}
      <div
        tabIndex={0}
        role="group"
        aria-labelledby={titleId}
        className={cx('flex gap-3 overflow-x-auto scroll-px-3 rounded-sm', FOCUS_RING)}
      >
        {rows.map((item) => {
          const entry = entries[item.productId];
          return (
            <PriceRatingCard
              key={item.productId}
              productName={item.productName}
              value={entry?.rating ?? null}
              status={entry?.status ?? 'idle'}
              errorMessage={PRICE_RATING_SAVE_ERROR_MESSAGE}
              onSelect={(rating) => void handleSelect(item.productId, rating)}
            />
          );
        })}
      </div>
    </div>
  );
}
