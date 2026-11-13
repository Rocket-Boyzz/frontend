import { type MouseEvent, useRef, useState } from 'react';
import { Link } from 'react-router';
import { PUBLIC_CONTAINER, PublicHeader } from '../../components/brand/PublicHeader';
import { tabChipClassName } from '../../components/ui';
import { cx, FOCUS_RING, TEXT_LINK_CLASS } from '../../components/ui/classNames';
import { ROUTES } from '../../routes/paths';
import { useDocumentTitle } from '../../routes/useDocumentTitle';
import type { LegalDocument } from './legalDocument';
import { LegalBlockView } from './LegalBlocks';
import { PendingText } from './PendingText';

/** 두 문서를 오가는 탭(Figma doc tabs 618:3684). 순서는 Figma와 같다. */
const DOCUMENT_TABS = [
  { route: ROUTES.privacy, label: '개인정보 처리방침' },
  { route: ROUTES.terms, label: '이용약관' },
] as const;

/** 조항 윗선이 상자 위쪽에서 이만큼(px) 안에 들어오면 그 조항을 읽는 중으로 본다. */
const ACTIVE_SECTION_OFFSET_PX = 40;

/** 상자 맨 아래에 닿았다고 보는 오차(px). */
const BOTTOM_TOLERANCE_PX = 2;

/** 스크롤 위치에서 목차의 현재 항목(읽는 중인 조항)을 정한다. 끝까지 내려가면 짧은 마지막 조항도 현재 항목이 된다. */
function findActiveSectionId(box: HTMLElement, sectionIds: readonly string[]): string {
  const lastId = sectionIds[sectionIds.length - 1];
  // 화면 배율에 따라 scrollTop이 소수라 1~2px 어긋날 수 있어 여유를 둔다.
  const isAtBottom =
    box.scrollTop > 0 && box.scrollTop + box.clientHeight >= box.scrollHeight - BOTTOM_TOLERANCE_PX;
  if (isAtBottom) return lastId;

  const boxTop = box.getBoundingClientRect().top;
  let activeId = sectionIds[0];
  for (const id of sectionIds) {
    const section = document.getElementById(id);
    if (section && section.getBoundingClientRect().top - boxTop <= ACTIVE_SECTION_OFFSET_PX) {
      activeId = id;
    }
  }
  return activeId;
}

/** 상자 안에서만 스크롤한다(페이지 전체는 움직이지 않는다). 동작 줄이기 설정이면 바로 이동한다. */
function scrollBoxToSection(box: HTMLElement, sectionId: string) {
  const section = document.getElementById(sectionId);
  if (!section) return;
  const top = section.getBoundingClientRect().top - box.getBoundingClientRect().top + box.scrollTop;
  const prefersReducedMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  box.scrollTo({ top, behavior: prefersReducedMotion ? 'auto' : 'smooth' });
}

interface TocProps {
  content: LegalDocument;
  activeId: string;
  onSelect: (sectionId: string) => void;
}

/** 데스크톱 상자 왼쪽 목차(Figma toc 618:3657). 모바일에는 없다. */
function TableOfContents({ content, activeId, onSelect }: TocProps) {
  function handleClick(event: MouseEvent<HTMLAnchorElement>, sectionId: string) {
    // 주소를 바꾸지 않고 상자 안에서만 이동한다.
    event.preventDefault();
    onSelect(sectionId);
  }

  return (
    <nav
      aria-label="목차"
      className="hidden w-58 shrink-0 flex-col gap-1 overflow-y-auto pt-2 xl:flex"
    >
      <h2 className="mb-3 text-body-sm-strong text-fg">목차</h2>
      <ul className="flex flex-col gap-1">
        {content.sections.map((section) => {
          const isActive = section.id === activeId;
          return (
            <li key={section.id}>
              <a
                href={`#${section.id}`}
                aria-current={isActive ? 'location' : undefined}
                onClick={(event) => handleClick(event, section.id)}
                className={cx(
                  'block border-l-2 px-3 py-1.5 text-body-sm',
                  FOCUS_RING,
                  isActive
                    ? 'border-primary font-bold text-fg'
                    : 'border-line text-sub hover:text-fg',
                )}
              >
                {section.title}
              </a>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}

/** 데스크톱 한 줄 바닥글(Figma 618:3903). 모바일에는 없다. */
function LegalFooter() {
  return (
    <footer className="hidden bg-sunk xl:block">
      <div className={cx(PUBLIC_CONTAINER, 'flex items-center justify-between py-4 text-caption')}>
        <p className="text-cap">© 2026 내일의 장 · 가상 쇼핑 실험 서비스</p>
        <ul className="flex gap-5 text-fg2">
          <li>
            <Link to={ROUTES.terms.path} className={TEXT_LINK_CLASS}>
              이용약관
            </Link>
          </li>
          <li>
            <Link to={ROUTES.privacy.path} className={TEXT_LINK_CLASS}>
              개인정보 처리방침
            </Link>
          </li>
          <li>
            <Link
              to={ROUTES.bizOnboarding.path}
              className={cx('rounded-xs hover:text-fg', FOCUS_RING)}
            >
              기업용 서비스
            </Link>
          </li>
          <li>운영 문의</li>
        </ul>
      </div>
    </footer>
  );
}

export interface LegalPageProps {
  content: LegalDocument;
}

/**
 * SCR-035 개인정보 처리방침·SCR-036 이용약관(데스크톱 618:3648·619:3654, 모바일 618:3912·619:3795). 비로그인도 연다(가드 없음, ROC-254).
 * 한 화면에 들어오는 구성이다. 페이지는 화면 높이(dvh)에 맞추고, 남는 높이를 문서 상자가 채워 상자 안에서만 세로로 스크롤한다.
 * 고정 px 대신 이렇게 하면 Figma의 900(상자 594)·844(상자 634) 프레임과 같은 비율이 되고, 다른 높이에서도 한 화면이 유지된다.
 * 너무 낮은 화면(min-h-160)에서는 상자가 더 줄지 않고 페이지가 스크롤된다.
 */
export function LegalPage({ content }: LegalPageProps) {
  useDocumentTitle(content.title);
  const boxRef = useRef<HTMLDivElement>(null);
  const sectionIds = content.sections.map((section) => section.id);
  const [activeId, setActiveId] = useState(sectionIds[0]);

  /*
   * 목차를 눌러 이동하는 동안(부드러운 스크롤)과 이동한 뒤에는 누른 항목을 현재 항목으로 둔다.
   * 맨 아래라 조항 윗선이 상자 위에 닿지 못하는 조항(10·11 등)도 눌렀던 항목 그대로 보이게 하려는 것이다.
   * 사용자가 직접 스크롤하면(휠·터치·키보드·스크롤바) 다시 스크롤 위치로 정한다.
   */
  const pinnedIdRef = useRef<string | null>(null);

  function handleBoxScroll() {
    if (pinnedIdRef.current) {
      setActiveId(pinnedIdRef.current);
      return;
    }
    if (boxRef.current) setActiveId(findActiveSectionId(boxRef.current, sectionIds));
  }

  function handleUserScrollIntent() {
    pinnedIdRef.current = null;
  }

  function handleSelectSection(sectionId: string) {
    pinnedIdRef.current = sectionId;
    setActiveId(sectionId);
    if (boxRef.current) scrollBoxToSection(boxRef.current, sectionId);
  }

  return (
    <div
      data-screen-id={content.screenId}
      className="flex h-dvh min-h-160 flex-col bg-bg text-fg break-keep"
    >
      {/* 헤더는 가운데 정렬 여백(mx-auto)을 쓰므로 세로 flex의 자식이 되면 안 늘어난다. 한 겹 감싸 가로를 채운다. */}
      <div>
        <PublicHeader />
      </div>
      <main className="flex min-h-0 flex-1 flex-col px-4">
        <div className="mx-auto flex min-h-0 w-full max-w-288 flex-1 flex-col gap-3 pt-5 pb-4 xl:gap-4 xl:pt-8 xl:pb-6">
          <div className="flex flex-col gap-1">
            <h1 className="text-h1 text-fg xl:text-display-title">{content.title}</h1>
            <p data-testid="legal-effective-date" className="text-caption text-cap">
              <PendingText text={content.effectiveDate} />
            </p>
          </div>

          <nav aria-label="약관 종류" className="flex gap-2">
            {DOCUMENT_TABS.map((tab) => {
              const isCurrent = tab.route.screenId === content.screenId;
              return (
                <Link
                  key={tab.route.path}
                  to={tab.route.path}
                  aria-current={isCurrent ? 'page' : undefined}
                  className={tabChipClassName({ selected: isCurrent })}
                >
                  {tab.label}
                </Link>
              );
            })}
          </nav>

          <div className="flex min-h-0 flex-1 gap-12">
            <TableOfContents content={content} activeId={activeId} onSelect={handleSelectSection} />
            {/* 키보드로도 스크롤할 수 있게 포커스를 받는다. */}
            <div
              ref={boxRef}
              role="region"
              aria-label={`${content.title} 본문`}
              tabIndex={0}
              onScroll={handleBoxScroll}
              onWheel={handleUserScrollIntent}
              onTouchStart={handleUserScrollIntent}
              onPointerDown={handleUserScrollIntent}
              onKeyDown={handleUserScrollIntent}
              className={cx(
                'min-w-0 flex-1 overflow-y-auto rounded-md border border-line bg-surface',
                FOCUS_RING,
              )}
            >
              <article className="flex flex-col gap-6 pt-5 pr-6 pb-7 pl-4 xl:gap-8 xl:pt-7 xl:pr-12 xl:pb-10 xl:pl-8">
                <p className="text-body-sm text-fg2 xl:text-body">{content.intro}</p>
                {content.sections.map((section) => (
                  <section
                    key={section.id}
                    id={section.id}
                    aria-labelledby={`${section.id}-title`}
                    className="flex flex-col gap-3 border-t border-line pt-6 xl:pt-8"
                  >
                    <h2 id={`${section.id}-title`} className="text-h3 text-fg">
                      {section.title}
                    </h2>
                    {section.blocks.map((block, index) => (
                      // 조항 안 블록은 정적 데이터라 순서가 바뀌지 않는다.
                      <LegalBlockView key={index} block={block} />
                    ))}
                  </section>
                ))}
              </article>
            </div>
          </div>
        </div>
      </main>
      <LegalFooter />
    </div>
  );
}
