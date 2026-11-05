/**
 * 데스크톱·모바일 문구가 다를 때(Figma 116:1935 · 123:2363). 모바일은 xl 미만.
 * 두 문구가 같거나 모바일 문구가 없으면 하나만 그린다.
 */
export function Responsive({ long, short }: { long: string; short?: string }) {
  if (short === undefined || short === long) return <>{long}</>;
  return (
    <>
      <span className="max-xl:hidden">{long}</span>
      <span className="xl:hidden">{short}</span>
    </>
  );
}
