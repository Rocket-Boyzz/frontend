import type { FocusEventHandler, KeyboardEventHandler, PointerEventHandler, Ref } from 'react';
import { TabChip, useIsExiting } from '../ui';
import { cx } from '../ui/classNames';
import type { ProductCategory } from './productTypes';

export interface SubcategoryPanelProps {
  /** 패널 칩(선택한 중분류 칩)의 aria-controls가 가리키는 id. */
  id: string;
  /** 소분류가 속한 중분류. 이름은 묶음 이름("스낵/과자 소분류")과 첫 칩 글자로 쓴다. */
  middle: ProductCategory;
  /** 보여 줄 소분류(운영 중인 것만, sortOrder 순서). 개수 제한 없이 모두 줄바꿈해 보여 준다. */
  subcategories: readonly ProductCategory[];
  /** 고른 소분류 id. 없거나 목록에 없으면(준비 중 소분류) 선택된 소분류가 없는 것이라 첫 중분류 칩이 선택 상태다. */
  selectedSubcategoryId: number | null;
  /** 첫 칩(중분류 전체)을 눌렀을 때. */
  onSelectMiddle: () => void;
  /** 소분류 칩 선택. */
  onSelectSubcategory: (subcategoryId: number) => void;
  onPointerEnter?: PointerEventHandler<HTMLDivElement>;
  onPointerLeave?: PointerEventHandler<HTMLDivElement>;
  onBlur?: FocusEventHandler<HTMLDivElement>;
  onKeyDown?: KeyboardEventHandler<HTMLDivElement>;
  ref?: Ref<HTMLDivElement>;
}

/**
 * 장보기 소분류 패널(Figma 544:3191 계열 초안 545:3364·545:3656). 선택한 중분류 칩에서만 열리고 상품 목록 위에 겹쳐 뜬다.
 * 분류 칩 줄 바로 아래 8 간격(top-full mt-2라 칩 줄 높이가 바뀌어도 유지), 폭은 콘텐츠 폭과 같고(분류 칩 줄을 감싼 relative 칸 기준),
 * bg/surface 바탕·border/subtle 테두리·radius/md·padding 16, 칩 간격·줄 간격 8, 그림자는 카테고리 메가 메뉴(185:107)와 같은 shadow-modal이다.
 * 첫 칩은 중분류 이름 칩(중분류 전체, 소분류를 고르지 않았을 때 tint 선택 상태)이고, 그 뒤에 고른 소분류(tint 선택),
 * 나머지 소분류가 원래 순서로 이어진다. 소분류는 Tab Chip 모양 그대로다(Figma 559:3644).
 * 첫 칩은 글자가 중분류 이름뿐이라 스크린리더용 이름을 "스낵/과자 전체"로 따로 준다.
 * 칩 줄과 패널 사이 8px 틈을 마우스로 지나가도 패널이 닫히지 않게 틈을 덮는 투명 영역(before)을 둔다.
 */
export function SubcategoryPanel({
  id,
  middle,
  subcategories,
  selectedSubcategoryId,
  onSelectSubcategory,
  onSelectMiddle,
  onPointerEnter,
  onPointerLeave,
  onBlur,
  onKeyDown,
  ref,
}: SubcategoryPanelProps) {
  const isExiting = useIsExiting();
  const selected = subcategories.find((subcategory) => subcategory.id === selectedSubcategoryId);
  const ordered = selected
    ? [selected, ...subcategories.filter((subcategory) => subcategory !== selected)]
    : subcategories;

  return (
    <div
      ref={ref}
      id={id}
      role="group"
      aria-label={`${middle.name} 소분류`}
      data-closing={isExiting ? '' : undefined}
      onPointerEnter={onPointerEnter}
      onPointerLeave={onPointerLeave}
      onBlur={onBlur}
      onKeyDown={onKeyDown}
      // 열 때 300ms 등장, 닫을 때 150ms 퇴장(ROC-277). 퇴장 중에는 눌리지 않는다. 동작 줄이기 설정이면 애니메이션이 없다.
      className={cx(
        "absolute inset-x-0 top-full z-20 mt-2 flex flex-wrap items-center gap-2 rounded-md border border-line3 bg-surface p-4 shadow-modal before:absolute before:inset-x-0 before:-top-2 before:h-2 before:content-['']",
        'motion-safe:animate-pop-in motion-safe:data-closing:animate-pop-out',
        isExiting && 'pointer-events-none',
      )}
    >
      <TabChip
        tone="tint"
        selected={selected === undefined}
        aria-label={`${middle.name} 전체`}
        onClick={onSelectMiddle}
      >
        {middle.name}
      </TabChip>
      {ordered.map((subcategory) => (
        <TabChip
          key={subcategory.id}
          tone="tint"
          selected={subcategory === selected}
          onClick={() => onSelectSubcategory(subcategory.id)}
        >
          {subcategory.name}
        </TabChip>
      ))}
    </div>
  );
}
