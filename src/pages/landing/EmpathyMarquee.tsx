const EMPATHY_PHRASES = [
  '장바구니에 담고 3일째 고민 중',
  '결제 직전에 앱 닫기',
  '위시리스트만 247개',
  '새벽 2시의 무한 스크롤',
  '이번 달은 진짜 무지출',
  '품절될까 봐 일단 담기',
] as const;

/** 한 묶음: 문장마다 뒤에 "/" 구분이 붙는다(Figma track 906:5998, 문장 사이 간격 28·모바일 16). */
function PhraseList({ isDuplicate }: { isDuplicate: boolean }) {
  return (
    <ul
      aria-hidden={isDuplicate ? 'true' : undefined}
      className="flex shrink-0 items-center gap-4 xl:gap-7"
    >
      {EMPATHY_PHRASES.map((phrase) => (
        <li key={phrase} className="flex items-center gap-4 xl:gap-7">
          {phrase}
          <span aria-hidden="true" className="font-normal">
            /
          </span>
        </li>
      ))}
    </ul>
  );
}

/**
 * 공감 문장 띠(Figma marquee 906:5997, 모바일 906:6528). 검정 바탕에 문장을 가로로 늘어놓는다.
 * 정적 화면은 첫 묶음이 왼쪽 끝에서 시작하고 화면 밖은 잘린다. 같은 묶음을 한 번 더 이어 두어(화면 읽기 프로그램에서는 숨김)
 * 모션(ROC-334)이 끊김 없이 가로로 흐르게 할 수 있다.
 */
export function EmpathyMarquee() {
  return (
    <section
      aria-label="이런 적 있죠"
      className="overflow-hidden bg-ink py-4 text-on-ink xl:py-5.5"
    >
      <div
        data-track=""
        className="flex w-max items-center gap-4 text-ticker-sm whitespace-nowrap xl:gap-7 xl:text-ticker"
      >
        <PhraseList isDuplicate={false} />
        <PhraseList isDuplicate />
      </div>
    </section>
  );
}
