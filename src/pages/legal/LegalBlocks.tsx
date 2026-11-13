import type { CSSProperties } from 'react';
import { Notice } from '../../components/ui';
import { cx } from '../../components/ui/classNames';
import type { LegalBlock, LegalTableColumn } from './legalDocument';
import { PendingText } from './PendingText';

/** 문단·목록의 글자 크기. 모바일 Body/Small 13, 데스크톱 Body/Default 14(Figma 618:3925, 618:3691). */
const BODY_TEXT = 'text-body-sm text-fg2 xl:text-body';

function LegalList({ items }: { items: readonly string[] }) {
  return (
    <ul className={cx('flex flex-col gap-1.5', BODY_TEXT)}>
      {items.map((item) => (
        <li key={item} className="flex gap-2">
          <span aria-hidden="true" className="text-sub">
            •
          </span>
          <span className="min-w-0 flex-1">
            <PendingText text={item} />
          </span>
        </li>
      ))}
    </ul>
  );
}

/** 열 너비를 CSS 변수로 넘긴다. 데스크톱 클래스(w-(--col-w))만 이 값을 읽는다. */
function columnWidthStyle(column: LegalTableColumn): CSSProperties | undefined {
  return column.widthPx ? ({ '--col-w': `${column.widthPx}px` } as CSSProperties) : undefined;
}

/**
 * 표. 데스크톱(Figma 618:3710)은 머리글 줄이 있는 표, 모바일(618:3957 "table (모바일 카드)")은 행마다 카드로 보인다.
 * 같은 내용을 한 번만 그린다. 모바일 카드는 첫 열 값을 제목으로 두고, 나머지 열은 열 이름(Caption)을 위에 붙인다.
 * 열 너비는 CSS 변수(--col-w)로 넘겨 데스크톱에서만 적용한다.
 */
function LegalTable({
  columns,
  rows,
}: {
  columns: readonly LegalTableColumn[];
  rows: readonly (readonly string[])[];
}) {
  return (
    <div
      role="table"
      className="relative flex flex-col gap-2 xl:gap-0 xl:overflow-hidden xl:rounded-md xl:border xl:border-line xl:bg-surface"
    >
      {/* 모바일은 카드라 머리글이 보이지 않지만, display:none이면 스크린리더도 열 이름을 못 읽어 sr-only로만 가린다. */}
      <div role="row" className="sr-only bg-sunk xl:not-sr-only xl:flex">
        {columns.map((column) => (
          <div
            key={column.label}
            role="columnheader"
            style={columnWidthStyle(column)}
            className={cx(
              'px-4 py-3 text-body-sm-strong text-sub',
              column.widthPx ? 'w-(--col-w) shrink-0' : 'min-w-0 flex-1',
            )}
          >
            {column.label}
          </div>
        ))}
      </div>
      {rows.map((row, rowIndex) => (
        <div
          // 정적 데이터라 순서가 바뀌지 않는다. 첫 열 값이 겹치는 행이 있어(소비자 회원) 순서를 함께 쓴다.
          key={`${row[0]}-${rowIndex}`}
          role="row"
          className="flex flex-col gap-2 rounded-md border border-line bg-surface px-4 py-3.5 xl:flex-row xl:gap-0 xl:rounded-none xl:border-0 xl:border-t xl:p-0"
        >
          {columns.map((column, columnIndex) => (
            <div
              key={column.label}
              role="cell"
              style={columnWidthStyle(column)}
              className={cx(
                'flex flex-col gap-0.5 xl:px-4 xl:py-3',
                column.widthPx ? 'xl:w-(--col-w) xl:shrink-0' : 'min-w-0 xl:flex-1',
              )}
            >
              {columnIndex > 0 && (
                <span className="text-caption text-cap xl:hidden">{column.label}</span>
              )}
              <span
                className={cx('text-body-sm', columnIndex === 0 ? 'font-bold text-fg' : 'text-fg2')}
              >
                <PendingText text={row[columnIndex] ?? ''} />
              </span>
            </div>
          ))}
        </div>
      ))}
    </div>
  );
}

/** 조항 안의 문단·목록·표·안내 상자 하나. */
export function LegalBlockView({ block }: { block: LegalBlock }) {
  switch (block.type) {
    case 'paragraph':
      return (
        <p className={BODY_TEXT}>
          <PendingText text={block.text} />
        </p>
      );
    case 'list':
      return <LegalList items={block.items} />;
    case 'table':
      return <LegalTable columns={block.columns} rows={block.rows} />;
    case 'note':
      return (
        <Notice>
          <PendingText text={block.text} />
        </Notice>
      );
  }
}
