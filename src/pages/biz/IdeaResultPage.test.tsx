import { fireEvent, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { renderInRouter } from '../../test/renderInRouter';
import {
  MOCK_IDEA_ANALYSIS_ALL_FAILED,
  MOCK_IDEA_ANALYSIS_NO_TREND,
  MOCK_IDEA_ANALYSIS_PARTIAL,
  MOCK_IDEA_ANALYSIS_PRICE_INSUFFICIENT,
  MOCK_IDEA_ANALYSIS_PRICE_UNAVAILABLE,
  MOCK_IDEA_ANALYSIS_RESULT,
  MOCK_IDEA_ANALYSIS_TEMPLATE,
} from './ideaAnalysisMocks';
import type { IdeaAnalysisResult } from './ideaAnalysisTypes';
import { IdeaResultPage, type IdeaResultPageProps } from './IdeaResultPage';

function renderPage(
  result: IdeaAnalysisResult = MOCK_IDEA_ANALYSIS_RESULT,
  props: Partial<IdeaResultPageProps> = {},
) {
  return renderInRouter(
    <IdeaResultPage result={result} onEditInput={vi.fn()} onContinue={vi.fn()} {...props} />,
  );
}

function region(name: string | RegExp) {
  return screen.getByRole('region', { name });
}

/** 섹션 머리의 근거 버튼. 열려 있으면 "근거 접기", 닫혀 있으면 "근거 모두 보기"다. */
function basisButton(section: HTMLElement) {
  return within(section).getByRole('button', { name: /^근거 (모두 보기|접기)$/ });
}

/** 슬라이드(접힌 근거)의 id 목록. 근거 버튼의 aria-controls가 가리킨다. */
function controlledSlides(button: HTMLElement) {
  return (button.getAttribute('aria-controls') ?? '')
    .split(' ')
    .map((id) => document.getElementById(id));
}

describe('ROC-197 SCR-018 아이디어 사전 분석 결과(2026-11-05 새 시안)', () => {
  it('1차 경로의 2단계(분석 결과)를 현재로 보이고, 소개·실행 ID·분류·조회 기간을 머리에 보인다', () => {
    const { container } = renderPage();

    expect(container.querySelector('[data-screen-id="SCR-018"]')).toBeInTheDocument();
    expect(screen.getByRole('listitem', { current: 'step' })).toHaveTextContent('1차 · 분석 결과');
    const head = region('트러플 향을 더한 짜장 봉지라면');
    expect(head).toHaveTextContent('1차 분석 결과 · 외부 관심도');
    expect(head).toHaveTextContent('실행 ID f890e2cc-8bbf-4623-8962-2a8886f14d0d');
    expect(head).toHaveTextContent('식품 > 라면/면류 > 봉지라면');
    expect(head).toHaveTextContent('최근 8주 (09/07~11/01 주 단위)');
    expect(head).not.toHaveTextContent('제외한 말');
  });

  it('종합 해석은 서버 문장과 근거 칩을 보이고, 칩 범례가 있다', () => {
    renderPage();
    const overall = region('종합 해석');

    expect(overall).toHaveTextContent('트러플에 대한 관심은 크나');
    // ROC-320: 근거는 처음에 접혀 있어 섹션의 근거 버튼으로 연다.
    fireEvent.click(basisButton(overall));
    const first = within(overall).getByRole('list', { name: '재료로서 트러플의 높은 관심 근거' });
    expect(
      within(first)
        .getAllByRole('listitem')
        .map((item) => item.textContent),
    ).toEqual([
      '트러플 · 식품 분야 최근 4주 클릭 지수 오름(+25.62%)',
      '트러플 · 식품 안 비중 1위(100.0%, 요소 3개 중)',
      '트러플 · 월 검색 수 1위(28,460회, 요소 3개 중)',
    ]);
    expect(overall).toHaveTextContent('근거 표시좋은 신호유의할 신호참고');
  });

  it('강점·약점·해 볼 것은 개수와 함께 보이고, 근거 없는 가설은 그렇다고 알린다', () => {
    renderPage();

    expect(region('강점 3')).toHaveTextContent('봉지라면은 최근 클릭 지수 상승 신호가 있어');
    const weak = region('약점 2');
    expect(weak).toHaveTextContent('내리는 요소');
    expect(weak).toHaveTextContent('이 상품과 붙은 검색이 없거나 적은 요소');
    const actions = region('해 볼 것 4');
    expect(actions).toHaveTextContent('제안');
    expect(actions).toHaveTextContent('가상 쇼핑몰 확인');
    expect(actions).toHaveTextContent('가설 확인');
    expect(actions).toHaveTextContent('자료 근거 없이 세운 가설이에요.');
  });

  it('강점·약점이 없으면 없다고 알리고 문장을 만들지 않는다', () => {
    renderPage(MOCK_IDEA_ANALYSIS_TEMPLATE);

    expect(region('강점 0')).toHaveTextContent('자료로 말할 수 있는 강점이 없습니다.');
    expect(region('약점 0')).toHaveTextContent('자료에서 짚은 약점이 없습니다.');
  });

  it('요소별 지표 표는 요소마다 서버 값을 그대로 보이고 합친 점수는 없다(AIR-014)', () => {
    renderPage();
    const table = region('요소별 지표');

    const truffle = within(table).getByRole('listitem', { name: '트러플' });
    expect(truffle).toHaveTextContent('재료');
    expect(truffle).toHaveTextContent('↑ +25.6%');
    expect(truffle).toHaveTextContent('100% (가장 큼)');
    expect(truffle).toHaveTextContent('트러플라면값 있는 주 6/8 · 2위');
    expect(truffle).toHaveTextContent('28,460회');
    expect(truffle).toHaveTextContent('30대·40대');
    expect(truffle).toHaveTextContent('이 상품과 붙은 검색 없음·적음');
    const product = within(table).getByRole('listitem', { name: '봉지라면' });
    expect(product).toHaveTextContent('49.07% · 상품 낱말');
    expect(product).toHaveTextContent('— 상품 종류');
    expect(table).toHaveTextContent(
      '트러플짜장조합(재료끼리) · 검색 수만 봄월 검색 180회함께 찾는 검색 있음',
    );
    expect(screen.queryByText(/수요 점수|종합 점수|구매력/)).not.toBeInTheDocument();
  });

  it('요소가 하나뿐이면 순위를 만들지 않고 안내한다', () => {
    renderPage(MOCK_IDEA_ANALYSIS_TEMPLATE);
    const table = region('요소별 지표');

    expect(table).toHaveTextContent('비교할 요소가 하나뿐이라 순위를 표시하지 않습니다.');
    expect(within(table).getByRole('listitem', { name: '떡볶이' })).toHaveTextContent(
      '— 비교할 요소 없음',
    );
  });

  describe('네이버 쇼핑인사이트 조회 결과', () => {
    it('분야별 탭으로 묶고, 키워드마다 따로 추이·성별·연령 비중을 보인다', () => {
      renderPage();
      const section = region('네이버 쇼핑인사이트 조회 결과');

      expect(section).toHaveTextContent('상대 클릭 지수(같은 조회 안 최댓값 100)예요.');
      expect(within(section).getByRole('button', { name: '식품 · 요소 3' })).toHaveAttribute(
        'aria-pressed',
        'true',
      );
      const truffle = within(section).getByRole('region', { name: '트러플' });
      expect(truffle).toHaveTextContent('식품 분야에서 조회');
      expect(truffle).toHaveTextContent('주별 클릭 지수 · 값 있는 주 8/8');
      expect(truffle).toHaveTextContent('09/07 주');
      expect(truffle).toHaveTextContent('10/26 주');
      expect(truffle).toHaveTextContent('65.72 → 82.56');
      expect(truffle).toHaveTextContent('여 35.1%');
      expect(truffle).toHaveTextContent('남 64.9%');
      expect(within(truffle).getByRole('listitem', { name: '30대 33' })).toBeInTheDocument();
      expect(truffle).toHaveTextContent('최근 4주 클릭 지수가 이전 4주보다 25.62% 올랐습니다.');
      expect(within(section).getByRole('region', { name: '짜장' })).toBeInTheDocument();
    });

    it('이 상품과 함께 탭은 합성어 카드를 보이고 성별·연령은 조회하지 않는다고 알린다', () => {
      renderPage();
      const section = region('네이버 쇼핑인사이트 조회 결과');

      fireEvent.click(within(section).getByRole('button', { name: '봉지라면 · 이 상품과 함께 2' }));

      expect(section).toHaveTextContent('성별·연령은 조회하지 않습니다.');
      const compound = within(section).getByRole('region', { name: '짜장라면' });
      expect(compound).toHaveTextContent('봉지라면 분야 · 짜장 + 봉지라면');
      expect(compound).toHaveTextContent('확인한 형태: 짜장라면, 짜장');
      expect(compound).not.toHaveTextContent('성별 클릭 비중');
      // 이 탭의 카드는 요소 탭의 카드가 아니다.
      expect(within(section).queryByRole('region', { name: '트러플' })).not.toBeInTheDocument();
    });

    it('값이 없는 합성어와 값이 적은 합성어는 수치를 만들지 않고 이유를 알린다(AC-04)', () => {
      renderPage(MOCK_IDEA_ANALYSIS_PARTIAL);
      const section = region('네이버 쇼핑인사이트 조회 결과');
      fireEvent.click(within(section).getByRole('button', { name: /이 상품과 함께 2/ }));

      const empty = within(section).getByRole('region', { name: '꿀감자칩' });
      expect(empty).toHaveTextContent('값 없음');
      expect(empty).toHaveTextContent('수요가 없다는 뜻은 아니에요');
      expect(empty).toHaveTextContent('후보(그대로 붙인 형태 먼저): 꿀감자칩, 꿀');
      expect(empty).not.toHaveTextContent(/조회 실패/);
      expect(within(empty).queryByRole('button')).not.toBeInTheDocument();

      const few = within(section).getByRole('region', { name: '버터감자칩' });
      expect(few).toHaveTextContent('판단 안 함');
      expect(few).toHaveTextContent('클릭이 적어요 · 8주 중 2주만 값이 있어');
      expect(few).toHaveTextContent('값이 있는 주가 적어 오르내림을 판단하지 않았습니다.');
    });

    it('조회에 실패한 요소는 0이나 임의 수치 없이 안내만 보이고 다시 조회 버튼은 없다', () => {
      renderPage(MOCK_IDEA_ANALYSIS_ALL_FAILED);
      const section = region('네이버 쇼핑인사이트 조회 결과');

      const failed = within(section).getByRole('region', { name: '트러플' });
      expect(failed).toHaveTextContent('조회 실패');
      expect(failed).toHaveTextContent('수치를 만들지 않았어요.');
      expect(failed).not.toHaveTextContent(/\d/);
      expect(within(section).queryByRole('button', { name: /다시 조회/ })).not.toBeInTheDocument();
    });
  });

  it('문장이 서버 문장 틀(template)이면 같은 자료라고 알리고, 모두 실패하면 AI 해석 없이 보인다고 알린다', () => {
    const { unmount } = renderPage(MOCK_IDEA_ANALYSIS_TEMPLATE);
    expect(
      screen.getByText(
        'AI 해석 문장이 검사를 통과하지 못해 정해진 문장으로 보여 드려요. 수치와 근거는 같은 자료예요.',
      ),
    ).toBeInTheDocument();
    unmount();

    renderPage(MOCK_IDEA_ANALYSIS_ALL_FAILED);
    expect(screen.getByText(/조회된 요소가 없어 AI 해석 없이/)).toBeInTheDocument();
    expect(region('종합 해석')).toHaveTextContent('트렌드 조회 불가: 다시 시도해 주세요.');
  });

  it('조회할 요소가 없어 trend가 없으면 외부 관심도 영역 없이 분류·가격 참고만 보인다', () => {
    renderPage(MOCK_IDEA_ANALYSIS_NO_TREND);

    expect(screen.getByText(/조회할 요소를 찾지 못해 외부 관심도/)).toBeInTheDocument();
    expect(screen.queryByRole('region', { name: '종합 해석' })).not.toBeInTheDocument();
    expect(region('카테고리 가격 참고')).toHaveTextContent('803원');
    // 보여 줄 서버 한계·출처가 없으면 내용 없는 "이 결과를 읽을 때"를 만들지 않는다(ROC-251).
    expect(screen.queryByText('이 결과를 읽을 때')).not.toBeInTheDocument();
  });

  describe('카테고리 가격 참고', () => {
    it('중앙값·25~75% 구간·비교 상품·기준·계산 시점을 보이고 참고용임을 알린다', () => {
      renderPage();
      const price = region('카테고리 가격 참고');

      expect(price).toHaveTextContent('봉지라면 · 100g당 중앙값');
      expect(price).toHaveTextContent('803원');
      expect(price).toHaveTextContent('25% 658원');
      expect(price).toHaveTextContent('75% 909원');
      expect(price).toHaveTextContent('비교 상품28개');
      expect(price).toHaveTextContent('비교 기준100g당');
      expect(price).toHaveTextContent('계산 시점11/03');
      expect(price).toHaveTextContent('참고용이며, 테스트 가격은 다음 단계에서 기업이 정합니다.');
      expect(screen.queryByRole('textbox')).not.toBeInTheDocument();
    });

    it('표본이 부족하면 산출 불가와 직접 정하라는 안내를 보인다(FR-007)', () => {
      renderPage(MOCK_IDEA_ANALYSIS_PRICE_INSUFFICIENT);
      const price = region('카테고리 가격 참고');

      expect(price).toHaveTextContent('산출 불가');
      expect(price).toHaveTextContent('3개뿐이라 가격 참고를 계산할 수 없어요');
      expect(price).toHaveTextContent('기업이 직접 정해 주세요');
      expect(price).not.toHaveTextContent('803');
    });

    it('가격 통계를 받지 못했으면 불러오지 못했다고 알린다', () => {
      renderPage(MOCK_IDEA_ANALYSIS_PRICE_UNAVAILABLE);
      const price = region('카테고리 가격 참고');
      expect(price).toHaveTextContent('가격 참고를 불러오지 못했어요.');
      // 가격이 없는데 "진열된 상품의 가격입니다" 설명을 보이지 않는다.
      expect(price).not.toHaveTextContent('진열된 같은 세부 카테고리 기존 상품의 가격입니다');
    });
  });

  it('이 결과를 읽을 때는 접혀 있고 서버가 준 한계와 출처를 보이며 연령 구간 안내 문장은 없다(ROC-251)', () => {
    renderPage();
    const note = screen.getByText('이 결과를 읽을 때').closest('details');

    expect(note).not.toHaveAttribute('open');
    expect(note).toHaveTextContent(
      '클릭 지수는 네이버 쇼핑인사이트 클릭의 상대값이며 실제 판매량이 아닙니다.',
    );
    expect(note).toHaveTextContent('출처: 네이버 쇼핑인사이트 · 네이버 검색광고');
    // 2026-11-09 팀 결정(FR-012): 연령 구간이 서비스 연령대와 다를 수 있다는 안내는 쓰지 않는다.
    expect(note).not.toHaveTextContent('서비스의 소비자 연령대와 다를 수 있어요');
    expect(note).not.toHaveTextContent('네이버 쇼핑인사이트의 구간');
  });

  it('입력 수정과 상품 작성 진행 버튼을 알린다', () => {
    const onEditInput = vi.fn();
    const onContinue = vi.fn();
    renderPage(MOCK_IDEA_ANALYSIS_RESULT, { onEditInput, onContinue });

    fireEvent.click(screen.getByRole('button', { name: '입력 수정' }));
    expect(onEditInput).toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: '이 정보로 상품 페이지 만들기' }));
    expect(onContinue).toHaveBeenCalled();
  });
});

describe('ROC-320 SCR-018 해석 영역 근거 접기·펼치기', () => {
  // TC 시나리오 없음: ROC-320 — 종합 해석과 강점·약점·해 볼 것의 근거를 섹션마다 버튼 하나로 접고 펼 수 있다.
  it('근거는 처음에 접혀 있고, 종합 해석과 강점·약점·해 볼 것에 근거 버튼이 하나씩 있다', () => {
    renderPage();

    const overall = region('종합 해석');
    const group = region('강점 · 약점 · 해 볼 것');
    for (const section of [overall, group]) {
      expect(basisButton(section)).toHaveTextContent('근거 모두 보기');
      expect(basisButton(section)).toHaveAttribute('aria-expanded', 'false');
    }
    // 항목마다 따로 있던 토글과 일괄 버튼은 없다.
    expect(screen.queryByRole('button', { name: /출처/ })).not.toBeInTheDocument();
    expect(screen.getAllByRole('button', { name: /^근거/ })).toHaveLength(2);
    // 접힌 근거 칩 목록은 화면 읽기 프로그램에서 숨겨진다.
    expect(screen.queryAllByRole('list', { name: /근거$/ })).toHaveLength(0);
    // 근거 없는 가설 안내도 접힌 칸 안에 있다.
    expect(
      screen.getByText('자료 근거 없이 세운 가설이에요.').closest('[aria-hidden]'),
    ).toHaveAttribute('aria-hidden', 'true');
  });

  it('종합 해석의 근거 버튼은 그 섹션의 근거와 범례만 펴고 다시 누르면 접는다', () => {
    renderPage();
    const overall = region('종합 해석');
    const button = basisButton(overall);

    fireEvent.click(button);

    expect(button).toHaveAttribute('aria-expanded', 'true');
    expect(button).toHaveTextContent('근거 접기');
    expect(within(overall).getAllByRole('list', { name: /근거$/ })).toHaveLength(3);
    // 강점·약점·해 볼 것의 근거는 그대로 접혀 있다.
    expect(basisButton(region('강점 · 약점 · 해 볼 것'))).toHaveAttribute('aria-expanded', 'false');
    expect(screen.getAllByRole('list', { name: /근거$/ })).toHaveLength(3);

    fireEvent.click(button);

    expect(button).toHaveAttribute('aria-expanded', 'false');
    expect(button).toHaveTextContent('근거 모두 보기');
    expect(screen.queryAllByRole('list', { name: /근거$/ })).toHaveLength(0);
  });

  it('강점·약점·해 볼 것의 근거 버튼은 세 칸의 근거와 가설 안내를 함께 편다', () => {
    renderPage();
    const group = region('강점 · 약점 · 해 볼 것');

    fireEvent.click(basisButton(group));

    // 강점 3 + 약점 2 + 해 볼 것 중 근거 있는 3
    expect(within(group).getAllByRole('list', { name: '근거' })).toHaveLength(8);
    expect(
      screen.getByText('자료 근거 없이 세운 가설이에요.').closest('[aria-hidden]'),
    ).toHaveAttribute('aria-hidden', 'false');
    // 범례는 종합 해석에만 있어 이 섹션을 펴도 나오지 않는다.
    expect(group).not.toHaveTextContent('근거 표시');
    // 종합 해석은 접힌 채다.
    expect(basisButton(region('종합 해석'))).toHaveAttribute('aria-expanded', 'false');
  });

  it('근거 버튼은 aria-controls로 펴고 접는 칸을 가리키고, 키보드(Enter·Space)로 누를 수 있다', async () => {
    const user = userEvent.setup();
    renderPage();
    const button = basisButton(region('강점 · 약점 · 해 볼 것'));

    // 근거가 있는 항목 8 + 가설 안내 1(범례는 종합 해석에만 있다)
    const slides = controlledSlides(button);
    expect(slides).toHaveLength(9);
    for (const slide of slides) expect(slide).toBeInTheDocument();

    button.focus();
    expect(button).toHaveFocus();
    await user.keyboard('{Enter}');
    expect(button).toHaveAttribute('aria-expanded', 'true');
    for (const slide of controlledSlides(button))
      expect(slide).toHaveAttribute('aria-hidden', 'false');
    await user.keyboard(' ');
    expect(button).toHaveAttribute('aria-expanded', 'false');
    for (const slide of controlledSlides(button))
      expect(slide).toHaveAttribute('aria-hidden', 'true');
  });

  it('범례(근거 표시 · 좋은 신호 · 유의할 신호 · 참고)는 종합 해석에만 한 번 있고 근거를 펴면 보인다', () => {
    renderPage();
    const overall = region('종합 해석');

    expect(screen.getAllByText('근거 표시')).toHaveLength(1);
    expect(overall).toHaveTextContent('근거 표시좋은 신호유의할 신호참고');
    expect(screen.getByText('근거 표시').closest('[aria-hidden]')).toHaveAttribute(
      'aria-hidden',
      'true',
    );

    fireEvent.click(basisButton(overall));

    expect(screen.getByText('근거 표시').closest('[aria-hidden]')).toHaveAttribute(
      'aria-hidden',
      'false',
    );
    expect(region('강점 · 약점 · 해 볼 것')).not.toHaveTextContent('근거 표시');
  });

  it('섹션 머리에 번호가 있다(종합 해석 1 · 강점·약점·해 볼 것 2 · 요소별 지표 3 · 네이버 4 · 가격 5)', () => {
    renderPage();

    const numbers = [
      ['종합 해석', '1'],
      ['강점 · 약점 · 해 볼 것', '2'],
      ['요소별 지표', '3'],
      ['네이버 쇼핑인사이트 조회 결과', '4'],
      ['카테고리 가격 참고', '5'],
    ] as const;
    for (const [name, number] of numbers) {
      const heading = within(region(name)).getByRole('heading', { level: 2, name });
      expect(heading.parentElement?.parentElement?.previousElementSibling).toHaveTextContent(
        number,
      );
    }
  });

  it('조회할 요소가 없어 해석·지표·네이버가 없으면 가격 섹션에도 번호를 붙이지 않는다', () => {
    renderPage(MOCK_IDEA_ANALYSIS_NO_TREND);

    const heading = within(region('카테고리 가격 참고')).getByRole('heading', { level: 2 });
    expect(heading.parentElement?.parentElement?.previousElementSibling).toBeNull();
  });

  it('근거 칩도 가설 안내도 없으면 근거 버튼과 범례를 보이지 않는다', () => {
    const result = structuredClone(MOCK_IDEA_ANALYSIS_TEMPLATE);
    for (const insight of result.trend?.interpretation.insights ?? []) insight.basis = [];
    renderPage(result);

    expect(screen.queryByRole('button', { name: /^근거/ })).not.toBeInTheDocument();
    expect(screen.queryByText('근거 표시')).not.toBeInTheDocument();
  });

  describe('해 볼 것 칸 스크롤', () => {
    function mockScrollSize(scrollHeight: number, clientHeight: number) {
      vi.spyOn(HTMLElement.prototype, 'scrollHeight', 'get').mockReturnValue(scrollHeight);
      vi.spyOn(HTMLElement.prototype, 'clientHeight', 'get').mockReturnValue(clientHeight);
    }

    afterEach(() => {
      vi.restoreAllMocks();
    });

    it('칸 높이를 넘으면 제목 옆에 "스크롤해서 더 보기 ↓"를 보이고 스크롤 영역에 키보드로 닿을 수 있다', () => {
      mockScrollSize(600, 300);
      renderPage();

      const actions = region('해 볼 것 4');
      expect(actions).toHaveTextContent('스크롤해서 더 보기 ↓');
      const scrollArea = within(actions).getByRole('group', { name: '해 볼 것 목록' });
      expect(scrollArea).toHaveAttribute('tabindex', '0');
      // 강점·약점 칸은 스크롤 영역이 아니다.
      expect(region('강점 3')).not.toHaveTextContent('스크롤해서 더 보기');
      expect(within(region('강점 3')).queryByRole('group')).not.toBeInTheDocument();
    });

    it('넘치지 않으면 안내를 보이지 않고 스크롤 영역을 탭 순서에 넣지 않는다', () => {
      mockScrollSize(300, 300);
      renderPage();

      const actions = region('해 볼 것 4');
      expect(actions).not.toHaveTextContent('스크롤해서 더 보기');
      expect(within(actions).getByRole('group', { name: '해 볼 것 목록' })).not.toHaveAttribute(
        'tabindex',
      );
    });
  });
});
