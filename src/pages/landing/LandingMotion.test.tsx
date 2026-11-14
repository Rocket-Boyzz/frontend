/// <reference types="node" />
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { act, fireEvent, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { renderInRouter } from '../../test/renderInRouter';
import {
  BETWEEN_HOLD_MS,
  INTRO_HOLD_MS,
  SLIDE_MS,
  cubicBezier,
  playHowSequence,
} from './howAutoplay';
import { LandingPage } from './LandingPage';

/*
 * 랜딩 v4 모션(ROC-334) 테스트. 실제로 움직이는 모습·곡선은 브라우저에서 확인하고(PR 검증란), 여기서는 jsdom에서 검증할 수 있는 규칙만 본다:
 * 화면에 들어올 때 시작(data-seen), 한 번 재생과 반복의 구분, 동작 줄이기 설정에서 마지막 상태 노출, 띠 멈춤 수단, 이용 방법 자동 넘김.
 * TC 시나리오 없음: ROC-334 — 랜딩 모션은 화면에 들어올 때 한 번 재생되고(띠 흐름·버튼 두근거림만 반복), 동작 줄이기 설정이면 모두 꺼져 마지막 상태가 보인다. .feature가 아직 없어 단위 테스트로 확인한다.
 */

/** 화면에 들어옴을 테스트가 직접 알릴 수 있는 IntersectionObserver 대역. */
class FakeIntersectionObserver {
  static instances: FakeIntersectionObserver[] = [];
  readonly callback: IntersectionObserverCallback;
  isDisconnected = false;

  constructor(callback: IntersectionObserverCallback) {
    this.callback = callback;
    FakeIntersectionObserver.instances.push(this);
  }

  observe() {}
  unobserve() {}
  takeRecords() {
    return [];
  }
  disconnect() {
    this.isDisconnected = true;
  }

  reveal() {
    this.callback([{ isIntersecting: true } as IntersectionObserverEntry], this as never);
  }
}

function seenValues() {
  return [...document.querySelectorAll('[data-seen]')].map((element) =>
    element.getAttribute('data-seen'),
  );
}

/**
 * 화면에 그려진 요소들의 class에서 랜딩 모션 이름(animate-*)만 모은다. 앞의 변형(xl:·motion-safe: 등)은 따로 돌려준다.
 * 이용 방법 장면 속 장식(inert)은 공통 컴포넌트(주문 카드 배송 장면)의 자체 모션 규칙을 따르므로 뺀다.
 */
function animationClassTokens() {
  const tokens: { variants: string; name: string }[] = [];
  for (const element of document.querySelectorAll('[class]')) {
    if (element.closest('[inert]')) continue;
    for (const token of element.getAttribute('class')!.split(/\s+/)) {
      const match = /^((?:[\w-]+:)*)animate-([\w-]+)$/.exec(token);
      if (match) tokens.push({ variants: match[1], name: match[2] });
    }
  }
  return tokens;
}

// ?raw로 가져오면 Tailwind가 쓰이지 않은 토큰을 뺀 결과가 와서, 파일 원문을 직접 읽는다.
const indexCss = readFileSync(resolve(process.cwd(), 'src/index.css'), 'utf8');

/** index.css @theme의 --animate-<name> 한 줄. */
function tokenDeclaration(name: string): string {
  const line = indexCss.split('\n').find((text) => text.trim().startsWith(`--animate-${name}:`));
  expect(line, `--animate-${name} 토큰`).toBeDefined();
  return line!;
}

describe('랜딩 모션: 화면에 들어올 때 시작(ROC-334)', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    FakeIntersectionObserver.instances = [];
  });

  it('ROC-334: 화면에 들어오기 전에는 모션 구역이 data-seen=false로 멈춰 있고, 들어오면 true가 되며 관찰을 끝낸다', () => {
    vi.stubGlobal('IntersectionObserver', FakeIntersectionObserver);
    renderInRouter(<LandingPage />);

    expect(seenValues().length).toBeGreaterThan(5);
    expect(new Set(seenValues())).toEqual(new Set(['false']));

    act(() => {
      for (const observer of FakeIntersectionObserver.instances) observer.reveal();
    });

    expect(new Set(seenValues())).toEqual(new Set(['true']));
    // 한 번 재생이라 보인 뒤에는 더 지켜보지 않는다.
    expect(FakeIntersectionObserver.instances.every((observer) => observer.isDisconnected)).toBe(
      true,
    );
  });

  it('ROC-334: IntersectionObserver가 없는 환경에서는 처음부터 data-seen=true라 모션이 멈춘 채 남지 않는다', () => {
    renderInRouter(<LandingPage />);

    expect(seenValues().length).toBeGreaterThan(5);
    expect(new Set(seenValues())).toEqual(new Set(['true']));
  });
});

describe('랜딩 모션: 한 번 재생과 반복(ROC-334)', () => {
  it('ROC-334: 반복(infinite)하는 모션은 공감 문장 띠 흐름뿐이고 나머지는 한 번 또는 정해진 횟수만 재생이다', () => {
    renderInRouter(<LandingPage />);

    const names = [...new Set(animationClassTokens().map((token) => token.name))];
    expect(names.length).toBeGreaterThan(15);
    const repeating = names.filter((name) => /\binfinite\b/.test(tokenDeclaration(name)));
    expect(repeating).toEqual(['landing-marquee']);
  });

  it('ROC-334: 시작 버튼 두근거림은 1.6초 주기로 3번(4.8초)만 뛰고 멈추며, 푸터 버튼은 화면에 들어올 때 시작한다(WCAG 2.2.2)', () => {
    renderInRouter(<LandingPage />);

    for (const name of ['cta-pulse', 'cta-pulse-footer']) {
      expect(tokenDeclaration(name), name).toMatch(/cta-pulse 1\.6s [^;]* 3;/);
    }
    const heroButton = screen.getAllByRole('link', { name: '0원으로 쇼핑 시작' })[0];
    const footerButton = screen.getByRole('link', { name: '지금 0원으로 지르기' });
    const heroPulse = heroButton.parentElement!;
    const footerPulse = footerButton.parentElement!;
    expect(heroPulse).toHaveClass('motion-safe:animate-cta-pulse');
    expect(footerPulse).toHaveClass('motion-safe:animate-cta-pulse-footer');
    // 푸터 버튼은 화면에 들어오기 전에는 멈춰 있다가(seen-run) 보이면 시작한다.
    expect(footerPulse).toHaveClass('seen-run');
    expect(footerPulse).toHaveAttribute('data-seen');
  });

  it('ROC-334: 모든 랜딩 모션은 motion-safe 아래에만 걸려서 동작 줄이기 설정이면 모두 꺼지고 기본 모습(마지막 상태)이 보인다', () => {
    renderInRouter(<LandingPage />);

    const tokens = animationClassTokens();
    expect(tokens.length).toBeGreaterThan(30);
    for (const token of tokens) {
      expect(token.variants, `animate-${token.name}`).toContain('motion-safe:');
    }
  });

  it('ROC-334: 마지막 상태가 기본 모습이라 모션 없이도 모든 내용이 읽힌다(도장 14개, 지킨 돈, 슬롯 결론, 이용 방법 3장면)', () => {
    renderInRouter(<LandingPage />);

    const ledger = screen.getByRole('group', { name: '11월 가계부 예시' });
    expect(within(ledger).getAllByText('무지출', { selector: '[data-stamp]' })).toHaveLength(14);
    // 숫자 창은 "₩0"을 꾸밈으로 숨기고 지킨 돈만 읽힌다(마지막 상태). 라벨은 마이페이지 지킨 돈과 같은 말이다(ROC-339).
    expect(within(ledger).getByText('이번 달 지킨 돈')).toBeInTheDocument();
    expect(within(ledger).queryByText(/아낀/)).not.toBeInTheDocument();
    const odometer = ledger.querySelector('[data-odometer]')!;
    expect(odometer.querySelector('[aria-hidden="true"]')).toHaveTextContent('₩0');
    expect(within(odometer as HTMLElement).getByText('₩312,400')).toBeInTheDocument();
    expect(screen.getByText('어차피 0원이니까.')).toBeInTheDocument();
    expect(document.querySelectorAll('[data-panel]')).toHaveLength(3);
  });

  it('ROC-334: 줄 마스크 안에서 올라오는 제목 줄은 마스크가 줄마다 있고 제목 글자는 그대로 읽힌다', () => {
    renderInRouter(<LandingPage />);

    const title = screen.getByRole('heading', { level: 1 });
    expect(title.querySelectorAll('.line-mask')).toHaveLength(2);
    expect(title).toHaveTextContent('사는 맛은 진짜,');
    expect(title).toHaveTextContent(/결제는\s*가짜\./);
  });
});

describe('랜딩 모션: 공감 문장 띠(ROC-334)', () => {
  it('ROC-334: 띠에는 멈춤 버튼 같은 조작 요소가 없고 그냥 흐른다', () => {
    renderInRouter(<LandingPage />);

    const region = screen.getByRole('region', { name: '이런 적 있죠' });
    expect(within(region).queryByRole('button')).not.toBeInTheDocument();
    expect(document.querySelector<HTMLElement>('[data-track]')!.style.animationPlayState).toBe(
      'running',
    );
  });

  it('ROC-334: 화면에 들어오기 전에는 멈춰 있고, 보이면 흐른다', () => {
    vi.stubGlobal('IntersectionObserver', FakeIntersectionObserver);
    renderInRouter(<LandingPage />);

    const track = document.querySelector<HTMLElement>('[data-track]')!;
    expect(track.style.animationPlayState).toBe('paused');

    act(() => {
      for (const observer of FakeIntersectionObserver.instances) observer.reveal();
    });
    expect(track.style.animationPlayState).toBe('running');
    vi.unstubAllGlobals();
    FakeIntersectionObserver.instances = [];
  });

  it('ROC-334: 두 묶음 중 복제본은 화면 읽기 프로그램에서 숨겨져 문장이 한 번만 읽힌다', () => {
    renderInRouter(<LandingPage />);

    const region = screen.getByRole('region', { name: '이런 적 있죠' });
    const copies = within(region).getAllByText('결제 직전에 앱 닫기');
    expect(copies).toHaveLength(2);
    expect(copies.filter((copy) => copy.closest('[aria-hidden="true"]') === null)).toHaveLength(1);
  });
});

describe('이용 방법 자동 넘김 곡선과 순서(ROC-334)', () => {
  it('ROC-334: cubicBezier는 CSS ease-in-out처럼 0과 1에서 만나고 가운데에서 0.5이며 늘어나기만 한다', () => {
    const easeInOut = cubicBezier(0.42, 0, 0.58, 1);

    expect(easeInOut(0)).toBe(0);
    expect(easeInOut(1)).toBe(1);
    expect(easeInOut(0.5)).toBeCloseTo(0.5, 3);
    // 처음엔 느리고(선형보다 아래) 끝에는 빠르게 도착한다(선형보다 위).
    expect(easeInOut(0.2)).toBeLessThan(0.2);
    expect(easeInOut(0.8)).toBeGreaterThan(0.8);
    let previous = 0;
    for (let step = 1; step <= 20; step += 1) {
      const value = easeInOut(step / 20);
      expect(value).toBeGreaterThanOrEqual(previous);
      previous = value;
    }
  });

  describe('playHowSequence', () => {
    const PANEL_STEP = 1032;

    beforeEach(() => {
      vi.useFakeTimers({
        toFake: ['setTimeout', 'clearTimeout', 'requestAnimationFrame', 'cancelAnimationFrame'],
      });
    });
    afterEach(() => {
      vi.useRealTimers();
    });

    function makeStrip() {
      const strip = document.createElement('div');
      for (const [index, number] of ['01', '02', '03'].entries()) {
        const panel = document.createElement('div');
        panel.dataset.panel = number;
        Object.defineProperty(panel, 'offsetLeft', { value: index * PANEL_STEP });
        strip.append(panel);
      }
      return strip;
    }

    it('ROC-334: 처음 기다린 뒤 02로, 02에 머문 뒤 03으로 넘기고 끝나면 스냅을 되돌린다', () => {
      const strip = makeStrip();
      const onIndexChange = vi.fn();
      const onFinish = vi.fn();

      playHowSequence(strip, { onIndexChange, onFinish });
      expect(strip.style.scrollSnapType).toBe('none');

      vi.advanceTimersByTime(INTRO_HOLD_MS - 1);
      expect(onIndexChange).not.toHaveBeenCalled();
      expect(strip.scrollLeft).toBe(0);

      vi.advanceTimersByTime(1);
      expect(onIndexChange).toHaveBeenLastCalledWith(1);

      vi.advanceTimersByTime(SLIDE_MS + 50);
      expect(strip.scrollLeft).toBe(PANEL_STEP);
      expect(onIndexChange).toHaveBeenCalledTimes(1);

      vi.advanceTimersByTime(BETWEEN_HOLD_MS);
      expect(onIndexChange).toHaveBeenLastCalledWith(2);

      vi.advanceTimersByTime(SLIDE_MS + 50);
      expect(strip.scrollLeft).toBe(PANEL_STEP * 2);
      expect(onFinish).toHaveBeenCalledTimes(1);
      expect(strip.style.scrollSnapType).toBe('');
    });

    it('ROC-334: 중간에 멈추면 그 자리에 두고 한 번만 끝낸다', () => {
      const strip = makeStrip();
      const onFinish = vi.fn();
      const stop = playHowSequence(strip, { onIndexChange: vi.fn(), onFinish });

      vi.advanceTimersByTime(INTRO_HOLD_MS + SLIDE_MS / 2);
      const stoppedAt = strip.scrollLeft;
      expect(stoppedAt).toBeGreaterThan(0);
      expect(stoppedAt).toBeLessThan(PANEL_STEP);

      stop();
      stop();
      vi.advanceTimersByTime(10_000);
      expect(strip.scrollLeft).toBe(stoppedAt);
      expect(onFinish).toHaveBeenCalledTimes(1);
      expect(strip.style.scrollSnapType).toBe('');
    });

    it('ROC-334: 장면 사이 거리를 알 수 없는 환경(레이아웃 없음)에서는 움직이지 않고 바로 끝낸다', () => {
      const strip = document.createElement('div');
      const onFinish = vi.fn();

      playHowSequence(strip, { onIndexChange: vi.fn(), onFinish });

      expect(onFinish).toHaveBeenCalledTimes(1);
    });
  });
});

describe('이용 방법 자동 넘김과 동작 줄이기 설정(ROC-334)', () => {
  const PANEL_STEP = 1032;
  let offsetLeftSpy: ReturnType<typeof vi.spyOn>;

  beforeEach(() => {
    vi.useFakeTimers({
      toFake: ['setTimeout', 'clearTimeout', 'requestAnimationFrame', 'cancelAnimationFrame'],
    });
    // jsdom에는 레이아웃이 없어 장면 위치(offsetLeft)가 모두 0이다. 01·02·03 장면을 1032 간격으로 놓은 것처럼 보이게 한다.
    offsetLeftSpy = vi
      .spyOn(HTMLElement.prototype, 'offsetLeft', 'get')
      .mockImplementation(function (this: HTMLElement) {
        const index = ['01', '02', '03'].indexOf(this.dataset.panel ?? '');
        return index < 0 ? 0 : index * PANEL_STEP;
      });
  });
  afterEach(() => {
    offsetLeftSpy.mockRestore();
    vi.unstubAllGlobals();
    vi.useRealTimers();
  });

  function stubReducedMotion(isReduced: boolean) {
    vi.stubGlobal(
      'matchMedia',
      (query: string) =>
        ({
          matches: isReduced && query.includes('prefers-reduced-motion: reduce'),
          media: query,
          addEventListener: () => {},
          removeEventListener: () => {},
        }) as unknown as MediaQueryList,
    );
  }

  function strip() {
    return screen.getByRole('region', { name: /이용 방법 3장면/ });
  }

  it('ROC-334: 모션을 줄이지 않으면 화면에 들어온 뒤 03 장면까지 저절로 넘어가고 진행 표시가 같이 움직인다', () => {
    stubReducedMotion(false);
    renderInRouter(<LandingPage />);
    expect(strip().scrollLeft).toBe(0);

    act(() => {
      vi.advanceTimersByTime(INTRO_HOLD_MS + SLIDE_MS + 50);
    });
    expect(strip().scrollLeft).toBe(PANEL_STEP);
    expect(document.querySelector<HTMLElement>('[data-counter]')!.style.translate).toBe(
      '0 -1.75rem',
    );

    act(() => {
      vi.advanceTimersByTime(BETWEEN_HOLD_MS + SLIDE_MS + 50);
    });
    expect(strip().scrollLeft).toBe(PANEL_STEP * 2);
    expect(document.querySelector<HTMLElement>('[data-counter]')!.style.translate).toBe(
      '0 -3.5rem',
    );
  });

  it('ROC-334: 동작 줄이기 설정이면 저절로 넘기지 않고 01 장면 그대로 둔다', () => {
    stubReducedMotion(true);
    renderInRouter(<LandingPage />);

    act(() => {
      vi.advanceTimersByTime(INTRO_HOLD_MS + BETWEEN_HOLD_MS + SLIDE_MS * 4);
    });

    expect(strip().scrollLeft).toBe(0);
    expect(document.querySelector<HTMLElement>('[data-counter]')!.style.translate).toBe('0 0rem');
  });

  it('ROC-334: 사용자가 직접 넘기기 시작하면(휠) 저절로 넘기는 것을 멈춘다', () => {
    stubReducedMotion(false);
    renderInRouter(<LandingPage />);

    act(() => {
      vi.advanceTimersByTime(INTRO_HOLD_MS + SLIDE_MS / 2);
    });
    const stoppedAt = strip().scrollLeft;
    expect(stoppedAt).toBeGreaterThan(0);

    fireEvent.wheel(strip());
    act(() => {
      vi.advanceTimersByTime(10_000);
    });

    expect(strip().scrollLeft).toBe(stoppedAt);
    expect(strip().style.scrollSnapType).toBe('');
  });
  it('ROC-334: 넘김을 막 시작한 순간 직접 넘기기 시작해 멈추면 진행 표시는 실제 스크롤 위치(01)로 돌아온다', () => {
    stubReducedMotion(false);
    renderInRouter(<LandingPage />);

    // 넘김이 시작돼 진행 표시는 02로 갔지만 스크롤은 아직 움직이지 않은 순간.
    act(() => {
      vi.advanceTimersByTime(INTRO_HOLD_MS);
    });
    expect(strip().scrollLeft).toBe(0);
    expect(document.querySelector<HTMLElement>('[data-counter]')!.style.translate).toBe(
      '0 -1.75rem',
    );

    fireEvent.wheel(strip());

    expect(strip().scrollLeft).toBe(0);
    expect(document.querySelector<HTMLElement>('[data-counter]')!.style.translate).toBe('0 0rem');
  });

  it('ROC-334: 넘김이 02 장면 가까이에서 멈추면 진행 표시는 가까운 장면(02)으로 맞춘다', () => {
    stubReducedMotion(false);
    renderInRouter(<LandingPage />);

    act(() => {
      vi.advanceTimersByTime(INTRO_HOLD_MS + SLIDE_MS + 50);
    });
    expect(strip().scrollLeft).toBe(PANEL_STEP);
    // 02에 머무는 동안 03 넘김이 시작되기 직전에 멈추면 02에 남는다.
    fireEvent.keyDown(strip(), { key: 'ArrowLeft' });

    expect(document.querySelector<HTMLElement>('[data-counter]')!.style.translate).toBe(
      '0 -1.75rem',
    );
  });
});
