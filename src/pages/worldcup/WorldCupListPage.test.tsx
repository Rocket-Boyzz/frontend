import { fireEvent, screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import type { WorldCupCoverProduct, WorldCupListItem } from '../../api/worldCups';
import { renderInRouter } from '../../test/renderInRouter';
import { WorldCupListPage } from './WorldCupListPage';

/*
 * TC 시나리오 없음: ROC-324 — 소비자 월드컵 목록 카드는 대표 상품 이미지 2개를 서버가 정한 왼쪽·오른쪽 순서로 VS와 함께 보이고,
 * 대표 이미지가 없거나 모자란 칸은 자리표시로 그려 목록이 깨지지 않는다(브랜드·회사명·상품 유형은 보이지 않는다, BR-003).
 */

function cover(id: string, name: string, imageUrl = `https://cdn.test/${id}.png`) {
  return { id, name, imageUrl } satisfies WorldCupCoverProduct;
}

function worldCup(
  id: string,
  title: string,
  coverProducts: WorldCupListItem['coverProducts'],
): WorldCupListItem {
  return { id, title, description: `${title} 소개`, roundSize: 8, coverProducts };
}

const LEFT = cover('p1', '떡갈비 냉동 김밥');
const RIGHT = cover('p2', '참치마요 컵밥');

/** 제목으로 카드(li)를 찾는다. */
function cardOf(title: string) {
  const card = screen.getByRole('heading', { level: 2, name: title }).closest('li');
  if (!card) throw new Error('카드를 찾지 못했습니다.');
  return card;
}

function isBefore(first: Node, second: Node) {
  return Boolean(first.compareDocumentPosition(second) & Node.DOCUMENT_POSITION_FOLLOWING);
}

describe('상품 월드컵 목록 카드 대표 상품(ROC-324)', () => {
  it('ROC-324: 대표 상품 이미지 2개를 서버 배열 순서(왼쪽·오른쪽) 그대로 VS와 함께 보인다. alt는 상품명이다', () => {
    renderInRouter(<WorldCupListPage worldCups={[worldCup('w1', '첫 월드컵', [RIGHT, LEFT])]} />);

    const card = cardOf('첫 월드컵');
    const [first, second] = within(card).getAllByRole('img');
    expect([first.getAttribute('alt'), second.getAttribute('alt')]).toEqual([
      RIGHT.name,
      LEFT.name,
    ]);
    expect([first.getAttribute('src'), second.getAttribute('src')]).toEqual([
      RIGHT.imageUrl,
      LEFT.imageUrl,
    ]);
    // 이미지 · VS · 이미지 순서로 나란히 있다.
    const vs = within(card).getByText('VS');
    expect(isBefore(first, vs)).toBe(true);
    expect(isBefore(vs, second)).toBe(true);
  });

  it('ROC-324: 월드컵마다 자기 대표 상품과 VS를 보인다', () => {
    renderInRouter(
      <WorldCupListPage
        worldCups={[
          worldCup('w1', '첫 월드컵', [LEFT, RIGHT]),
          worldCup('w2', '둘째 월드컵', [cover('p3', '불향 마라 비빔면'), cover('p4', '얼큰라면')]),
        ]}
      />,
    );

    expect(
      within(cardOf('둘째 월드컵'))
        .getAllByRole('img')
        .map((image) => image.getAttribute('alt')),
    ).toEqual(['불향 마라 비빔면', '얼큰라면']);
    expect(screen.getAllByText('VS')).toHaveLength(2);
  });

  it('ROC-324: 한쪽 imageUrl이 비면 그 칸만 자리표시(상품명을 읽어 준다)이고 VS와 참여하기는 그대로다', () => {
    renderInRouter(
      <WorldCupListPage
        worldCups={[worldCup('w1', '첫 월드컵', [cover('p1', LEFT.name, ''), RIGHT])]}
      />,
    );

    const card = cardOf('첫 월드컵');
    // 읽는 순서(왼쪽·오른쪽)는 그대로다. 그림이 없는 칸은 상품명을 읽어 주는 자리표시, 있는 칸은 이미지다.
    expect(
      within(card)
        .getAllByRole('img')
        .map((image) => image.getAttribute('aria-label') ?? image.getAttribute('alt')),
    ).toEqual([LEFT.name, RIGHT.name]);
    expect(card.querySelectorAll('img')).toHaveLength(1);
    expect(within(card).getByText('VS')).toBeInTheDocument();
    expect(within(card).getByRole('link', { name: '첫 월드컵 참여하기' })).toBeInTheDocument();
  });

  it('ROC-324: 대표 상품이 1개뿐이면 나머지 칸은 읽을 내용이 없는 장식 자리표시이고 월드컵은 목록에서 숨지 않는다', () => {
    renderInRouter(<WorldCupListPage worldCups={[worldCup('w1', '첫 월드컵', [LEFT])]} />);

    const card = cardOf('첫 월드컵');
    expect(within(card).getAllByRole('img')).toHaveLength(1);
    expect(within(card).getByRole('img', { name: LEFT.name })).toBeInTheDocument();
    expect(within(card).getByText('VS')).toBeInTheDocument();
    expect(within(card).getByRole('link', { name: '첫 월드컵 참여하기' })).toBeInTheDocument();
  });

  it.each([
    ['빈 배열', [] as WorldCupListItem['coverProducts']],
    ['두 칸 모두 깨짐', [null, null]],
  ])(
    'ROC-324: 대표 상품이 %s이면 두 칸 모두 자리표시로 그린다(이미지 없음, VS와 참여하기는 유지)',
    (_, coverProducts) => {
      renderInRouter(<WorldCupListPage worldCups={[worldCup('w1', '첫 월드컵', coverProducts)]} />);

      const card = cardOf('첫 월드컵');
      expect(within(card).queryByRole('img')).not.toBeInTheDocument();
      expect(within(card).getByText('VS')).toBeInTheDocument();
      expect(within(card).getByRole('link', { name: '첫 월드컵 참여하기' })).toBeInTheDocument();
    },
  );

  it('ROC-324: coverProducts 필드가 아예 없는 응답 모양(배포 시차)도 깨지지 않고 자리표시로 그린다', () => {
    const withoutCover = { id: 'w1', title: '첫 월드컵', description: '', roundSize: 8 };
    renderInRouter(<WorldCupListPage worldCups={[withoutCover as unknown as WorldCupListItem]} />);

    const card = cardOf('첫 월드컵');
    expect(within(card).queryByRole('img')).not.toBeInTheDocument();
    expect(within(card).getByText('VS')).toBeInTheDocument();
  });

  it('ROC-324: 이미지를 불러오지 못해도 그 칸이 자리표시로 바뀌어 상품명을 읽어 준다(다른 이미지로 채우지 않는다)', () => {
    renderInRouter(<WorldCupListPage worldCups={[worldCup('w1', '첫 월드컵', [LEFT, RIGHT])]} />);

    const card = cardOf('첫 월드컵');
    fireEvent.error(card.querySelectorAll('img')[0]);

    expect(card.querySelectorAll('img')).toHaveLength(1);
    expect(
      within(card)
        .getAllByRole('img')
        .map((image) => image.getAttribute('aria-label') ?? image.getAttribute('alt')),
    ).toEqual([LEFT.name, RIGHT.name]);
  });

  it('ROC-324: 카드에는 월드컵 제목·소개·대표 상품 이름 외에 브랜드·회사명·상품 유형이 보이지 않는다', () => {
    renderInRouter(<WorldCupListPage worldCups={[worldCup('w1', '첫 월드컵', [LEFT, RIGHT])]} />);

    expect(cardOf('첫 월드컵').textContent).not.toMatch(/브랜드|회사|테스트 상품|기존 상품/);
  });

  it('ROC-324: 불러오는 중·빈 결과·오류 상태는 그대로다', () => {
    const loading = renderInRouter(<WorldCupListPage isLoading />);
    expect(screen.getByRole('status')).toHaveTextContent('월드컵 목록을 불러오는 중');
    expect(screen.queryByRole('img')).not.toBeInTheDocument();
    loading.unmount();

    const empty = renderInRouter(<WorldCupListPage worldCups={[]} />);
    expect(screen.getByText('지금 참여할 수 있는 월드컵이 없어요.')).toBeInTheDocument();
    empty.unmount();

    renderInRouter(<WorldCupListPage error={{ message: '실패' }} />);
    expect(screen.getByRole('alert')).toHaveTextContent('월드컵을 불러오지 못했어요');
  });
});
