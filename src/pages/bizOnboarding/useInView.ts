import { useEffect, useRef, useState } from 'react';

/**
 * 요소가 지금 화면 안에 있는지(ROC-335). useRevealOnce와 달리 들어올 때마다·나갈 때마다 바뀐다.
 * 반복 모션(칩 문구 순환·가입 버튼 두근거림)을 화면 밖에서 멈추고 다시 들어오면 이어서 재생하는 데 쓴다.
 * IntersectionObserver가 없는 환경(jsdom)은 늘 true(멈추지 않음)다.
 */
export function useInView<T extends Element>() {
  const ref = useRef<T>(null);
  const [inView, setInView] = useState(true);

  useEffect(() => {
    const element = ref.current;
    if (!element || typeof IntersectionObserver === 'undefined') return;
    const observer = new IntersectionObserver((entries) => {
      const latest = entries[entries.length - 1];
      if (latest) setInView(latest.isIntersecting);
    });
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  return { ref, inView };
}
