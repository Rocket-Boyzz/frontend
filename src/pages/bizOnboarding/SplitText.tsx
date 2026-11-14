import { Fragment } from 'react';
import { cx } from '../../components/ui/classNames';
import { motion } from './motion';
import { type SplitUnit, splitTiming } from './splitTiming';

type SplitTextUnit = Exclude<SplitUnit, 'line'>;

export interface SplitTextProps {
  /** 줄 단위 글. 항목마다 <br />로 줄을 바꾸고 그 안을 단어(공백 기준)·글자로 쪼갠다. */
  lines: readonly string[];
  unit: SplitTextUnit;
  /** 첫 묶음이 시작하기까지의 지연(ms). */
  delay?: number;
  /** 아래쪽 시작 거리(px). */
  y: number;
  /** 시작 흐림(px). */
  blur?: number;
}

function splitLine(line: string, unit: SplitTextUnit): string[] {
  return unit === 'word' ? line.split(' ').filter(Boolean) : [...line];
}

/**
 * 글을 단어·글자 묶음으로 나눠 차례로 떠오르게 한다(ROC-335). 묶음마다 inline-block이라 글 줄바꿈 위치는 원래와 같다.
 * 단어는 공백 글자를 그대로 두어 화면 읽기 프로그램이 한 문장으로 읽는다. 글자 단위는 장식 영역(aria-hidden)에서만 쓴다.
 */
export function SplitText({ lines, unit, delay = 0, y, blur }: SplitTextProps) {
  const unitsByLine = lines.map((line) => splitLine(line, unit));
  const counts = unitsByLine.map((units) => units.length);
  const unitCount = counts.reduce((sum, count) => sum + count, 0);
  /** 줄마다 첫 묶음이 전체에서 몇 번째인지. */
  const lineStarts = counts.map((_, lineIndex) =>
    counts.slice(0, lineIndex).reduce((sum, count) => sum + count, 0),
  );
  const { groupMs, stepMs } = splitTiming(unit, unitCount);

  return lines.map((line, lineIndex) => (
    <Fragment key={line}>
      {lineIndex > 0 && (
        <>
          {' '}
          <br />
        </>
      )}
      {unitsByLine[lineIndex].map((part, partIndex) => {
        const { className, style } = motion('text', {
          delay: delay + (lineStarts[lineIndex] + partIndex) * stepMs,
          duration: groupMs,
          y,
          blur,
        });
        return (
          <Fragment key={`${partIndex}-${part}`}>
            {unit === 'word' && partIndex > 0 && ' '}
            <span className={cx('inline-block', className)} style={style}>
              {part}
            </span>
          </Fragment>
        );
      })}
    </Fragment>
  ));
}
