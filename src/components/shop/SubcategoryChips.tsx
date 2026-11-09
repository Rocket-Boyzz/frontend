import { useId, useLayoutEffect, useRef, useState } from 'react';
import { Button, TabChip } from '../ui';
import { cx } from '../ui/classNames';
import { countChipsBeforeToggle } from './chipLineFit';
import type { ProductCategory } from './productTypes';

/** 칩 사이 간격(gap-2)을 계산된 스타일에서 읽지 못할 때(jsdom 등) 쓰는 값. */
const FALLBACK_GAP_PX = 8;
const COLLAPSE_LABEL = '더보기';
const EXPAND_LABEL = '접기';

export interface SubcategoryChipsProps {
  /** 소분류가 속한 중분류 이름. 칩 줄 묶음의 이름("스낵/과자 소분류")으로 쓴다. */
  middleName: string;
  /** 보여 줄 소분류(운영 중인 것만, sortOrder 순서). '전체' 칩은 이 컴포넌트가 맨 앞에 둔다. */
  subcategories: readonly ProductCategory[];
  /** 고른 소분류 id. null이면 '전체'(중분류 전체)가 선택 상태다. */
  selectedSubcategoryId: number | null;
  /** 소분류 칩 선택. null은 '전체'(중분류 전체로 돌아가기). */
  onSelectSubcategory?: (subcategoryId: number | null) => void;
  /** 처음부터 펼쳐 그린다(펼침 상태 미리보기용). 기본은 접힘. */
  defaultExpanded?: boolean;
  /** 바깥 배치용 클래스. */
  className?: string;
}

interface ChipItem {
  /** null은 '전체'. */
  id: number | null;
  name: string;
}

/**
 * 더보기·접기 버튼 글자. Figma(544:3287)는 "더보기 ▾" 한 글자 줄이라 버튼의 칸 간격(gap-1.5) 없이 한 덩어리로 놓는다.
 * 화살표는 장식이라 스크린리더에서 빼고, 버튼 이름은 "더보기"·"접기"만 남긴다.
 */
function ToggleLabel({ isExpanded }: { isExpanded: boolean }) {
  return (
    <span>
      {isExpanded ? EXPAND_LABEL : COLLAPSE_LABEL}{' '}
      <span aria-hidden="true">{isExpanded ? '▴' : '▾'}</span>
    </span>
  );
}

/** 줄 바깥 칸에서 안쪽 여백을 뺀 칩을 놓을 수 있는 너비. 여백을 읽지 못하면(jsdom) 0으로 본다. */
function innerWidth(element: HTMLElement): number {
  const style = getComputedStyle(element);
  const padding = (parseFloat(style.paddingLeft) || 0) + (parseFloat(style.paddingRight) || 0);
  return element.clientWidth - padding;
}

/**
 * 장보기 소분류 칩 줄(Figma 544:3260, 모바일 545:3570). 중분류를 고르면 중분류 칩 줄 아래에 그 중분류의 소분류를 보여 준다.
 * bg/sunken 바탕·radius/md·안쪽 여백 12에 공통 Tab Chip(고른 칩은 tint 톤)을 간격 8로 놓는다. 맨 앞은 '전체'이고,
 * 고른 소분류는 그 다음 맨 앞으로 옮긴다(2026-11-06 결정).
 *
 * 접기: 칩이 한 줄(36)을 넘으면 1줄에 들어가는 칩과 '더보기 ▾' 버튼만 보이고, 누르면 모두 펼쳐 마지막 칩 뒤에 '접기 ▴'를 둔다.
 * 한 줄에 들어가는 칩 수는 실제로 그려진 칩·버튼 너비와 줄 너비를 재서 정한다(1440·390 모두 맞게, 창 너비·글꼴이 바뀌면 다시 잰다).
 * 가려진 칩은 줄 높이로 잘라 두고 inert로 키보드 이동·스크린리더에서도 뺀다.
 * 펼침 상태는 이 컴포넌트가 가진다. 중분류가 바뀌면 부모가 key를 바꿔 접힌 채 새로 시작한다.
 */
export function SubcategoryChips({
  middleName,
  subcategories,
  selectedSubcategoryId,
  onSelectSubcategory,
  defaultExpanded = false,
  className,
}: SubcategoryChipsProps) {
  const groupId = useId();
  const [isExpanded, setIsExpanded] = useState(defaultExpanded);
  // 한 줄에 들어가는 칩 수. null이면 모두 한 줄에 들어가거나 아직 재지 못해 접지 않는다.
  const [visibleChipCount, setVisibleChipCount] = useState<number | null>(null);
  const surfaceRef = useRef<HTMLDivElement>(null);
  const groupRef = useRef<HTMLDivElement>(null);
  const probeRef = useRef<HTMLDivElement>(null);

  const selected = subcategories.find((subcategory) => subcategory.id === selectedSubcategoryId);
  const ordered = selected
    ? [selected, ...subcategories.filter((subcategory) => subcategory !== selected)]
    : subcategories;
  const chips: ChipItem[] = [{ id: null, name: '전체' }, ...ordered];
  // 칩 구성·순서·선택이 바뀌면 다시 잰다(고른 칩은 굵은 글자라 더 넓다).
  const layoutKey = `${selectedSubcategoryId ?? ''}|${chips.map((chip) => `${chip.id}:${chip.name}`).join(',')}`;

  useLayoutEffect(() => {
    const surface = surfaceRef.current;
    const group = groupRef.current;
    const toggleProbe = probeRef.current?.firstElementChild;
    if (!surface || !group || !toggleProbe) return;

    const chipElements = Array.from(group.querySelectorAll<HTMLElement>('[data-subchip]'));

    function measure() {
      if (!surface || !group || !toggleProbe) return;
      const gap = parseFloat(getComputedStyle(group).columnGap) || FALLBACK_GAP_PX;
      setVisibleChipCount(
        countChipsBeforeToggle({
          chipWidths: chipElements.map((element) => element.getBoundingClientRect().width),
          toggleWidth: toggleProbe.getBoundingClientRect().width,
          lineWidth: innerWidth(surface),
          gap,
        }),
      );
    }

    measure();
    if (typeof ResizeObserver === 'undefined') return;
    // 줄 너비(창 크기)와 칩·버튼 너비(웹폰트 로딩 등)가 바뀔 때 다시 잰다.
    const observer = new ResizeObserver(measure);
    observer.observe(surface);
    observer.observe(toggleProbe);
    for (const element of chipElements) observer.observe(element);
    return () => observer.disconnect();
  }, [layoutKey]);

  const hasToggle = visibleChipCount !== null;
  const isCollapsed = hasToggle && !isExpanded;
  const visibleCount = isCollapsed ? visibleChipCount : chips.length;

  const nodes = chips.map((chip, index) => (
    <TabChip
      key={chip.id ?? 'all'}
      data-subchip=""
      tone="tint"
      selected={chip.id === selectedSubcategoryId}
      inert={isCollapsed && index >= visibleCount}
      onClick={() => onSelectSubcategory?.(chip.id)}
    >
      {chip.name}
    </TabChip>
  ));
  if (hasToggle) {
    // 접힘: 1줄에 들어가는 마지막 칩 뒤(= 줄 끝). 펼침: 마지막 칩 뒤. 한 배열에 두어 칩이 다시 만들어지지 않게 한다.
    nodes.splice(
      visibleCount,
      0,
      <Button
        key="toggle"
        size="sm"
        aria-expanded={isExpanded}
        aria-controls={groupId}
        onClick={() => setIsExpanded((current) => !current)}
      >
        <ToggleLabel isExpanded={isExpanded} />
      </Button>,
    );
  }

  return (
    <div ref={surfaceRef} className={cx('relative rounded-md bg-sunk p-3', className)}>
      {/*
        포커스 외곽선(2px + 간격 2px)이 줄 높이로 자르는 영역에 잘리지 않게 4px 안쪽 여백을 두고 같은 크기의 음수 여백으로 배치를 그대로 둔다.
        접힌 높이 44 = 칩 36 + 위아래 여백 8.
      */}
      <div
        ref={groupRef}
        id={groupId}
        role="group"
        aria-label={`${middleName} 소분류`}
        className={cx('-m-1 flex flex-wrap gap-2 p-1', isCollapsed && 'max-h-11 overflow-hidden')}
      >
        {nodes}
      </div>
      {/* 더보기 버튼 너비를 재는 보이지 않는 사본(접힌 줄에서 칩 수를 정하려면 버튼이 그려지기 전에 너비를 알아야 한다). */}
      <div
        ref={probeRef}
        aria-hidden="true"
        inert
        className="pointer-events-none invisible absolute top-0 left-0"
      >
        <Button size="sm" tabIndex={-1}>
          <ToggleLabel isExpanded={false} />
        </Button>
      </div>
    </div>
  );
}
