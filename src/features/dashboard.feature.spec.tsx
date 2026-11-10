import { describeFeature, loadFeature } from '@amiceli/vitest-cucumber';
import { cleanup, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { expect, test, vi } from 'vitest';
import { MOCK_COMPANY_PRODUCTS } from '../pages/dashboard/dashboardMocks';
import type { ProductMetrics } from '../pages/dashboard/dashboardTypes';
import { metricsWireBody, serveDashboardMetrics } from '../test/dashboardMetricsApi';
import { renderWithRoute, TEST_AUTH_STATES } from '../test/renderWithRoute';

const feature = await loadFeature('./dashboard.feature');

/**
 * `.feature`의 상품 A. 상품 목록은 가짜 서버가 목 상품을 서버 응답 모양으로 돌려주고, 화면이 처음 고르는 첫 상품(최근 진열)이 상품 A다.
 * 지표는 가짜 서버가 이 상품 id의 실제 API 응답 모양으로 돌려준다.
 */
const [PRODUCT_A] = MOCK_COMPANY_PRODUCTS;
const ALL_PERIOD = { from: '2026-10-05', to: '2026-10-25' };
const DASHBOARD_PATH = '/biz/admin?tab=dashboard';

/** 'Asia/Seoul 2026-10-26 00:00'은 UTC로 전날 15:00이다. */
function listedAtOf(kstDate: string): string {
  const start = Date.parse(`${kstDate}T00:00:00+09:00`);
  return new Date(start).toISOString().replace('.000Z', 'Z');
}

/**
 * 오늘이 today(Asia/Seoul)인 가짜 서버. serveDashboardMetrics는 날짜를 목 기준일로 고정하므로 이어서 바꾼다(restore가 되돌린다).
 * 고른 기간은 어느 것이든 상품 A의 전체 기간 목 지표에 그 기간을 range로 붙여 돌려준다.
 */
function serveDashboardAt(today: string) {
  const server = serveDashboardMetrics(({ from, to, unit }) => {
    const base = metricsWireBody(PRODUCT_A.id, ALL_PERIOD.from, ALL_PERIOD.to, unit);
    if (!base) throw new Error('목 지표가 없습니다');
    return { status: 200, data: { ...base, range: { ...base.range, from, to } } };
  });
  vi.setSystemTime(new Date(`${today}T03:00:00Z`));
  return server;
}

/**
 * 수치 표 시나리오의 대상 → 표의 줄 이름과, 그 대상의 고유 조회자를 지표 본문에 넣는 방법.
 * 일별 칸은 일별 추이에만 있으므로 unit이 day일 때만 넣는다(줄 이름은 formatDayLabel의 "11/3").
 */
const TABLE_TARGETS: Record<
  string,
  { row: string; apply: (body: ProductMetrics, viewers: number, unit: string) => ProductMetrics }
> = {
  '2026-11-03(11/3) 일': {
    row: '11/3',
    apply: (body, viewers, unit) =>
      unit !== 'day'
        ? body
        : {
            ...body,
            trend: [
              {
                period: '2026-11-03',
                views: viewers,
                purchases: 0,
                uniqueViewers: viewers,
                uniqueBuyers: 0,
                conversionRate: 0,
              },
            ],
          },
  },
  '30대 고객군': {
    row: '30대',
    apply: (body, viewers) => ({
      ...body,
      segments: {
        ...body.segments,
        ageGroup: [
          ...body.segments.ageGroup.filter((item) => item.group !== '30대'),
          {
            group: '30대',
            uniqueViewers: viewers,
            uniqueBuyers: 0,
            rate: 0,
            smallSample: viewers < 30,
          },
        ],
      },
    }),
  },
};

/**
 * 포커스 표시 확인. jsdom은 스타일을 계산하지 않아 :focus-visible 윤곽선이 실제로 그려지는지는 볼 수 없다.
 * 대신 포커스된 요소가 Tailwind focus-visible 윤곽선 클래스(공통 FOCUS_RING)를 가졌는지 본다. 그려지는 모습은 E2E·탐색 테스트에서 확인한다.
 */
function hasFocusRing(element: Element): boolean {
  return /(^|\s)focus-visible:outline-\d/.test(element.className);
}

// 시나리오가 모두 @todo면 describeFeature가 빈 묶음을 만들어 Vitest가 실패한다.
// @todo가 빠진 시나리오가 하나라도 생기면 describeFeature를 실행하고, 이 파일에 구현하지 않았으면 red가 된다.
if (feature.scenarii.every((scenario) => scenario.tags.has('todo'))) {
  test.todo(`${feature.name}: 모든 시나리오가 @todo`);
} else {
  describeFeature(feature, ({ AfterEachScenario, Background, Scenario, ScenarioOutline }) => {
    let listedAt = listedAtOf('2026-10-26');
    let uniqueViewers = 0;
    let server: ReturnType<typeof serveDashboardMetrics> | undefined;
    let today = '';

    AfterEachScenario(() => {
      cleanup();
      server?.restore();
      server = undefined;
    });

    Background(({ Given }) => {
      Given(
        '기업 {word}의 상품 {word}가 {any}부터 진열 중이다',
        (_, __: string, ___: string, date: string) => {
          listedAt = listedAtOf(date);
        },
      );
    });

    Scenario(
      '고유 조회자가 0명이면 지표 카드 대신 수집 데이터 없음 안내를 보여준다',
      ({ Given, When, Then, And }) => {
        Given('상품 {word}의 고유 조회자가 {int}명이고', (_, __: string, viewers: number) => {
          uniqueViewers = viewers;
        });

        When('기업 {word}가 상품 {word}의 대시보드 화면을 열면', async () => {
          // 서버는 진열일 이전부터 고른 기간을 운영 기간으로 잘라 range를 돌려주고, 조회자 0명이면 core가 모두 0이다.
          // segments는 서버처럼 빈 배열 세 개다.
          const base = metricsWireBody(PRODUCT_A.id, ALL_PERIOD.from, ALL_PERIOD.to, 'week');
          if (!base || uniqueViewers !== 0) throw new Error('이 시나리오는 조회자 0명만 다룬다');
          server = serveDashboardMetrics(() => ({
            status: 200,
            data: {
              ...base,
              range: { ...base.range, from: '2026-10-26', to: '2026-10-31' },
              collection: { ...base.collection, listedAt },
              core: {
                views: 0,
                purchases: 0,
                uniqueViewers: 0,
                uniqueBuyers: 0,
                smallSample: true,
              },
              conversionRate: null,
              trend: [],
              segments: { ageGroup: [], gender: [], ageGroupGender: [] },
            },
          }));
          renderWithRoute(DASHBOARD_PATH, TEST_AUTH_STATES.company);
          await screen.findByRole('heading', { name: PRODUCT_A.name });
          await screen.findByText('아직 수집된 반응이 없습니다.');
        });

        Then('{string}가 보이고', (_, text: string) => {
          expect(screen.getByText(text)).toBeInTheDocument();
        });

        And('진열 상태와 수집 시작일 {string}이 보이고', (_, date: string) => {
          expect(screen.getByText(new RegExp(`진열 중 · 수집 시작 ${date}`))).toBeInTheDocument();
        });

        And('가상 구매 전환율 카드는 보이지 않는다', () => {
          expect(screen.queryByRole('group', { name: '가상 구매 전환율' })).not.toBeInTheDocument();
        });

        And('화면에 0.0%는 보이지 않는다', () => {
          expect(screen.queryByText('0.0%')).not.toBeInTheDocument();
        });
      },
    );
    /** 기업 K로 상품 A의 대시보드를 열고 상품 요약이 보일 때까지 기다린다. */
    async function openDashboard() {
      server = serveDashboardAt(today);
      renderWithRoute(DASHBOARD_PATH, TEST_AUTH_STATES.company);
      await screen.findByRole('heading', { name: PRODUCT_A.name });
      await screen.findByRole('combobox', { name: '기간' });
    }

    Scenario(
      '대시보드의 조건 선택 칸과 추이 단위 버튼에는 읽을 수 있는 이름이 있다',
      ({ Given, When, Then, And }) => {
        Given('오늘이 {any}이고', (_, date: string) => {
          today = date;
        });

        When('기업 {word}가 상품 {word}의 대시보드 화면을 열면', openDashboard);

        Then(
          '상품 선택 칸의 이름은 {string}, 기간 선택 칸의 이름은 {string}이고',
          (_, productName: string, periodName: string) => {
            expect(screen.getByRole('combobox', { name: productName })).toBeInTheDocument();
            expect(screen.getByRole('combobox', { name: periodName })).toBeInTheDocument();
          },
        );

        And(
          '추이 단위 버튼 묶음의 이름은 {string}이고 그 안에 일별·주별 버튼이 있다',
          (_, groupName: string) => {
            const group = screen.getByRole('group', { name: groupName });
            expect(within(group).getByRole('button', { name: '일별' })).toBeInTheDocument();
            expect(within(group).getByRole('button', { name: '주별' })).toBeInTheDocument();
          },
        );
      },
    );

    Scenario(
      '키보드 Tab으로 상품·기간 선택과 추이 단위 버튼에 차례로 포커스가 간다',
      ({ Given, And, When, Then }) => {
        const user = userEvent.setup();
        const focused: Element[] = [];

        Given('오늘이 {any}이고', (_, date: string) => {
          today = date;
        });

        And('기업 {word}가 상품 {word}의 대시보드 화면을 보고 있고', openDashboard);

        And('포커스가 상품 선택 칸에 있고', () => {
          screen.getByRole('combobox', { name: '상품' }).focus();
          expect(screen.getByRole('combobox', { name: '상품' })).toHaveFocus();
        });

        // user-event의 tab()은 DOM 순서의 탭 가능한 요소(비활성·tabindex -1 제외)로 실제 Tab 키처럼 포커스를 옮긴다.
        When('Tab 키를 {int}번 누르면', async (_, count: number) => {
          for (let press = 0; press < count; press += 1) {
            await user.tab();
            if (document.activeElement) focused.push(document.activeElement);
          }
        });

        Then('포커스는 기간 선택 칸, 일별 버튼, 주별 버튼 순서로 옮겨 가고', () => {
          expect(focused).toEqual([
            screen.getByRole('combobox', { name: '기간' }),
            screen.getByRole('button', { name: '일별' }),
            screen.getByRole('button', { name: '주별' }),
          ]);
        });

        And('포커스가 간 요소마다 포커스 표시가 보인다', () => {
          for (const element of focused) expect(hasFocusRing(element)).toBe(true);
        });
      },
    );

    Scenario('키보드로 추이 단위 버튼을 누를 수 있다', ({ Given, And, When, Then }) => {
      const user = userEvent.setup();

      Given('오늘이 {any}이고', (_, date: string) => {
        today = date;
      });

      And('기업 {word}가 상품 {word}의 대시보드 화면을 보고 있고', openDashboard);

      And('포커스가 주별 버튼에 있고', () => {
        screen.getByRole('button', { name: '주별' }).focus();
        expect(screen.getByRole('button', { name: '주별' })).toHaveFocus();
      });

      // Enter를 누르면 브라우저는 포커스된 버튼에 click을 일으킨다. user-event가 그 변환까지 한다.
      When('Enter 키를 누르면', async () => {
        await user.keyboard('{Enter}');
      });

      Then('주별 버튼이 눌린 상태가 되고 주별 추이가 보인다', async () => {
        expect(screen.getByRole('button', { name: '주별' })).toHaveAttribute(
          'aria-pressed',
          'true',
        );
        expect(screen.getByRole('button', { name: '일별' })).toHaveAttribute(
          'aria-pressed',
          'false',
        );
        const table = await screen.findByRole('table', { name: '기간별 추이 수치' });
        expect(within(table).getByRole('columnheader', { name: '주' })).toBeInTheDocument();
      });
    });

    ScenarioOutline(
      '차트 수치는 화면 읽기 프로그램이 읽을 수 있는 표로도 제공한다',
      ({ Given, And, When, Then }, variables) => {
        const user = userEvent.setup();
        const target = TABLE_TARGETS[variables['대상']];
        const viewers = Number(variables['고유 조회자']);
        let unit = 'week';
        if (!target) throw new Error(`연결 코드에 없는 대상: ${variables['대상']}`);

        Given('오늘이 {any}이고', (_, date: string) => {
          today = date;
        });

        And('상품 A의 <대상>의 고유 조회자가 <고유 조회자>명이고', () => {});

        And('추이 단위가 일별이고', () => {
          unit = 'day';
        });

        // 화면은 주별로 열린다. 일별 칸을 읽으려면 일별 버튼을 눌러 일별 추이를 받는다(시나리오 Given "추이 단위가 일별이고").
        When('기업 {word}가 상품 {word}의 대시보드 화면을 열면', async () => {
          server = serveDashboardMetrics(({ from, to, unit: requested }) => {
            const base = metricsWireBody(PRODUCT_A.id, ALL_PERIOD.from, ALL_PERIOD.to, requested);
            if (!base) throw new Error('목 지표가 없습니다');
            const body = { ...base, range: { ...base.range, from, to } };
            return { status: 200, data: target.apply(body, viewers, requested) };
          });
          vi.setSystemTime(new Date(`${today}T03:00:00Z`));
          renderWithRoute(DASHBOARD_PATH, TEST_AUTH_STATES.company);
          await screen.findByRole('heading', { name: PRODUCT_A.name });
          if (unit === 'day') {
            await user.click(await screen.findByRole('button', { name: '일별' }));
            const trend = await screen.findByRole('table', { name: '기간별 추이 수치' });
            await within(trend).findByRole('columnheader', { name: '날짜' });
          }
        });

        Then('"<표 제목>" 표에 <열> 열이 있고', async () => {
          const table = await screen.findByRole('table', { name: variables['표 제목'] });
          for (const column of variables['열'].split('·')) {
            expect(within(table).getByRole('columnheader', { name: column })).toBeInTheDocument();
          }
        });

        And('그 표의 <대상> 줄에서 조회자 <고유 조회자>명을 읽을 수 있다', async () => {
          const table = await screen.findByRole('table', { name: variables['표 제목'] });
          const rowHeader = within(table).getByRole('rowheader', { name: target.row });
          expect(rowHeader.closest('tr')).toHaveTextContent(`${viewers.toLocaleString('ko-KR')}명`);
        });
      },
    );
  });
}
