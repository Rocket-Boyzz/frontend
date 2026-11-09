/** 한 줄에 칩을 몇 개까지 두고 더보기 버튼을 둘지 정하는 계산(장보기 소분류 칩 줄, ROC-232). 너비는 모두 px이다. */
export interface ChipLineFitInput {
  /** 칩마다 실제로 그려진 너비(앞에서부터 순서대로). */
  chipWidths: readonly number[];
  /** 더보기 버튼 너비. */
  toggleWidth: number;
  /** 칩을 놓을 수 있는 한 줄의 너비(안쪽 여백 제외). */
  lineWidth: number;
  /** 칩 사이 간격. */
  gap: number;
}

/** 소수점 너비 측정 오차로 딱 맞는 줄이 넘친 것으로 보이지 않게 허용하는 여유. */
const MEASURE_TOLERANCE = 0.5;

/**
 * 칩이 모두 한 줄에 들어가면 null(접을 필요 없음). 넘치면 더보기 버튼까지 같은 줄에 들어가는 앞쪽 칩 수를 돌려준다.
 * 맨 앞 칩("전체")은 줄이 아주 좁아도 하나는 남긴다. 줄 너비를 알 수 없으면(0 이하) 접지 않는다.
 */
export function countChipsBeforeToggle({
  chipWidths,
  toggleWidth,
  lineWidth,
  gap,
}: ChipLineFitInput): number | null {
  if (lineWidth <= 0 || chipWidths.length === 0) return null;

  const allChipsWidth =
    chipWidths.reduce((sum, width) => sum + width, 0) + gap * (chipWidths.length - 1);
  if (allChipsWidth <= lineWidth + MEASURE_TOLERANCE) return null;

  // 칩 n개 + 더보기 버튼의 너비는 칩마다 (너비 + 간격)을 더하고 버튼 너비를 더한 값이다.
  let usedWidth = toggleWidth;
  let count = 0;
  for (const width of chipWidths) {
    usedWidth += width + gap;
    if (usedWidth > lineWidth + MEASURE_TOLERANCE) break;
    count += 1;
  }
  return Math.max(1, count);
}
