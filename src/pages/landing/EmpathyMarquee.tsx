import { useSeen } from './useSeen';

const EMPATHY_PHRASES = [
  '장바구니에 담고 3일째 고민 중',
  '결제 직전에 앱 닫기',
  '위시리스트만 247개',
  '새벽 2시의 무한 스크롤',
  '이번 달은 진짜 무지출',
  '품절될까 봐 일단 담기',
] as const;

/**
 * 한 묶음: 문장마다 뒤에 "/" 구분이 붙는다(Figma track 906:5998, 문장 사이 간격 28·모바일 16).
 * 묶음 오른쪽 끝에 문장 사이와 같은 간격(pr)을 둬서 두 묶음을 이으면 간격이 일정하다. 그래서 줄 너비의 절반이 정확히 "한 묶음 + 간격"이다.
 */
function PhraseList({ isDuplicate }: { isDuplicate: boolean }) {
  return (
    <ul
      aria-hidden={isDuplicate ? 'true' : undefined}
      className="flex shrink-0 items-center gap-4 pr-4 xl:gap-7 xl:pr-7"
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
 * 같은 묶음을 한 번 더 이어 두어(화면 읽기 프로그램에서는 숨김) 모션(ROC-334)이 끊김 없이 가로로 흐른다. 한 묶음 + 간격(데스크톱 1617px·모바일 1127px)을
 * 30초에 움직이는 Figma 속도 그대로이고, 화면에 들어오면 흐르기 시작해 계속 반복한다.
 * 동작 줄이기 설정이면 흐르지 않고 첫 묶음이 왼쪽 끝에 놓인 정적 모습이다.
 */
export function EmpathyMarquee() {
  const [ref, isSeen] = useSeen<HTMLElement>(0.2);

  return (
    <section
      ref={ref}
      aria-label="이런 적 있죠"
      className="overflow-hidden bg-ink py-4 text-on-ink xl:py-5.5"
    >
      <div
        data-track=""
        // 화면에 들어오기 전에는 멈춰 둔다. inline 스타일이 animation 단축 속성의 play-state보다 우선한다.
        style={{ animationPlayState: isSeen ? 'running' : 'paused' }}
        className="flex w-max items-center text-ticker-sm whitespace-nowrap motion-safe:animate-landing-marquee xl:text-ticker"
      >
        <PhraseList isDuplicate={false} />
        <PhraseList isDuplicate />
      </div>
    </section>
  );
}
