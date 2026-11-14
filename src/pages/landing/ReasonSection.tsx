import { LANDING_CONTAINER } from './landingLayout';
import { MarkedWord } from './MarkedWord';
import { SectionLabel } from './SectionLabel';
import { useSeen } from './useSeen';

const REASONS = [
  '월급날이니까.',
  '비가 오니까.',
  '오늘 고생했으니까.',
  '세일 끝나기 전에.',
  '내일의 나를 위해.',
  '택배 기다리는 맛에.',
] as const;

const ANSWER = '어차피 0원이니까.';

/**
 * 오늘의 지름 명분(Figma slot 906:6023, 모바일 906:6554). 살구색 바탕에 "오늘 이걸 사는 이유는" 뒤로 명분이 한 줄씩 바뀌는 슬롯.
 * 정적 화면은 슬롯이 멈춘 마지막 줄 "어차피 0원이니까."(흰 형광펜)가 창에 보이는 모습이다.
 * 슬롯 창(reel window)은 줄 높이 한 칸이고, 줄 묶음(reel)을 위로 6칸 올려 마지막 줄이 보이게 한다.
 * 모션(ROC-334, 슬롯 창이 화면에 들어오면 한 번): 줄 묶음이 맨 위 줄에서 빠르게 돌다가(ease-in 1000ms) 느려지며(ease-out 900ms) 마지막 줄을 살짝 지나쳤다 돌아와(300ms)
 * 멈추고, 2300ms에 "어차피 0원이니까." 형광펜이 칠해진다(Figma 906:6029·6043). 동작 줄이기 설정이면 돌지 않고 마지막 줄이 형광펜까지 칠해진 기본 모습이다.
 * 앞의 명분 여섯 줄은 꾸밈이라 화면 읽기 프로그램에서 숨기고, 결론 줄만 읽는다.
 * 데스크톱에는 슬롯 아래 보조 문구가 있고 모바일 프레임에는 없다.
 */
export function ReasonSection() {
  const [ref, isSeen] = useSeen<HTMLDivElement>(0.6);

  return (
    <section aria-labelledby="landing-reason-title" className="bg-point text-fg">
      <div className={LANDING_CONTAINER}>
        <div className="flex flex-col items-start gap-4.5 py-18 xl:gap-7 xl:py-40">
          <SectionLabel>오늘의 지름 명분</SectionLabel>
          <h2
            id="landing-reason-title"
            className="text-black-30 whitespace-nowrap xl:text-headline-xl"
          >
            오늘 이걸 사는 이유는
          </h2>
          <div
            ref={ref}
            data-seen={isSeen}
            className="h-18 w-full overflow-hidden border-b border-fg [--row:4.5rem] xl:h-34 xl:[--row:8.5rem]"
          >
            <div
              data-reel=""
              className="seen-run -translate-y-[calc(var(--row)*6)] motion-safe:animate-reel-spin text-headline-md leading-[1.1] max-[369px]:text-headline-sm xl:text-black-112"
            >
              <ul aria-hidden="true">
                {REASONS.map((reason) => (
                  <li key={reason} className="flex h-(--row) items-center whitespace-nowrap">
                    {reason}
                  </li>
                ))}
              </ul>
              <p className="flex h-(--row) items-center whitespace-nowrap">
                <MarkedWord markerClassName="-inset-x-1.25 top-6.5 h-4 origin-left bg-surface seen-run motion-safe:animate-marker-reason xl:-inset-x-2 xl:top-16.75 xl:h-10">
                  {ANSWER}
                </MarkedWord>
              </p>
            </div>
          </div>
          <p className="text-body-lg font-medium max-xl:hidden">
            어떤 명분이 나와도 결론은 같아요. 여긴 0원이거든요.
          </p>
        </div>
      </div>
    </section>
  );
}
