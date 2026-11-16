import { useId } from 'react';

/**
 * 지금 분석할 수 있는 분류 이름(운영 식품 중분류 5개). 화면에 고정한다(ROC-343 사용자 결정).
 * 운영 분류가 바뀌면 이 목록과 제목의 "5개", 분류 불가 문구(ideaAnalysisText)의 "위 5개"를 함께 고친다.
 */
const SCOPE_CATEGORY_NAMES = [
  '냉동/간편조리식품',
  '스낵/과자',
  '라면/면류',
  '밀키트',
  '아이스크림/빙수',
] as const;

/**
 * SCR-017 분석 가능 카테고리 범위 안내(Figma Category Scope Notice 992:9155).
 * 범위 밖 상품을 입력했다가 분류 불가로 막히지 않게 입력 전에 알린다(ROC-343).
 */
export function CategoryScopeNotice() {
  const titleId = useId();
  return (
    <div
      role="group"
      aria-labelledby={titleId}
      className="flex flex-col gap-2 rounded-sm bg-tint px-3.5 py-3"
    >
      <p id={titleId} className="text-body-sm-strong text-primary-ink">
        지금은 아래 {SCOPE_CATEGORY_NAMES.length}개 분류의 식품만 분석할 수 있어요
      </p>
      <ul className="flex flex-wrap gap-1.5">
        {SCOPE_CATEGORY_NAMES.map((name) => (
          <li
            key={name}
            className="rounded-pill border border-line bg-surface px-2.5 py-1 text-caption whitespace-nowrap text-fg2"
          >
            {name}
          </li>
        ))}
      </ul>
      <p className="text-caption text-cap">
        음료·과일·생활용품처럼 이 밖의 상품은 아직 분석할 수 없어요.
      </p>
    </div>
  );
}
