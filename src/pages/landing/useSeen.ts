import { useEffect, useRef, useState } from 'react';

/**
 * 요소가 화면에 들어왔는지(한 번이라도 threshold 비율 이상 보였는지). 한 번 true가 되면 되돌아가지 않는다.
 * 랜딩 모션은 "화면에 들어올 때 한 번 재생"이라, 결과를 요소의 data-seen에 달고 CSS(seen-run 유틸리티)가 그때까지 애니메이션을 멈춰 둔다.
 * IntersectionObserver가 없는 환경(테스트 DOM·아주 오래된 브라우저)에서는 처음부터 true라서 모션이 바로 시작하고, 요소는 숨겨지지 않는다.
 *
 * 쓰는 법: const [ref, isSeen] = useSeen<HTMLElement>(0.3); <section ref={ref} data-seen={isSeen}>
 */
export function useSeen<T extends Element>(threshold = 0.3) {
  const ref = useRef<T>(null);
  const [isSeen, setIsSeen] = useState(() => typeof IntersectionObserver === 'undefined');

  useEffect(() => {
    const target = ref.current;
    if (isSeen || !target) return;
    const observer = new IntersectionObserver(
      (entries) => {
        if (!entries.some((entry) => entry.isIntersecting)) return;
        setIsSeen(true);
        observer.disconnect();
      },
      { threshold },
    );
    observer.observe(target);
    return () => observer.disconnect();
  }, [isSeen, threshold]);

  return [ref, isSeen] as const;
}
