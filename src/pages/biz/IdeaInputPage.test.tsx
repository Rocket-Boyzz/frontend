import { fireEvent, screen, within } from '@testing-library/react';
import { type ReactElement, useState } from 'react';
import { MemoryRouter } from 'react-router';
import { describe, expect, it, vi } from 'vitest';
import { renderInRouter } from '../../test/renderInRouter';
import { IdeaInputPage, type IdeaInputPageProps } from './IdeaInputPage';

const WAITING = { category: 'waiting', price: 'waiting', trend: 'waiting' } as const;

function ControlledPage(props: Partial<IdeaInputPageProps>) {
  const [oneLiner, setOneLiner] = useState(props.oneLiner ?? '');
  return (
    <IdeaInputPage
      analysis={{ status: 'idle' }}
      onStart={vi.fn()}
      onSaveDraft={vi.fn()}
      {...props}
      oneLiner={oneLiner}
      onOneLinerChange={setOneLiner}
    />
  );
}

function renderPage(props: Partial<IdeaInputPageProps> = {}) {
  return renderInRouter(<ControlledPage {...props} />);
}

function agentRow(name: string) {
  return screen.getByRole('listitem', { name });
}

describe('ROC-41 SCR-017 아이디어 사전 분석 입력', () => {
  it('1차 시작 방식과 1단계(아이디어 입력)를 현재로 표시하고, 바로 만들기 탭을 누르면 알린다', () => {
    const onRouteChange = vi.fn();
    const { container } = renderPage({ onRouteChange });

    expect(container.querySelector('[data-screen-id="SCR-017"]')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: '1차 · 아이디어 사전 분석' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    expect(screen.getByRole('listitem', { current: 'step' })).toHaveTextContent(
      '1차 · 아이디어 입력',
    );
    fireEvent.click(screen.getByRole('button', { name: '2차 · 상품 페이지 바로 만들기' }));
    expect(onRouteChange).toHaveBeenCalledWith('direct');
  });

  it('원가·가격·용량은 받지 않고 한 줄 소개 하나만 받는다', () => {
    renderPage();
    const form = screen.getByRole('form', { name: '아이디어 입력' });
    expect(within(form).getAllByRole('textbox')).toHaveLength(1);
    expect(within(form).getByLabelText(/상품 한 줄 소개/)).toBeRequired();
    expect(
      screen.getByText('원가·판매 가격·용량은 이 단계에서 받지 않아요. 다음 단계에서 직접 정해요.'),
    ).toBeInTheDocument();
  });

  it('ROC-343: 한 줄 소개 입력칸 바로 아래에 분석 가능한 5개 분류 범위를 안내한다', () => {
    renderPage();
    const notice = screen.getByRole('group', {
      name: '지금은 아래 5개 분류의 식품만 분석할 수 있어요',
    });
    expect(
      within(notice)
        .getAllByRole('listitem')
        .map((item) => item.textContent),
    ).toEqual(['냉동/간편조리식품', '스낵/과자', '라면/면류', '밀키트', '아이스크림/빙수']);
    expect(notice).toHaveTextContent(
      '음료·과일·생활용품처럼 이 밖의 상품은 아직 분석할 수 없어요.',
    );

    // 입력칸 → 범위 안내 → 원가·가격·용량 안내 순서(Figma 992:9169)
    const field = screen.getByLabelText(/상품 한 줄 소개/);
    const note = screen.getByText(
      '원가·판매 가격·용량은 이 단계에서 받지 않아요. 다음 단계에서 직접 정해요.',
    );
    expect(field.compareDocumentPosition(notice) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(notice.compareDocumentPosition(note) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });

  it('ROC-343: 분석 중·소개 누락 상태에도 같은 범위 안내가 보인다', () => {
    const { unmount } = renderPage({
      oneLiner: '매콤 닭가슴살 컵밥',
      analysis: { status: 'running', agents: WAITING },
    });
    expect(screen.getByRole('group', { name: /5개 분류의 식품만/ })).toBeInTheDocument();
    unmount();

    renderPage({ initialHasSubmitAttempt: true });
    expect(screen.getByRole('group', { name: /5개 분류의 식품만/ })).toBeInTheDocument();
  });

  it('한 줄 소개가 비면 분석을 시작하지 않고 보완 안내를 보인다(FR-005·AC-01)', () => {
    const onStart = vi.fn();
    renderPage({ onStart, oneLiner: '   ' });

    fireEvent.click(screen.getByRole('button', { name: '1차 분석 시작' }));

    expect(onStart).not.toHaveBeenCalled();
    const field = screen.getByLabelText(/상품 한 줄 소개/);
    expect(field).toHaveAccessibleDescription(/한 줄 소개를 입력해야 분석을 시작할 수 있어요/);
    expect(field).toHaveFocus();

    fireEvent.change(field, { target: { value: '매콤 닭가슴살 컵밥' } });
    expect(field).not.toHaveAccessibleDescription(/입력해야/);
    fireEvent.click(screen.getByRole('button', { name: '1차 분석 시작' }));
    expect(onStart).toHaveBeenCalledWith('매콤 닭가슴살 컵밥');
  });

  it('분석 전에는 확인할 것 세 가지를 대기로 보인다', () => {
    renderPage();
    for (const name of ['카테고리 분류', '가격 참고 정보', '키워드 트렌드']) {
      expect(agentRow(name)).toHaveTextContent('대기');
    }
    // ROC-179: 가격 참고는 중앙값·25~75% 구간 기준(ADR-035, Figma 171:2948).
    expect(agentRow('가격 참고 정보')).toHaveTextContent(
      '같은 소분류 상품의 중앙값·25~75% 구간(서버 계산)',
    );
  });

  it('분석 중에는 시작 버튼을 막고 단계별 진행을 보이며 실행 ID는 보이지 않는다(ROC-313)', () => {
    renderPage({
      oneLiner: '매콤 닭가슴살 컵밥',
      analysis: {
        status: 'running',
        agents: { category: 'done', price: 'running', trend: 'waiting' },
      },
    });

    expect(screen.getByRole('button', { name: '분석 중…' })).toHaveAttribute(
      'aria-disabled',
      'true',
    );
    expect(agentRow('카테고리 분류')).toHaveTextContent('완료');
    expect(agentRow('가격 참고 정보')).toHaveTextContent('진행 중');
    expect(agentRow('키워드 트렌드')).toHaveTextContent('대기');
    expect(screen.getByText('보통 20초 안에 끝나요')).toBeInTheDocument();
    expect(screen.queryByText(/실행 ID/)).not.toBeInTheDocument();
  });

  // TC 시나리오 없음: ROC-273 — 1차 분석 진행·오류를 늘 있는 알림 영역으로 알리고, 분석 중에도 시작 버튼에 포커스가 남는다(WCAG 2.4.3·4.1.3)
  it('ROC-273: 알림 영역은 분석 전에도 비어 있는 채로 있고, 진행·오류에 따라 문구가 바뀐다', () => {
    const { rerender: rerenderBare } = renderInRouter(
      <IdeaInputPage
        oneLiner="매콤 닭가슴살 컵밥"
        onOneLinerChange={vi.fn()}
        onStart={vi.fn()}
        onSaveDraft={vi.fn()}
        analysis={{ status: 'idle' }}
      />,
    );
    // rerender는 라우터 바깥을 바꾸므로 다시 감싸서 부른다.
    const rerender = (ui: ReactElement) => rerenderBare(<MemoryRouter>{ui}</MemoryRouter>);
    const status = screen.getByRole('status');
    expect(status).toBeEmptyDOMElement();

    const props = {
      oneLiner: '매콤 닭가슴살 컵밥',
      onOneLinerChange: vi.fn(),
      onStart: vi.fn(),
      onSaveDraft: vi.fn(),
    };
    rerender(
      <IdeaInputPage
        {...props}
        analysis={{
          status: 'running',
          agents: { category: 'done', price: 'running', trend: 'waiting' },
        }}
      />,
    );
    expect(screen.getByRole('status')).toBe(status);
    expect(status).toHaveTextContent('1차 분석 진행 중 · 3개 중 1개 끝남');

    rerender(
      <IdeaInputPage
        {...props}
        analysis={{
          status: 'failed',
          error: { code: 'CATEGORY_UNMAPPED', message: '분류 불가' },
          agents: { category: 'error', price: 'skipped', trend: 'skipped' },
        }}
      />,
    );
    expect(status).toHaveTextContent('1차 분석 오류: 카테고리 분류');
  });

  it('ROC-273: 분석 시작을 누른 뒤에도 포커스가 시작 버튼에 남고 다시 눌러도 시작하지 않는다', () => {
    const onStart = vi.fn();
    const props = {
      oneLiner: '매콤 닭가슴살 컵밥',
      onOneLinerChange: vi.fn(),
      onStart,
      onSaveDraft: vi.fn(),
    };
    const { rerender: rerenderBare } = renderInRouter(
      <IdeaInputPage {...props} analysis={{ status: 'idle' }} />,
    );
    const rerender = (ui: ReactElement) => rerenderBare(<MemoryRouter>{ui}</MemoryRouter>);
    const start = screen.getByRole('button', { name: /1차 분석 시작/ });
    start.focus();
    fireEvent.click(start);
    expect(onStart).toHaveBeenCalledTimes(1);

    rerender(
      <IdeaInputPage
        {...props}
        analysis={{
          status: 'running',
          agents: { category: 'running', price: 'waiting', trend: 'waiting' },
        }}
      />,
    );
    const running = screen.getByRole('button', { name: '분석 중…' });
    expect(running).toBe(start);
    expect(running).toHaveFocus();
    fireEvent.click(running);
    expect(onStart).toHaveBeenCalledTimes(1);
  });

  // TC 시나리오 없음: ROC-273 — 보이는 모양(모바일 시작이 위)은 그대로 두고 DOM(포커스) 순서는 데스크톱 보이는 순서(임시 저장 → 시작)다
  it('ROC-273: 버튼 DOM 순서는 데스크톱 보이는 순서(임시 저장 → 시작)이고 모바일은 CSS로 거꾸로 쌓는다', () => {
    renderPage({ oneLiner: '매콤 닭가슴살 컵밥' });

    const draft = screen.getByRole('button', { name: '임시 저장' });
    const start = screen.getByRole('button', { name: /1차 분석 시작/ });
    expect(draft.compareDocumentPosition(start) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(draft.parentElement).toHaveClass('flex-col-reverse', 'xl:flex-row');
  });

  it('분류할 수 없으면 오류를 알리고 다시 시도할 수 있다(임의 분류를 만들지 않음)', () => {
    const onStart = vi.fn();
    renderPage({
      onStart,
      oneLiner: '매콤 닭가슴살 컵밥',
      analysis: {
        status: 'failed',
        error: { code: 'CATEGORY_UNMAPPED', message: '분류 불가' },
        agents: { category: 'error', price: 'skipped', trend: 'skipped' },
      },
    });

    expect(screen.getByRole('alert')).toHaveTextContent(
      '분류할 수 없어요. 위 5개 분류에 맞는 소분류를 찾지 못했어요. 한 줄 소개를 고쳐 다시 시도해 주세요.',
    );
    expect(agentRow('카테고리 분류')).toHaveTextContent('오류');
    expect(agentRow('키워드 트렌드')).toHaveTextContent('건너뜀');
    fireEvent.click(screen.getByRole('button', { name: '다시 시도' }));
    expect(onStart).toHaveBeenCalledWith('매콤 닭가슴살 컵밥');
  });

  it('AI 오류는 실행 ID 없이 알리고 바로 만들기로 진행할 수 있다(ROC-313)', () => {
    const onStartDirect = vi.fn();
    renderPage({
      onStartDirect,
      oneLiner: '매콤 닭가슴살 컵밥',
      analysis: {
        status: 'failed',
        error: {
          code: 'AI_UNAVAILABLE',
          message: 'LLM 응답 오류로 3번 시도 모두 실패했습니다.',
        },
        agents: WAITING,
      },
    });

    const alert = screen.getByRole('alert');
    expect(alert).toHaveTextContent('LLM 응답 오류로 3번 시도 모두 실패했습니다.');
    expect(alert).not.toHaveTextContent('실행 ID');
    fireEvent.click(within(alert).getByRole('button', { name: '상품 페이지 바로 만들기' }));
    expect(onStartDirect).toHaveBeenCalled();
  });

  it('임시 저장을 누르면 알리고, 저장 시각을 안내한다(브라우저 저장, ADR-005)', () => {
    const onSaveDraft = vi.fn();
    renderPage({ onSaveDraft, draftSavedAt: '2026-10-28T05:32:00Z' });

    fireEvent.click(screen.getByRole('button', { name: '임시 저장' }));
    expect(onSaveDraft).toHaveBeenCalled();
    // 진행 알림 영역(비어 있음)도 status라 문구로 찾는다.
    expect(screen.getByText(/임시 저장했어요/).closest('[role="status"]')).toHaveTextContent(
      '임시 저장했어요 · 10월 28일 14:32 · 상품 생성 도우미에서 이어서 작성할 수 있어요.',
    );
  });
});
