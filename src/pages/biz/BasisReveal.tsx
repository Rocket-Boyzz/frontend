import type { ReactNode } from 'react';
import { cx, FOCUS_RING } from '../../components/ui/classNames';
import { Icon } from '../../components/ui';

/*
 * SCR-018 해석 영역의 근거(칩) 펼치기(ROC-320). Figma에 없는 동작이고, 사용자가 준 예시(idea-analysis-result-example-v8)의
 * 근거 버튼과 슬라이드를 따른다. 색은 예시의 것을 가져오지 않고 저장소 토큰을 쓴다.
 * 섹션마다 버튼 하나가 그 섹션의 슬라이드(근거 칩·범례·가설 안내)를 함께 펴고 접는다. 상태는 섹션 컴포넌트가 가진다.
 */

/** 섹션 머리 오른쪽 끝의 "근거 모두 보기 / 근거 접기" 버튼. */
export function BasisToggleButton({
  isOpen,
  controls,
  onToggle,
}: {
  isOpen: boolean;
  /** 이 버튼이 펴고 접는 슬라이드들의 id(공백으로 이은 목록). */
  controls: string;
  onToggle: () => void;
}) {
  return (
    <button
      type="button"
      aria-expanded={isOpen}
      aria-controls={controls}
      onClick={onToggle}
      className={cx(
        'ml-auto inline-flex h-7.5 items-center gap-1.5 rounded-pill border border-line2 bg-surface px-3 text-caption whitespace-nowrap text-fg2',
        'hover:bg-sunk aria-expanded:bg-sunk2 aria-expanded:font-bold aria-expanded:hover:bg-sunk2',
        FOCUS_RING,
      )}
    >
      {isOpen ? '근거 접기' : '근거 모두 보기'}
      {/* 펼치면 거꾸로 선다. 동작 줄이기 설정이면 도는 움직임 없이 바로 바뀐다. */}
      <Icon
        name="chevDown"
        size={16}
        className={cx(
          'size-3 motion-safe:transition-transform motion-safe:duration-150',
          isOpen && 'rotate-180',
        )}
      />
    </button>
  );
}

/**
 * 위아래로 펼쳐지는 칸(행 높이 0fr → 1fr + 불투명도). 접혀 있을 때는 높이가 0이고 위 여백도 0이라 빈틈이 없다.
 * spaceClassName은 펼쳤을 때 앞 요소와 띄울 위 여백(mt-*)이다. 부모에 flex gap을 두지 않고 이 여백으로만 띄운다
 * (gap은 높이 0인 접힌 칸 앞에도 남는다).
 * 접힌 안쪽은 전환이 끝난 뒤 보이지 않게 해(invisible) 키보드·화면 읽기 프로그램에서 빠지고, 스타일이 없는 환경에서도 aria-hidden으로 숨긴다.
 */
export function BasisSlide({
  id,
  isOpen,
  spaceClassName,
  children,
}: {
  id: string;
  isOpen: boolean;
  spaceClassName: string;
  children: ReactNode;
}) {
  return (
    <div
      id={id}
      aria-hidden={!isOpen}
      className={cx(
        'grid transition-[grid-template-rows,opacity,margin-top] duration-300 ease-out motion-reduce:transition-none',
        isOpen
          ? cx('grid-rows-[1fr] opacity-100', spaceClassName)
          : 'mt-0 grid-rows-[0fr] opacity-0',
      )}
    >
      <div
        className={cx(
          'min-h-0 overflow-hidden',
          isOpen
            ? 'visible transition-none'
            : 'invisible transition-[visibility] delay-300 duration-0 ease-linear motion-reduce:delay-0',
        )}
      >
        {children}
      </div>
    </div>
  );
}
