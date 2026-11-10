/**
 * 남색 바탕의 48px 격자(Figma Auth Panel/Pro grid 204:108, 랜딩 기업 소개 띠 grid 208:3029). 장식.
 * 세로선은 x=48부터 높이 전체에, 가로선은 y=48부터 너비 전체에 그린다.
 * 부모는 position(relative 등)과 overflow-hidden을 가져야 한다.
 */
export function GridLines() {
  return (
    <div aria-hidden="true" className="pointer-events-none absolute inset-0">
      <div className="absolute inset-y-0 right-0 left-12 grid-lines-vertical" />
      <div className="absolute inset-x-0 top-12 bottom-0 grid-lines-horizontal" />
    </div>
  );
}
