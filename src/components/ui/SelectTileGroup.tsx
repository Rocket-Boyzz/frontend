import { useId } from 'react';
import { cx } from './classNames';

export interface SelectTileOption<T extends string> {
  /** 고르면 넘길 값. */
  value: T;
  /** 타일에 보일 글자. 라디오의 접근 가능한 이름이 된다. */
  label: string;
}

export interface SelectTileGroupProps<T extends string> {
  /** 묶음 이름(Figma legend). 그룹의 접근 가능한 이름이 된다. */
  legend: string;
  /** 라디오 name. 같은 화면 안에서 묶음마다 달라야 한다. */
  name: string;
  options: readonly SelectTileOption<T>[];
  /** 고른 값. 아직 고르지 않았으면 null. */
  value: T | null;
  onChange: (value: T) => void;
  /** 한 줄에 놓을 타일 수. Figma SCR-004: 연령대 3, 성별 2. */
  columns: 2 | 3;
  /** 타일 아래 안내(Figma "연령대를 골라 주세요." 181:1922, Caption·status/err). 그룹 설명으로 연결한다. */
  hint?: string;
  /** 모든 타일을 고를 수 없게 한다(저장 요청 중 등). */
  disabled?: boolean;
  /** 바깥 여백·너비 같은 배치용 클래스. */
  className?: string;
}

const COLUMNS_CLASS: Record<SelectTileGroupProps<string>['columns'], string> = {
  2: 'grid-cols-2',
  3: 'grid-cols-3',
};

/*
 * 타일 모양(Figma Select Tile 177:127).
 * - 기본: surface 바탕, border/default 1px, 글자 text/primary / 선택: bg/tint 바탕, action/primary 2px, 글자 action/primary
 * - 모서리 12(rounded-xl), 글자 Body/Strong. 높이는 SCR-004 화면 값(모바일 52, 1024px 이상 56)을 쓴다(컴포넌트 기본 64는 쓰는 화면이 없다).
 * - hover: 흰 바탕 조작 요소라 bg/sunken(hover 규칙 2). 선택된 타일은 Figma 값 그대로 두고, 비활성에는 걸지 않는다(규칙 6).
 * - 포커스: 라디오는 화면에서 숨기고(sr-only) 키보드 포커스를 타일 외곽선으로 보인다(FOCUS_RING과 같은 값).
 */
const TILE_CLASS = cx(
  'flex h-13 w-full items-center justify-center rounded-xl border border-line bg-surface text-body-strong text-fg lg:h-14',
  'peer-checked:border-2 peer-checked:border-primary peer-checked:bg-tint peer-checked:text-primary-ink',
  'peer-[:enabled:not(:checked)]:hover:bg-sunk',
  'peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-primary',
);

/**
 * 큰 선택 타일 묶음(Figma Select Tile 177:127, 온보딩 연령대·성별). 하나만 고르는 단일 선택이다.
 * 네이티브 라디오(같은 name) + fieldset·legend라서 그룹 이름, 선택 상태, 화살표 키 이동, Tab 한 번에 묶음 진입을 브라우저가 맡는다.
 * 간격은 SCR-004 값: 묶음 이름과 타일 사이 모바일 8·1024px 이상 10, 타일 사이 모바일 가로 12·세로 10, 1024px 이상 10.
 */
export function SelectTileGroup<T extends string>({
  legend,
  name,
  options,
  value,
  onChange,
  columns,
  hint,
  disabled = false,
  className,
}: SelectTileGroupProps<T>) {
  const hintId = useId();

  return (
    <fieldset
      disabled={disabled}
      aria-describedby={hint ? hintId : undefined}
      className={cx('min-w-0', className)}
    >
      <legend className="mb-2 text-body-sm-strong text-fg2 lg:mb-2.5">{legend}</legend>
      <div className={cx('grid gap-x-3 gap-y-2.5 lg:gap-x-2.5', COLUMNS_CLASS[columns])}>
        {options.map((option) => (
          <label
            key={option.value}
            className="relative flex cursor-pointer has-disabled:cursor-not-allowed"
          >
            <input
              type="radio"
              name={name}
              value={option.value}
              checked={value === option.value}
              onChange={() => onChange(option.value)}
              className="peer sr-only"
            />
            <span className={TILE_CLASS}>{option.label}</span>
          </label>
        ))}
      </div>
      {hint && (
        <p id={hintId} className="mt-2 text-caption text-err lg:mt-2.5">
          {hint}
        </p>
      )}
    </fieldset>
  );
}
