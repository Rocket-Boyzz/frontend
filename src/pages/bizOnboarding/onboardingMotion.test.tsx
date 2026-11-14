import { act, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { renderInRouter } from '../../test/renderInRouter';
import { BizOnboardingPage } from './BizOnboardingPage';
import { Reveal } from './Reveal';
import { splitTiming } from './splitTiming';
import { SplitText } from './SplitText';
import { TypedText } from './TypedText';

// TC 시나리오 없음: ROC-335 — 기업 온보딩(/biz) 모션이 화면에 들어올 때 한 번 시작하고, 동작 줄이기·관찰 불가 환경에서는 처음부터 끝 모습인지 확인한다

/** IntersectionObserver 대역. 화면에 들어왔다고 알리는 일은 테스트가 직접 한다. */
class FakeIntersectionObserver {
  static instances: FakeIntersectionObserver[] = [];
  disconnected = false;
  private readonly callback: IntersectionObserverCallback;
  constructor(callback: IntersectionObserverCallback) {
    this.callback = callback;
    FakeIntersectionObserver.instances.push(this);
  }
  target: Element | undefined;
  observe(target: Element) {
    this.target = target;
  }
  unobserve() {}
  disconnect() {
    this.disconnected = true;
  }
  takeRecords() {
    return [];
  }
  notify(isIntersecting: boolean) {
    this.callback(
      [{ isIntersecting } as IntersectionObserverEntry],
      this as unknown as IntersectionObserver,
    );
  }
}

function stubMotionEnvironment({ reduceMotion }: { reduceMotion: boolean }) {
  vi.stubGlobal('matchMedia', (query: string) => ({
    matches: reduceMotion && query.includes('prefers-reduced-motion'),
    media: query,
    addEventListener: () => {},
    removeEventListener: () => {},
  }));
  vi.stubGlobal('IntersectionObserver', FakeIntersectionObserver);
}

/** requestAnimationFrame 대역. flush(time)이 쌓인 콜백을 그 시각으로 한 번 부른다. */
function stubAnimationFrame() {
  let callbacks: FrameRequestCallback[] = [];
  vi.stubGlobal('requestAnimationFrame', (callback: FrameRequestCallback) => {
    callbacks.push(callback);
    return callbacks.length;
  });
  vi.stubGlobal('cancelAnimationFrame', () => {});
  return {
    flush(time: number) {
      const pending = callbacks;
      callbacks = [];
      act(() => pending.forEach((callback) => callback(time)));
    },
  };
}

beforeEach(() => {
  FakeIntersectionObserver.instances = [];
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('구역 모션 시작(Reveal)', () => {
  it('ROC-335: 화면에 들어오기 전에는 시작 모습으로 멈춰 있고(armed), 들어오면 재생(play)하며 다시 돌아가지 않는다', () => {
    stubMotionEnvironment({ reduceMotion: false });
    render(<Reveal as="section">내용</Reveal>);

    const section = screen.getByText('내용');
    expect(section).toHaveAttribute('data-motion', 'armed');
    const observer = FakeIntersectionObserver.instances[0];

    act(() => observer.notify(false));
    expect(section).toHaveAttribute('data-motion', 'armed');

    act(() => observer.notify(true));
    expect(section).toHaveAttribute('data-motion', 'play');
    expect(observer.disconnected).toBe(true);
  });

  it('ROC-335: 동작 줄이기 설정이면 관찰도 하지 않고 처음부터 모션이 없다', () => {
    stubMotionEnvironment({ reduceMotion: true });
    render(<Reveal as="section">내용</Reveal>);

    expect(screen.getByText('내용')).not.toHaveAttribute('data-motion');
    expect(FakeIntersectionObserver.instances).toHaveLength(0);
  });

  it('ROC-335: IntersectionObserver·matchMedia가 없는 환경(jsdom)에서도 깨지지 않고 모션이 없다', () => {
    render(<Reveal as="section">내용</Reveal>);

    expect(screen.getByText('내용')).not.toHaveAttribute('data-motion');
  });
});

describe('글자 모션', () => {
  it('ROC-335: Figma 글자 프리셋 시간 — 단어 5개는 길이 300·간격 150, 글자 5개는 길이 230.8·간격 92.3, 줄 2개는 길이 562.5·간격 337.5', () => {
    expect(splitTiming('word', 5)).toEqual({ groupMs: 300, stepMs: 150 });
    const chars = splitTiming('char', 5);
    expect(chars.groupMs).toBeCloseTo(230.769, 3);
    expect(chars.stepMs).toBeCloseTo(92.308, 3);
    expect(splitTiming('line', 2)).toEqual({ groupMs: 562.5, stepMs: 337.5 });
  });

  it('ROC-335: 단어 묶음은 원래 글과 같은 텍스트(공백·줄바꿈 포함)로 읽히고, 묶음마다 150ms씩 늦게 시작한다', () => {
    const { container } = render(
      <h1>
        <SplitText
          lines={['출시는 감이 아니라,', '반응으로 정합니다.']}
          unit="word"
          y={30}
          blur={10}
        />
      </h1>,
    );

    expect(container.querySelector('h1')).toHaveTextContent(
      '출시는 감이 아니라, 반응으로 정합니다.',
    );
    const words = Array.from(container.querySelectorAll<HTMLElement>('span.inline-block'));
    expect(words.map((word) => word.textContent)).toEqual([
      '출시는',
      '감이',
      '아니라,',
      '반응으로',
      '정합니다.',
    ]);
    // 첫 묶음은 지연이 0이라 animation-delay를 따로 주지 않는다.
    expect(words.map((word) => word.style.animationDelay)).toEqual([
      '',
      '150ms',
      '300ms',
      '450ms',
      '600ms',
    ]);
    expect(words.every((word) => word.style.animationDuration === '300ms')).toBe(true);
    expect(words[0].style.getPropertyValue('--onb-y')).toBe('30px');
    expect(words[0].style.getPropertyValue('--onb-blur')).toBe('10px');
  });
});

describe('타이핑 글(TypedText)', () => {
  it('ROC-335: 모션이 없으면 처음부터 전체 글이다', () => {
    const { container } = render(<TypedText text="4,900원" startMs={500} msPerChar={40} />);

    expect(container).toHaveTextContent('4,900원');
    expect(container.querySelector('.invisible')).toHaveTextContent('');
  });

  it('ROC-335: 화면에 들어오기 전에는 비어 있고(자리는 보이지 않게 차지), 들어온 뒤 시작 지연과 글자당 시간에 맞춰 한 글자씩 늘어난다', () => {
    stubMotionEnvironment({ reduceMotion: false });
    const frames = stubAnimationFrame();
    const { container } = render(
      <Reveal>
        <TypedText text="4,900원" startMs={500} msPerChar={40} />
      </Reveal>,
    );
    const outer = container.querySelector('div > span') as HTMLElement;
    const typed = () =>
      outer.firstChild?.nodeType === Node.TEXT_NODE ? outer.firstChild.textContent : '';
    const waiting = () => container.querySelector('.invisible')?.textContent;

    // 아직 armed: 글자는 없고 전체 글이 보이지 않는 채로 자리만 차지한다.
    expect(typed()).toBe('');
    expect(waiting()).toBe('4,900원');

    act(() => FakeIntersectionObserver.instances[0].notify(true));
    frames.flush(1000); // 기준 시각
    frames.flush(1500); // 시작 지연 500ms가 막 지남 → 아직 0글자
    expect(typed()).toBe('');
    frames.flush(1500 + 40 * 3); // 3글자째
    expect(typed()).toBe('4,9');
    expect(waiting()).toBe('00원');
    frames.flush(1500 + 40 * 6);
    expect(container).toHaveTextContent('4,900원');
    expect(waiting()).toBe('');
  });
});

describe('기업 온보딩 화면 전체', () => {
  it('ROC-335: 모션을 쓸 수 있으면 첫 화면이 먼저 재생되고 나머지 구역은 들어올 때까지 시작 모습으로 멈춰 있다', () => {
    stubMotionEnvironment({ reduceMotion: false });
    renderInRouter(<BizOnboardingPage />);

    const states = Array.from(document.querySelectorAll('[data-motion]'));
    // 첫 화면·방식 비교·단계 카드 4개·리포트 구성·가입 안내
    expect(states).toHaveLength(8);
    expect(states.every((element) => element.getAttribute('data-motion') === 'armed')).toBe(true);

    const hero = document.querySelector('section[aria-labelledby="biz-onboarding-title"]');
    act(() => FakeIntersectionObserver.instances.find((i) => i.target === hero)?.notify(true));
    expect(hero).toHaveAttribute('data-motion', 'play');
    expect(document.querySelectorAll('[data-motion="play"]')).toHaveLength(1);
  });

  it('ROC-335: 동작 줄이기 설정이면 구역 모션이 하나도 없고 입력칸 예시 글이 끝 모습으로 보인다', () => {
    stubMotionEnvironment({ reduceMotion: true });
    renderInRouter(<BizOnboardingPage />);

    expect(document.querySelector('[data-motion]')).toBeNull();
    expect(document.body).toHaveTextContent(
      '매콤한 닭가슴살을 넣은 1인분 컵밥. 전자레인지 2분이면 완성.',
    );
    expect(document.body).toHaveTextContent('4,900원');
  });

  it('ROC-335: 화면 읽기 프로그램에는 제목이 글자·단어로 쪼개지지 않고 한 문장으로 읽힌다', () => {
    stubMotionEnvironment({ reduceMotion: false });
    renderInRouter(<BizOnboardingPage />);

    expect(
      screen.getByRole('heading', { level: 1, name: '출시는 감이 아니라, 반응으로 정합니다.' }),
    ).toBeInTheDocument();
  });

  it('ROC-335: 실시간 칩은 끝에 첫 문구의 복사본을 두어 문구가 돌아 반복되게 한다', () => {
    renderInRouter(<BizOnboardingPage />);

    const copies = screen.getAllByText('방금 가상 구매 1건 · 30대 남성');
    expect(copies).toHaveLength(2);
  });

  it('ROC-335: 가격 막대의 flex-grow 합이 1이라 막대가 너비를 가득 채운다(모션이 이 값까지 키운다)', () => {
    renderInRouter(<BizOnboardingPage />);

    const bars = Array.from(document.querySelectorAll<HTMLElement>('span.h-2\\.5'));
    const grows = bars.map((bar) => Number(bar.style.flexGrow));
    expect(grows).toEqual([0.26, 0.58, 0.16]);
    expect(grows.reduce((sum, grow) => sum + grow, 0)).toBeCloseTo(1);
  });
});

describe('반복 모션 멈춤(WCAG 2.2.2)', () => {
  function observerOf(element: Element) {
    const observer = FakeIntersectionObserver.instances.find(
      (instance) => instance.target === element,
    );
    if (!observer) throw new Error('이 요소를 보는 observer가 없다');
    return observer;
  }

  it('ROC-335: 실시간 칩은 화면 밖이면 data-offscreen이 붙고(문구 순환·점이 멈춤), 다시 들어오면 떼어져 이어서 재생한다', () => {
    stubMotionEnvironment({ reduceMotion: false });
    renderInRouter(<BizOnboardingPage />);
    const chip = document.querySelector('[class~="group/chip"]') as HTMLElement;
    const ticker = chip.querySelector('.animate-onb-ticker, [class*="animate-onb-ticker"]');

    expect(chip).not.toHaveAttribute('data-offscreen');
    expect(ticker?.className).toContain(
      'group-data-[offscreen]/chip:[animation-play-state:paused]!',
    );

    act(() => observerOf(chip).notify(false));
    expect(chip).toHaveAttribute('data-offscreen');

    act(() => observerOf(chip).notify(true));
    expect(chip).not.toHaveAttribute('data-offscreen');
  });

  it('ROC-335: 칩 문구 순환은 첫 화면 예시 영역에 마우스를 올리면 멈추는 클래스가 있다', () => {
    renderInRouter(<BizOnboardingPage />);
    const visual = document.querySelector('[class~="group/live"]') as HTMLElement;
    const ticker = visual.querySelector('[class*="animate-onb-ticker"]');

    expect(ticker?.className).toContain('group-hover/live:[animation-play-state:paused]!');
  });

  it('ROC-335: 가입 안내 버튼 두근거림도 화면 밖이면 멈추고 들어오면 이어서 재생하며, 마우스·포커스에도 멈춘다', () => {
    stubMotionEnvironment({ reduceMotion: false });
    renderInRouter(<BizOnboardingPage />);
    const throb = document.querySelector('[class*="animate-onb-throb"]') as HTMLElement;

    expect(throb.className).toContain('data-offscreen:[animation-play-state:paused]!');
    expect(throb.className).toContain('hover:[animation-play-state:paused]!');
    expect(throb.className).toContain('focus-within:[animation-play-state:paused]!');
    expect(throb).not.toHaveAttribute('data-offscreen');

    act(() => observerOf(throb).notify(false));
    expect(throb).toHaveAttribute('data-offscreen');

    act(() => observerOf(throb).notify(true));
    expect(throb).not.toHaveAttribute('data-offscreen');
  });

  it('ROC-335: 화면 밖 멈춤은 구역 재생(한 번만)과 따로라서 구역은 play를 유지한다', () => {
    stubMotionEnvironment({ reduceMotion: false });
    renderInRouter(<BizOnboardingPage />);
    const hero = document.querySelector('section[aria-labelledby="biz-onboarding-title"]')!;
    const chip = document.querySelector('[class~="group/chip"]') as HTMLElement;

    act(() => FakeIntersectionObserver.instances.find((i) => i.target === hero)?.notify(true));
    act(() => observerOf(chip).notify(false));
    act(() => observerOf(chip).notify(true));

    expect(hero).toHaveAttribute('data-motion', 'play');
  });
});
