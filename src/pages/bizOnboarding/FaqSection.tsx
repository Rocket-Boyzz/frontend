import { useId, useState, useSyncExternalStore } from 'react';
import { cx, FOCUS_RING } from '../../components/ui/classNames';
import { FAQS, SECTION_IDS } from './onboardingContent';
import { SectionLabel } from './SectionLabel';

/** 데스크톱 배치가 시작하는 너비. Tailwind `xl`(80rem = 1280px)과 같다. */
const DESKTOP_MEDIA_QUERY = '(min-width: 80rem)';

function subscribeDesktop(onChange: () => void) {
  if (typeof window.matchMedia !== 'function') return () => {};
  const media = window.matchMedia(DESKTOP_MEDIA_QUERY);
  media.addEventListener('change', onChange);
  return () => media.removeEventListener('change', onChange);
}

function getDesktopSnapshot() {
  return typeof window.matchMedia === 'function' && window.matchMedia(DESKTOP_MEDIA_QUERY).matches;
}

/** matchMedia가 없는 환경(jsdom)과 서버는 모바일(접는 목록)로 본다. */
function useIsDesktop() {
  return useSyncExternalStore(subscribeDesktop, getDesktopSnapshot, () => false);
}

/** 데스크톱: 질문과 답을 모두 펼쳐 둔 회색 카드(Figma faq 906:16480). */
function FaqCard({ question, answer }: { question: string; answer: string }) {
  return (
    <div className="flex min-w-0 flex-col gap-1.5 rounded-2xl bg-sunk px-5.5 py-5">
      <h3 className="text-body-strong text-fg">{question}</h3>
      <p className="text-body-sm text-sub">{answer}</p>
    </div>
  );
}

/** 모바일: 질문 줄을 누르면 답이 펼쳐지는 목록(Figma 모바일 faq). 펼친 모습은 Figma에 없어 + 표시를 − 로 바꾸고 답을 아래에 둔다. */
function FaqAccordionItem({ question, answer }: { question: string; answer: string }) {
  const [isOpen, setIsOpen] = useState(false);
  const answerId = useId();
  return (
    <li className="border-b border-line">
      <h3>
        <button
          type="button"
          aria-expanded={isOpen}
          aria-controls={answerId}
          onClick={() => setIsOpen((open) => !open)}
          className={cx(
            'flex w-full items-center justify-between gap-3 rounded-xs py-4 text-left text-body-strong text-fg',
            FOCUS_RING,
          )}
        >
          {question}
          <span aria-hidden="true" className="text-toggle text-cap">
            {isOpen ? '−' : '+'}
          </span>
        </button>
      </h3>
      <p id={answerId} hidden={!isOpen} className="pb-4 text-body-sm text-sub">
        {answer}
      </p>
    </li>
  );
}

/** 자주 묻는 질문(Figma faq 906:16472, 모바일 faq). "자주 묻는 질문" 앵커의 도착 구역이다. */
export function FaqSection() {
  const isDesktop = useIsDesktop();
  return (
    <section
      id={SECTION_IDS.faq}
      aria-labelledby="biz-faq-title"
      className="mx-auto box-content flex max-w-288 flex-col gap-3 px-5 pt-12 xl:gap-7 xl:px-4 xl:pt-28"
    >
      <div className="flex items-end justify-between">
        <div className="flex flex-col gap-3.5">
          <div className="hidden xl:block">
            <SectionLabel>자주 묻는 질문</SectionLabel>
          </div>
          <h2
            id="biz-faq-title"
            className="text-headline-xs whitespace-nowrap text-fg xl:text-headline-lg"
          >
            <span className="xl:hidden">자주 묻는 질문</span>
            <span className="hidden xl:inline">시작 전에 많이 물어보세요</span>
          </h2>
        </div>
        <p className="hidden text-body whitespace-nowrap text-sub xl:block">
          더 궁금한 점은 운영 문의로 남겨 주세요.
        </p>
      </div>
      {isDesktop ? (
        <div className="grid grid-cols-2 gap-x-3 gap-y-4">
          {FAQS.map((faq) => (
            <FaqCard key={faq.question} {...faq} />
          ))}
        </div>
      ) : (
        <ul className="flex flex-col gap-3">
          {FAQS.map((faq) => (
            <FaqAccordionItem key={faq.question} {...faq} />
          ))}
        </ul>
      )}
    </section>
  );
}
