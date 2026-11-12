import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { renderInRouter } from '../../test/renderInRouter';
import { CategorySheet } from './CategorySheet';
import { ConsumerHeader } from './ConsumerHeader';
import { MobileSearchSheet } from './MobileSearchSheet';
import { SHOP_CATEGORY_MOCKS } from '../../pages/shop/categoryMocks';
import { useCloseAtDesktopWidth } from './useCloseAtDesktopWidth';

type Listener = (event: { matches: boolean }) => void;

/** 창 너비가 바뀌는 상황을 흉내 낸다. jsdom에는 matchMedia가 없다. */
function stubMatchMedia(initialMatches = false) {
  const listeners = new Set<Listener>();
  const queries: string[] = [];
  const stub = (query: string) => {
    queries.push(query);
    return {
      matches: initialMatches,
      media: query,
      addEventListener: (_type: string, listener: Listener) => listeners.add(listener),
      removeEventListener: (_type: string, listener: Listener) => listeners.delete(listener),
    };
  };
  vi.stubGlobal('matchMedia', stub);
  return {
    queries,
    listenerCount: () => listeners.size,
    resize: (matches: boolean) => act(() => listeners.forEach((listener) => listener({ matches }))),
  };
}

afterEach(() => {
  vi.unstubAllGlobals();
});

function Probe({ onClose }: { onClose: () => void }) {
  useCloseAtDesktopWidth(onClose);
  return null;
}

describe('useCloseAtDesktopWidth 모바일 전체 화면은 데스크톱 너비(1280px)가 되면 닫는다 (ROC-35)', () => {
  it('ROC-35: 1280px 이상이 되면 닫기를 요청하고, 그보다 좁아지면 요청하지 않는다', () => {
    const media = stubMatchMedia();
    const onClose = vi.fn();
    render(<Probe onClose={onClose} />);

    expect(media.queries).toEqual(['(min-width: 80rem)']);
    media.resize(false);
    expect(onClose).not.toHaveBeenCalled();
    media.resize(true);
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('ROC-35: 이미 데스크톱 너비에서 열렸다면 바로 닫기를 요청한다', () => {
    stubMatchMedia(true);
    const onClose = vi.fn();

    render(<Probe onClose={onClose} />);

    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('ROC-35: 사라지면 창 너비 감시를 해제한다', () => {
    const media = stubMatchMedia();
    const { unmount } = render(<Probe onClose={() => {}} />);
    expect(media.listenerCount()).toBe(1);

    unmount();

    expect(media.listenerCount()).toBe(0);
  });

  it('ROC-35: matchMedia가 없는 환경에서도 오류 없이 그린다', () => {
    expect(() => render(<Probe onClose={() => {}} />)).not.toThrow();
  });

  it('ROC-35: 모바일 검색 화면이 열린 채 창이 넓어지면 닫힌다(스크롤 잠금·inert가 남지 않는다)', () => {
    const media = stubMatchMedia();
    const onClose = vi.fn();
    renderInRouter(<MobileSearchSheet onSubmit={() => {}} onClose={onClose} />);

    media.resize(true);

    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('ROC-35: 카테고리 전체 화면도 창이 넓어지면 닫힌다', () => {
    const media = stubMatchMedia();
    const onClose = vi.fn();
    renderInRouter(<CategorySheet categories={SHOP_CATEGORY_MOCKS.items} onClose={onClose} />);

    media.resize(true);

    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('ROC-35: 헤더의 모바일 검색 화면은 창이 넓어지면 사라진다', async () => {
    const media = stubMatchMedia();
    renderInRouter(<ConsumerHeader />);
    fireEvent.click(screen.getByRole('button', { name: '상품 검색' }));
    expect(screen.getByRole('dialog')).toBeInTheDocument();

    media.resize(true);

    // 퇴장 애니메이션(150ms, ROC-277)이 끝난 뒤에 빠진다. 이 stub은 동작 줄이기 설정이 아니라고 답한다.
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
  });
});
