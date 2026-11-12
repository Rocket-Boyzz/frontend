import { act, fireEvent, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { MOCK_COMPANY_PRODUCTS, MOCK_HELD_PRODUCT } from '../dashboard/dashboardMocks';
import { AI_JOB_POLL_INTERVAL_MS } from '../insights/useInsightJob';
import { metricsWireBody, serveDashboardMetrics } from '../../test/dashboardMetricsApi';
import { errorBody } from '../../test/mockApi';
import {
  LOCATION_SEARCH_TEST_ID,
  renderWithRoute,
  TEST_AUTH_STATES,
} from '../../test/renderWithRoute';

function tabs() {
  return within(screen.getByRole('group', { name: '기업 관리자 메뉴' }));
}

/**
 * 조건을 여러 번 바꿔 다시 조회하는 테스트의 제한 시간. 혼자 돌리면 2초 안팎이지만 전체 테스트를 병렬로 돌리면 앱 전체를 그리는 질의가
 * 느려져 기본 5초를 넘기는 일이 있었다(ROC-58 검증 중 확인). 실제로 기다리는 시간은 그대로이고 상한만 늘린다.
 */
const MULTI_STEP_TEST_TIMEOUT_MS = 20_000;

describe('ROC-53 기업 관리자 페이지 탭(/biz/admin)', () => {
  // 상품 목록(ROC-54)과 지표(ROC-58)는 실제 API를 부른다. 가짜 서버가 서버 응답 모양(proposed 포함)으로 답한다.
  let server: ReturnType<typeof serveDashboardMetrics>;
  beforeEach(() => {
    server = serveDashboardMetrics();
  });
  afterEach(() => {
    server.restore();
  });

  it('제목·안내와 세 탭을 보이고, 처음에는 상품·진열 요청 탭이다', () => {
    renderWithRoute('/biz/admin', TEST_AUTH_STATES.company);
    expect(
      screen.getByRole('heading', { level: 1, name: '기업 관리자 페이지' }),
    ).toBeInTheDocument();
    expect(screen.getByText(/등록한 상품과 그 데이터만 보입니다/)).toBeInTheDocument();
    expect(tabs().getByRole('link', { name: '상품·진열 요청' })).toHaveAttribute(
      'aria-current',
      'page',
    );
    expect(tabs().getByRole('link', { name: '수요 검증 대시보드' })).not.toHaveAttribute(
      'aria-current',
    );
    expect(tabs().getByRole('link', { name: 'AI 인사이트' })).toBeInTheDocument();
  });

  // TC 시나리오 없음: ROC-273 — 주소를 바꾸는 탭은 button+aria-pressed가 아니라 링크+aria-current다(WCAG 4.1.2)
  it('ROC-273: 탭은 주소가 있는 링크이고, 지금 탭만 aria-current="page"다', () => {
    renderWithRoute('/biz/admin?tab=dashboard', TEST_AUTH_STATES.company);

    expect(tabs().queryAllByRole('button')).toHaveLength(0);
    expect(tabs().getByRole('link', { name: '상품·진열 요청' })).toHaveAttribute(
      'href',
      '/biz/admin',
    );
    expect(tabs().getByRole('link', { name: '수요 검증 대시보드' })).toHaveAttribute(
      'href',
      '/biz/admin?tab=dashboard',
    );
    expect(tabs().getByRole('link', { name: 'AI 인사이트' })).toHaveAttribute(
      'href',
      '/biz/admin?tab=insights',
    );
    expect(tabs().getByRole('link', { name: '수요 검증 대시보드' })).toHaveAttribute(
      'aria-current',
      'page',
    );
    expect(tabs().getByRole('link', { name: '상품·진열 요청' })).not.toHaveAttribute(
      'aria-current',
    );
  });

  it('모바일은 위쪽 여백 16·요소 간격 14, 탭 줄은 줄바꿈 대신 가로 스크롤(Figma 123:2363)', () => {
    renderWithRoute('/biz/admin', TEST_AUTH_STATES.company);
    expect(screen.getByRole('main')).toHaveClass('pt-4', 'gap-3.5', 'xl:pt-8', 'xl:gap-5');
    expect(screen.getByRole('group', { name: '기업 관리자 메뉴' })).toHaveClass(
      'overflow-x-auto',
      'scrollbar-none',
      'xl:flex-wrap',
    );
  });

  // TC 시나리오 없음: ROC-274 — 320에서 탭 칩이 넘칠 때 마지막 칩이 화면 끝에서 잘려 더 있다는 단서가 되도록 줄을 화면 끝까지 닿게 한다
  it('ROC-274: 모바일 탭 줄은 화면 끝까지 닿고 안쪽 여백·스크롤 여백을 둔다(장보기 칩 줄과 같은 방식), 데스크톱은 그대로', () => {
    renderWithRoute('/biz/admin', TEST_AUTH_STATES.company);
    expect(screen.getByRole('group', { name: '기업 관리자 메뉴' })).toHaveClass(
      'max-xl:-mx-4',
      'max-xl:px-4',
      'max-xl:scroll-px-4',
      'xl:overflow-visible',
    );
  });

  it('?tab=dashboard면 상품 목록을 불러온 뒤 수요 검증 대시보드(SCR-023)를 보인다', async () => {
    renderWithRoute('/biz/admin?tab=dashboard', TEST_AUTH_STATES.company);
    expect(screen.getByRole('main')).toHaveAttribute('data-screen-id', 'SCR-023');
    // LocationProbe의 <output>도 status라 글자로 찾는다.
    expect(screen.getByText('대시보드를 불러오는 중')).toBeInTheDocument();
    await screen.findByRole('group', { name: '가상 구매 전환율' });
    expect(tabs().getByRole('link', { name: '수요 검증 대시보드' })).toHaveAttribute(
      'aria-current',
      'page',
    );
    expect(
      screen.getByRole('heading', { name: MOCK_COMPANY_PRODUCTS[0].name }),
    ).toBeInTheDocument();
    expect(
      within(screen.getByRole('group', { name: '가상 구매 전환율' })).getByText('33.2%'),
    ).toBeInTheDocument();
  });

  it('탭을 누르면 해당 탭으로 바뀐다', () => {
    renderWithRoute('/biz/admin', TEST_AUTH_STATES.company);
    fireEvent.click(tabs().getByRole('link', { name: '수요 검증 대시보드' }));
    expect(screen.getByRole('main')).toHaveAttribute('data-screen-id', 'SCR-023');
    fireEvent.click(tabs().getByRole('link', { name: 'AI 인사이트' }));
    expect(screen.queryByRole('group', { name: '가상 구매 전환율' })).not.toBeInTheDocument();
    expect(screen.getByRole('main')).toHaveAttribute('data-screen-id', 'SCR-023');
    expect(tabs().getByRole('link', { name: 'AI 인사이트' })).toHaveAttribute(
      'aria-current',
      'page',
    );
  });

  it(
    'ROC-61·229: ?tab=insights면 판정 카드와 최신 생성 기록을 보이고, 기록 없는 상품에서 만들면 생성 중을 거쳐 새 기록이 선다',
    async () => {
      vi.useFakeTimers({ shouldAdvanceTime: true });
      try {
        renderWithRoute('/biz/admin?tab=insights', TEST_AUTH_STATES.company);
        expect(screen.getByText('AI 인사이트를 불러오는 중')).toBeInTheDocument();
        // 생성 기록 불러오기·생성 중·완료는 서로 다른 칸이라 단계마다 다시 찾는다(ROC-229).
        const panel = () => within(screen.getByRole('region', { name: 'AI 인사이트 리포트' }));
        // 서버 판정 카드(proposed.judgements)는 서버가 주는 5장(표본 충분도·카테고리 대비 반응·기간 추이·핵심 타깃·가격 검토 방향)이다.
        const judgements = within(await screen.findByRole('list', { name: '서버 판정' }));
        expect(judgements.getAllByRole('listitem')).toHaveLength(5);
        expect(judgements.getByText('표본 충분도')).toBeInTheDocument();
        expect(screen.queryByRole('group', { name: '추이 단위' })).not.toBeInTheDocument();

        // 첫 상품 전체 기간은 목 생성 기록 3건이 있어 가장 최신 기록을 보인다.
        // 이 테스트의 오늘(2026-10-25, 한국 시간)에 만든 기록이 있어 새로 만들기는 막혀 있다.
        const history = await screen.findByLabelText<HTMLSelectElement>('생성 기록');
        expect(within(history).getAllByRole('option')).toHaveLength(3);
        expect(screen.getByRole('region', { name: '한 줄 결론' })).toBeInTheDocument();
        expect(panel().getByRole('button', { name: '새로 만들기' })).toBeDisabled();

        // 기록이 없는 상품(판정 보류 막국수)은 요청 전이고, 만들면 생성 중을 거쳐 새 기록 하나가 선다.
        fireEvent.change(screen.getByLabelText('상품'), {
          target: { value: MOCK_HELD_PRODUCT.id },
        });
        fireEvent.click(
          await within(
            await screen.findByRole('region', { name: 'AI 인사이트 리포트' }),
          ).findByRole('button', { name: '리포트 만들기' }),
        );
        expect(panel().getByRole('button', { name: '만드는 중…' })).toBeDisabled();
        await act(() => vi.advanceTimersByTimeAsync(AI_JOB_POLL_INTERVAL_MS));
        expect(panel().queryByText(/실행 ID/)).not.toBeInTheDocument();
        await act(() => vi.advanceTimersByTimeAsync(AI_JOB_POLL_INTERVAL_MS * 2));

        // 한 줄 결론은 리포트 칸이 아니라 판정 카드 위 카드에 있다(ROC-229).
        expect(screen.getByRole('region', { name: '한 줄 결론' })).toBeInTheDocument();
        const options = within(panel().getByLabelText('생성 기록')).getAllByRole('option');
        expect(options).toHaveLength(1);
        expect(options[0]).toHaveTextContent(/· 오늘$/);
        expect(panel().getByRole('button', { name: '새로 만들기' })).toBeDisabled();
      } finally {
        vi.useRealTimers();
      }
    },
    MULTI_STEP_TEST_TIMEOUT_MS,
  );

  it(
    '추이 단위·기간·상품을 바꾸면 지표를 다시 불러와 바뀌고, 그동안 조건 선택과 포커스는 그대로다',
    async () => {
      // 단위를 바꾸면 값이 바뀌는지 보이도록 일별 전환율만 다르게 돌려준다.
      server.restore();
      server = serveDashboardMetrics((request) => {
        const body = metricsWireBody(request.productId, request.from, request.to, request.unit);
        return (
          body && {
            status: 200,
            data: { ...body, conversionRate: request.unit === 'day' ? 0.2 : 0.332 },
          }
        );
      });
      renderWithRoute('/biz/admin?tab=dashboard', TEST_AUTH_STATES.company);
      const conversion = async () =>
        within(await screen.findByRole('group', { name: '가상 구매 전환율' }));
      expect((await conversion()).getByText('33.2%')).toBeInTheDocument();

      const daily = screen.getByRole('button', { name: '일별' });
      daily.focus();
      fireEvent.click(daily);
      expect(screen.getByText('지표를 불러오는 중')).toBeInTheDocument();
      expect(daily).toHaveFocus();
      expect(daily).toHaveAttribute('aria-pressed', 'true');
      expect((await conversion()).getByText('20.0%')).toBeInTheDocument();
      expect(screen.queryByText('33.2%')).not.toBeInTheDocument();
      expect(screen.getByText('일 단위 · Asia/Seoul 기준')).toBeInTheDocument();
      expect(daily).toHaveFocus();

      const period = screen.getByLabelText('기간');
      period.focus();
      fireEvent.change(period, { target: { value: 'last-week' } });
      expect(period).toHaveFocus();
      expect(
        within(await screen.findByRole('group', { name: '조회한 사람 (표본 수)' })).getByText(
          '71명',
        ),
      ).toBeInTheDocument();

      fireEvent.change(screen.getByLabelText('상품'), {
        target: { value: MOCK_COMPANY_PRODUCTS[1].id },
      });
      expect(
        screen.getByRole('heading', { name: MOCK_COMPANY_PRODUCTS[1].name }),
      ).toBeInTheDocument();
      await conversion();
      expect(server.calls.at(-1)?.url).toContain(
        `/company/products/${MOCK_COMPANY_PRODUCTS[1].id}/metrics`,
      );
    },
    MULTI_STEP_TEST_TIMEOUT_MS,
  );

  it(
    'ROC-55: 추이 단위·기간을 바꾸면 기간별 추이와 고객군이 다시 그려진다',
    async () => {
      renderWithRoute('/biz/admin?tab=dashboard', TEST_AUTH_STATES.company);
      const chart = async () => within(await screen.findByRole('group', { name: '기간별 추이' }));
      expect((await chart()).getAllByText('1주차').length).toBeGreaterThan(0);

      fireEvent.click(screen.getByRole('button', { name: '일별' }));
      expect((await chart()).getAllByText('10/5').length).toBeGreaterThan(0);
      expect(screen.getByText('일 단위 · Asia/Seoul 기준')).toBeInTheDocument();

      fireEvent.change(screen.getByLabelText('기간'), { target: { value: 'last-week' } });
      await screen.findByText('지표를 불러오는 중');
      expect((await chart()).queryAllByText('10/5')).toHaveLength(0);
      expect((await chart()).getAllByText('10/19').length).toBeGreaterThan(0);
      const forest = within(screen.getByRole('group', { name: '고객군별 반응 · 연령대 · 성별' }));
      expect(forest.getByText('48.1% · 27명')).toBeInTheDocument();
    },
    MULTI_STEP_TEST_TIMEOUT_MS,
  );

  it('기간 선택지는 고른 상품의 운영 기간 안이고, 상품을 바꾸면 그 상품의 운영 기간 전체로 돌아간다', async () => {
    renderWithRoute('/biz/admin?tab=dashboard', TEST_AUTH_STATES.company);
    await screen.findByRole('group', { name: '가상 구매 전환율' });
    const period = () => screen.getByLabelText<HTMLSelectElement>('기간');
    fireEvent.change(period(), { target: { value: 'last-week' } });
    expect(period().value).toBe('last-week');

    fireEvent.change(screen.getByLabelText('상품'), {
      target: { value: MOCK_COMPANY_PRODUCTS[1].id },
    });
    expect(period().value).toBe('all');
    expect(
      within(period())
        .getAllByRole('option')
        .map((option) => option.textContent),
    ).toEqual(['2026-10-12 ~ 2026-10-25', '2026-10-19 ~ 2026-10-25']);
  });
});

describe('ROC-64 대시보드·AI 인사이트 탭의 상품·기간 선택은 주소(?product=&period=)에 싣는다', () => {
  // TC 시나리오 없음: ROC-64 — AI 인사이트의 "대시보드에서 지표 보기"를 누르면 보던 상품·기간으로 대시보드 탭이 열린다(qa 시나리오 추가 요청).
  const SECOND = MOCK_COMPANY_PRODUCTS[1];
  let server: ReturnType<typeof serveDashboardMetrics>;
  beforeEach(() => {
    server = serveDashboardMetrics(undefined, {
      // 리포트 만들기 접수가 서버 오류로 실패하게 해 실패 안내(대시보드 링크)를 띄운다.
      insights: (call) =>
        call.method === 'POST'
          ? { status: 500, data: errorBody('INTERNAL_ERROR', '서버 오류') }
          : undefined,
    });
  });
  afterEach(() => {
    server.restore();
  });

  const search = () => screen.getByTestId(LOCATION_SEARCH_TEST_ID).textContent;

  it('주소의 상품·기간으로 대시보드를 연다', async () => {
    renderWithRoute(
      `/biz/admin?tab=dashboard&product=${SECOND.id}&period=last-week`,
      TEST_AUTH_STATES.company,
    );
    await screen.findByRole('group', { name: '가상 구매 전환율' });
    expect(screen.getByRole('heading', { name: SECOND.name })).toBeInTheDocument();
    expect(screen.getByLabelText<HTMLSelectElement>('상품').value).toBe(SECOND.id);
    expect(screen.getByLabelText<HTMLSelectElement>('기간').value).toBe('last-week');
  });

  it('주소의 상품·기간으로 AI 인사이트 탭도 연다', async () => {
    renderWithRoute(
      `/biz/admin?tab=insights&product=${SECOND.id}&period=last-week`,
      TEST_AUTH_STATES.company,
    );
    await screen.findByRole('list', { name: '서버 판정' });
    expect(screen.getByLabelText<HTMLSelectElement>('상품').value).toBe(SECOND.id);
    expect(screen.getByLabelText<HTMLSelectElement>('기간').value).toBe('last-week');
  });

  it('목록에 없는 상품·기간이 오면 기본값(첫 상품·운영 기간 전체)으로 연다', async () => {
    renderWithRoute(
      '/biz/admin?tab=dashboard&product=없는-상품&period=last-year',
      TEST_AUTH_STATES.company,
    );
    await screen.findByRole('group', { name: '가상 구매 전환율' });
    expect(screen.getByLabelText<HTMLSelectElement>('상품').value).toBe(
      MOCK_COMPANY_PRODUCTS[0].id,
    );
    expect(screen.getByLabelText<HTMLSelectElement>('기간').value).toBe('all');
  });

  it('상품 안에 없는 기간(상품의 운영 기간보다 긴 최근 2주)이 오면 그 상품의 기본 기간으로 연다', async () => {
    renderWithRoute(
      `/biz/admin?tab=dashboard&product=${SECOND.id}&period=last-2-weeks`,
      TEST_AUTH_STATES.company,
    );
    await screen.findByRole('group', { name: '가상 구매 전환율' });
    expect(screen.getByLabelText<HTMLSelectElement>('기간').value).toBe('all');
  });

  it('상품·기간을 고르면 주소에 반영하고(탭은 그대로), 상품을 바꾸면 기간은 기본값으로 돌아가 주소에서 뺀다', async () => {
    renderWithRoute('/biz/admin?tab=dashboard', TEST_AUTH_STATES.company);
    await screen.findByRole('group', { name: '가상 구매 전환율' });

    fireEvent.change(screen.getByLabelText('기간'), { target: { value: 'last-week' } });
    expect(search()).toBe('?tab=dashboard&period=last-week');

    fireEvent.change(screen.getByLabelText('상품'), { target: { value: SECOND.id } });
    expect(search()).toBe(`?tab=dashboard&product=${SECOND.id}`);
    expect(screen.getByLabelText<HTMLSelectElement>('기간').value).toBe('all');
  });

  it('인사이트의 "대시보드에서 지표 보기"를 누르면 보던 상품·기간으로 대시보드 탭이 열린다', async () => {
    renderWithRoute('/biz/admin?tab=insights', TEST_AUTH_STATES.company);
    await screen.findByRole('list', { name: '서버 판정' });
    fireEvent.change(screen.getByLabelText('상품'), { target: { value: SECOND.id } });
    fireEvent.change(screen.getByLabelText('기간'), { target: { value: 'last-week' } });
    fireEvent.click(
      await within(await screen.findByRole('region', { name: 'AI 인사이트 리포트' })).findByRole(
        'button',
        { name: '리포트 만들기' },
      ),
    );

    const link = await screen.findByRole('link', { name: '대시보드에서 지표 보기' });
    expect(link).toHaveAttribute(
      'href',
      `/biz/admin?tab=dashboard&product=${SECOND.id}&period=last-week`,
    );
    fireEvent.click(link);

    expect(search()).toBe(`?tab=dashboard&product=${SECOND.id}&period=last-week`);
    await screen.findByRole('group', { name: '가상 구매 전환율' });
    expect(tabs().getByRole('link', { name: '수요 검증 대시보드' })).toHaveAttribute(
      'aria-current',
      'page',
    );
    expect(screen.getByRole('heading', { name: SECOND.name })).toBeInTheDocument();
    expect(screen.getByLabelText<HTMLSelectElement>('기간').value).toBe('last-week');
  });

  it('대시보드 ↔ AI 인사이트 탭 버튼은 고른 상품·기간을 가져가고, 상품·진열 요청 탭은 비운다', async () => {
    renderWithRoute(
      `/biz/admin?tab=dashboard&product=${SECOND.id}&period=last-week`,
      TEST_AUTH_STATES.company,
    );
    await screen.findByRole('group', { name: '가상 구매 전환율' });

    fireEvent.click(tabs().getByRole('link', { name: 'AI 인사이트' }));
    expect(search()).toBe(`?tab=insights&product=${SECOND.id}&period=last-week`);
    await screen.findByRole('list', { name: '서버 판정' });
    expect(screen.getByLabelText<HTMLSelectElement>('상품').value).toBe(SECOND.id);
    expect(screen.getByLabelText<HTMLSelectElement>('기간').value).toBe('last-week');

    fireEvent.click(tabs().getByRole('link', { name: '상품·진열 요청' }));
    expect(search()).toBe('');
  });
});
