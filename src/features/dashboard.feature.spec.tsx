import { describeFeature, loadFeature } from '@amiceli/vitest-cucumber';
import { cleanup, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { expect, vi } from 'vitest';
import { MOCK_COMPANY_PRODUCTS } from '../pages/dashboard/dashboardMocks';
import type { ProductMetrics } from '../pages/dashboard/dashboardTypes';
import {
  metricsWireBody,
  parseMetricsCall,
  serveDashboardMetrics,
} from '../test/dashboardMetricsApi';
import { renderWithRoute, TEST_AUTH_STATES } from '../test/renderWithRoute';

const feature = await loadFeature('./dashboard.feature');

/**
 * `.feature`의 상품 이름 → 목 상품. 상품 목록은 가짜 서버가 목 상품을 서버 응답 모양으로 돌려주고, 화면이 처음 고르는 첫 상품(최근 진열)이 상품 A다.
 * 지표는 가짜 서버가 이 상품 id의 실제 API 응답 모양으로 돌려준다.
 */
const PRODUCTS: Record<string, (typeof MOCK_COMPANY_PRODUCTS)[number]> = {
  A: MOCK_COMPANY_PRODUCTS[0],
  B: MOCK_COMPANY_PRODUCTS[1],
};
const [PRODUCT_A] = MOCK_COMPANY_PRODUCTS;
const ALL_PERIOD = { from: '2026-10-05', to: '2026-10-25' };
const DASHBOARD_PATH = '/biz/admin?tab=dashboard';
/** `.feature`가 오늘을 정하지 않는 시나리오의 오늘(Asia/Seoul). */
const DEFAULT_TODAY = '2026-11-08';
/** 고유 조회자가 이 수 미만이면 소표본이다(요구사항 BR-009 제안값). */
const SMALL_SAMPLE_LIMIT = 30;

type MetricsRequest = NonNullable<ReturnType<typeof parseMetricsCall>>;
/** 가짜 서버가 지표 요청에 돌려줄 본문을 정한다. base는 요청한 기간·단위와 상품 id를 담은 기본 지표다. */
type MetricsResponder = (base: ProductMetrics, request: MetricsRequest) => ProductMetrics;
type SegmentCells = ProductMetrics['segments']['ageGroup'];

function lookup<T>(table: Record<string, T>, key: string): T {
  const value = table[key];
  if (value === undefined) throw new Error(`연결 코드에 없는 값: ${key}`);
  return value;
}

function escapeRegExp(text: string): string {
  return text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/** 'Asia/Seoul 2026-10-26 00:00'은 UTC로 전날 15:00이다. */
function listedAtOf(kstDate: string): string {
  const start = Date.parse(`${kstDate}T00:00:00+09:00`);
  return new Date(start).toISOString().replace('.000Z', 'Z');
}

/** 반응이 한 건도 없는 지표. 서버는 조회자가 0명이면 core를 모두 0, 전환율을 null로 주고 추이·고객군은 빈 배열로 준다. */
function withoutReaction(body: ProductMetrics): ProductMetrics {
  return {
    ...body,
    core: { views: 0, purchases: 0, uniqueViewers: 0, uniqueBuyers: 0, smallSample: true },
    conversionRate: null,
    trend: [],
    segments: { ageGroup: [], gender: [], ageGroupGender: [] },
  };
}

/** 고유 조회자 수를 정한 지표. 구매자는 없다(구매자·전환율은 시나리오가 따로 정한다). */
function withUniqueViewers(body: ProductMetrics, viewers: number): ProductMetrics {
  if (viewers === 0) return withoutReaction(body);
  return {
    ...body,
    core: {
      views: viewers,
      purchases: 0,
      uniqueViewers: viewers,
      uniqueBuyers: 0,
      smallSample: viewers < SMALL_SAMPLE_LIMIT,
    },
    conversionRate: 0,
  };
}

/** 고객군 칸 하나의 값을 바꾼다. 없는 칸이면 그대로 둔다. */
function changeCell(cells: SegmentCells, group: string, change: Partial<SegmentCells[number]>) {
  return cells.map((cell) => (cell.group === group ? { ...cell, ...change } : cell));
}

/** 조회자가 없는 고객군 칸. 서버는 구간 계산 없이 전환율을 null로 준다. */
const NO_VIEWERS_CELL = { uniqueViewers: 0, uniqueBuyers: 0, rate: null, smallSample: true };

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
            smallSample: viewers < SMALL_SAMPLE_LIMIT,
          },
        ],
      },
    }),
  },
};

/** 수치 표의 그 대상 줄에서 조회자 수를 읽을 수 있는지 확인한다. */
async function expectViewersInTable(tableName: string, target: string, viewers: number) {
  const table = await screen.findByRole('table', { name: tableName });
  const rowHeader = within(table).getByRole('rowheader', {
    name: lookup(TABLE_TARGETS, target).row,
  });
  expect(rowHeader.closest('tr')).toHaveTextContent(`${viewers.toLocaleString('ko-KR')}명`);
}

/** 지표 카드. 이름은 카드 위 제목이다. */
function card(label: string) {
  return within(screen.getByRole('group', { name: label }));
}

/** 수집 기준 줄. 진열일 부분이 따로 묶여 있어 문단 전체 글자로 찾는다. */
function collectionBasisLine(text: string) {
  return screen.getByText((_, element) => element?.tagName === 'P' && element.textContent === text);
}

/** 고객군 표(고객군별 반응 · 연령대 · 성별). */
function segmentTable() {
  return within(screen.getByRole('group', { name: '고객군별 반응 · 연령대 · 성별' }));
}

/** 연령대×성별 표. */
function crossTable() {
  return within(screen.getByRole('table', { name: '누가 샀나 · 연령대 × 성별 구매 전환' }));
}

/**
 * 포커스 표시 확인. jsdom은 스타일을 계산하지 않아 :focus-visible 윤곽선이 실제로 그려지는지는 볼 수 없다.
 * 대신 포커스된 요소가 Tailwind focus-visible 윤곽선 클래스(공통 FOCUS_RING)를 가졌는지 본다. 그려지는 모습은 E2E·탐색 테스트에서 확인한다.
 */
function hasFocusRing(element: Element): boolean {
  return /(^|\s)focus-visible:outline-\d/.test(element.className);
}

describeFeature(feature, ({ AfterEachScenario, Background, Scenario, ScenarioOutline }) => {
  /** 상품 이름(A·B) → 진열 시각. Background와 "상품 B가 …부터 진열 중이다"가 채운다. */
  let listings = new Map<string, string>();
  /** 상품 이름 → 그 상품의 고유 조회자 수. */
  let viewersOf = new Map<string, number>();
  /** 시나리오가 지표 본문에 더하는 변경. 요청마다 차례로 적용한다. */
  let changes: MetricsResponder[] = [];
  let today = DEFAULT_TODAY;
  let server: ReturnType<typeof serveDashboardMetrics> | undefined;

  AfterEachScenario(() => {
    cleanup();
    server?.restore();
    server = undefined;
    listings = new Map();
    viewersOf = new Map();
    changes = [];
    today = DEFAULT_TODAY;
  });

  /** 상품 id → `.feature` 상품 이름(A·B). 상품 A·B가 아닌 목 상품이면 undefined. */
  function productNameOf(productId: string): string | undefined {
    return Object.keys(PRODUCTS).find((key) => PRODUCTS[key].id === productId);
  }

  /** 시나리오가 정한 값을 반영한 기본 응답: 진열 시각, 고유 조회자 수, 그 밖의 변경 순서. */
  const respondWithScenario: MetricsResponder = (base, request) => {
    const name = productNameOf(request.productId);
    if (!name) throw new Error(`연결 코드에 없는 상품 id: ${request.productId}`);
    const listedAt = listings.get(name);
    let body: ProductMetrics = listedAt
      ? { ...base, collection: { ...base.collection, listedAt } }
      : base;
    const viewers = viewersOf.get(name);
    if (viewers !== undefined) body = withUniqueViewers(body, viewers);
    return changes.reduce((current, change) => change(current, request), body);
  };

  /**
   * 오늘이 today인 가짜 서버. serveDashboardMetrics는 날짜를 목 기준일로 고정하므로 이어서 바꾼다(restore가 되돌린다).
   * 고른 기간은 어느 것이든 상품 A의 전체 기간 목 지표에 그 기간을 range로 붙여 돌려주고, 본문은 respond가 정한다.
   * 상품 목록은 시나리오가 정한 진열 시각을 반영한다.
   */
  function serveDashboardAt(respond: MetricsResponder) {
    const products = MOCK_COMPANY_PRODUCTS.map((product) => {
      const name = productNameOf(product.id);
      const listedAt = name && listings.get(name);
      return { ...product, ...(listedAt && { listedAt }) };
    });
    const api = serveDashboardMetrics(
      (request) => {
        const base = metricsWireBody(PRODUCT_A.id, ALL_PERIOD.from, ALL_PERIOD.to, request.unit);
        if (!base) throw new Error('목 지표가 없습니다');
        const { from, to } = request;
        const requested = {
          ...base,
          productId: request.productId,
          range: { ...base.range, from, to },
        };
        return { status: 200, data: respond(requested, request) };
      },
      { products: () => ({ status: 200, data: { items: products, nextCursor: null } }) },
    );
    vi.setSystemTime(new Date(`${today}T03:00:00Z`));
    return api;
  }

  /** 기업 K로 대시보드를 열고 지표를 받을 때까지 기다린다. respond를 넘기면 가짜 서버 응답을 그것으로 정한다. */
  async function openDashboard(respond: MetricsResponder = respondWithScenario) {
    server = serveDashboardAt(respond);
    renderWithRoute(DASHBOARD_PATH, TEST_AUTH_STATES.company);
    await screen.findByRole('heading', { name: PRODUCT_A.name });
    await waitFor(() => expect(screen.queryByText('지표를 불러오는 중')).not.toBeInTheDocument());
  }

  /** 상품·기간 선택 칸에서 그 이름의 선택지를 고른다. */
  async function selectOption(field: string, choice: string) {
    await userEvent.setup().selectOptions(screen.getByRole('combobox', { name: field }), choice);
  }

  // 여러 시나리오가 함께 쓰는 단계 구현. 값(오늘·진열일)만 다르다.
  const givenToday = (_: unknown, date: string) => {
    today = date;
  };
  const givenListedFrom = (_: unknown, __: string, name: string, date: string) => {
    listings.set(name, listedAtOf(date));
  };
  const givenUniqueViewers = (_: unknown, name: string, viewers: number) => {
    viewersOf.set(name, viewers);
  };
  /** `기업 K가 상품 A의 대시보드 화면을 열면`·`…를 보고 있고`·`…를 조회하면`이 함께 쓴다. */
  const openDashboardStep = () => openDashboard();
  /** `조회한 사람 (표본 수) 카드에 N명이 보이고`. 지표가 도착하는 대로 그려지므로 기다리며 확인한다. */
  const thenViewersCardShows = async (_: unknown, viewers: number) => {
    await waitFor(() =>
      expect(card('조회한 사람 (표본 수)').getByText(`${viewers}명`)).toBeInTheDocument(),
    );
  };

  Background(({ Given }) => {
    Given('기업 {word}의 상품 {word}가 {any}부터 진열 중이다', givenListedFrom);
  });

  Scenario(
    '대시보드에서 다른 자사 상품을 고르면 그 상품의 지표로 바뀐다',
    ({ Given, And, When, Then }) => {
      Given('기업 {word}의 상품 {word}가 {any}부터 진열 중이다', givenListedFrom);

      // 같은 문장은 한 번만 정의할 수 있어 상품 이름을 문장에 넣어 둘을 나눈다.
      And('상품 A의 고유 조회자가 {int}명이고', (_, viewers: number) =>
        givenUniqueViewers(_, 'A', viewers),
      );

      And('상품 B의 고유 조회자가 {int}명이고', (_, viewers: number) =>
        givenUniqueViewers(_, 'B', viewers),
      );

      And('기업 {word}가 상품 {word}의 대시보드 화면을 보고 있고', openDashboardStep);

      When('상품 선택을 상품 {word}로 바꾸면', async (_, name: string) => {
        await selectOption('상품', lookup(PRODUCTS, name).name);
      });

      Then('조회한 사람 \\(표본 수\\) 카드에 {int}명이 보이고', thenViewersCardShows);

      And('수집 기준 줄에 {string}이 보인다', (_, text: string) => {
        expect(screen.getByText(text)).toBeInTheDocument();
      });
    },
  );

  Scenario('고유 조회자 100명 중 15명이 구매하면 전환율은 15%다', ({ Given, And, When, Then }) => {
    Given('상품 {word}의 고유 조회자가 {int}명이고', givenUniqueViewers);

    // 서버는 구매한 사람 수를 고유 조회자로 나눈다. 반복 구매는 구매 횟수에만 더해지고 전환율에는 쓰이지 않는다.
    And('그중 {int}명이 가상 구매를 했고', (_, buyers: number) => {
      changes.push((body) => ({
        ...body,
        core: { ...body.core, uniqueBuyers: buyers, purchases: buyers },
        conversionRate: buyers / body.core.uniqueViewers,
      }));
    });

    And('그중 {int}명은 가상 구매를 {int}번 했다', (_, repeaters: number, times: number) => {
      changes.push((body) => ({
        ...body,
        core: { ...body.core, purchases: body.core.purchases + repeaters * (times - 1) },
      }));
    });

    When('기업 {word}가 상품 {word}의 대시보드를 조회하면', openDashboardStep);

    Then('가상 구매 전환율은 {int}%다', (_, percent: number) => {
      expect(card('가상 구매 전환율').getByText(`${percent.toFixed(1)}%`)).toBeInTheDocument();
    });
  });

  Scenario(
    '고유 조회자가 0명이면 지표 카드 대신 수집 데이터 없음 안내를 보여준다',
    ({ Given, When, Then, And }) => {
      Given('상품 {word}의 고유 조회자가 {int}명이고', givenUniqueViewers);

      When('기업 {word}가 상품 {word}의 대시보드 화면을 열면', async () => {
        await openDashboard();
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

  ScenarioOutline(
    '화면은 전환율을 다시 반올림하지 않고 퍼센트 소수 첫째 자리로 보여준다',
    ({ Given, When, Then }, variables) => {
      Given('상품 {word}의 가상 구매 전환율이 <전환율>이고', () => {
        changes.push((body) => ({ ...body, conversionRate: Number(variables['전환율']) }));
      });

      When('기업 {word}가 상품 {word}의 대시보드 화면을 열면', openDashboardStep);

      Then('가상 구매 전환율 자리에 <표시>가 보인다', () => {
        expect(card('가상 구매 전환율').getByText(variables['표시'])).toBeInTheDocument();
      });
    },
  );

  Scenario(
    '대시보드 고객군 표는 연령대 5구간과 성별 2구간을 정해진 순서로 보이고 조회자가 없는 칸도 빼지 않는다',
    ({ Given, When, Then, And }) => {
      let emptyCells: string[] = [];

      Given(
        '상품 {word}의 대시보드 지표에서 {any}과 {any} 고객군의 고유 조회자가 {int}명이고',
        (_, __: string, first: string, second: string) => {
          emptyCells = [first, second];
          changes.push((body) => ({
            ...body,
            segments: {
              ...body.segments,
              ageGroupGender: emptyCells.reduce(
                (cells, group) => changeCell(cells, group, NO_VIEWERS_CELL),
                body.segments.ageGroupGender,
              ),
            },
          }));
        },
      );

      When('기업 {word}가 상품 {word}의 대시보드 화면을 보면', openDashboardStep);

      Then(
        '고객군 표의 연령대 행은 {any} 순서로 {int}개이고',
        (_, groups: string, count: number) => {
          const labels = segmentTable()
            .getAllByRole('rowheader')
            .map((header) => header.textContent)
            .filter((label) => /^\d+대/.test(label ?? ''));
          expect(labels).toHaveLength(count);
          expect(labels).toEqual(groups.split('·'));
        },
      );

      And('고객군 표의 성별 행은 {any} 순서로 {int}개이고', (_, genders: string, count: number) => {
        const labels = segmentTable()
          .getAllByRole('rowheader')
          .map((header) => header.textContent)
          .filter((label) => !/^\d+대/.test(label ?? ''));
        expect(labels).toHaveLength(count);
        // 화면은 "여성"·"남성"으로 쓰고 `.feature`는 "여"·"남"으로 쓴다.
        expect(labels).toEqual(genders.split('·').map((gender) => `${gender}성`));
      });

      And(
        '연령대×성별 표에 {any}과 {any} 칸이 조회자 {int}명으로 보인다',
        (_, __: string, ___: string, viewers: number) => {
          for (const group of emptyCells) {
            const cell = crossTable().getByRole('cell', { name: new RegExp(escapeRegExp(group)) });
            expect(cell).toHaveTextContent(`n=${viewers}`);
          }
        },
      );
    },
  );

  ScenarioOutline(
    '소표본인 고객군은 대시보드 고객군 표에 "표본 적음"으로 보인다',
    ({ Given, When, Then }, variables) => {
      const isSmallSample = variables['소표본'] === '예';

      Given(
        '상품 {word}의 대시보드 지표에서 20대 고객군의 고유 조회자가 <고유 조회자>명이고 소표본 여부가 <소표본>이고',
        () => {
          changes.push((body) => ({
            ...body,
            segments: {
              ...body.segments,
              ageGroup: changeCell(body.segments.ageGroup, '20대', {
                uniqueViewers: Number(variables['고유 조회자']),
                smallSample: isSmallSample,
              }),
            },
          }));
        },
      );

      When('기업 {word}가 상품 {word}의 대시보드 화면을 보면', openDashboardStep);

      Then('고객군 표의 20대 행에 "표본 적음"이 <표시>', () => {
        const row = within(segmentTable().getByRole('row', { name: /^20대/ }));
        if (variables['표시'] === '보인다') {
          expect(row.getByText('표본 적음')).toBeInTheDocument();
        } else if (variables['표시'] === '보이지 않는다') {
          expect(row.queryByText('표본 적음')).not.toBeInTheDocument();
        } else {
          throw new Error(`연결 코드에 없는 표시: ${variables['표시']}`);
        }
      });
    },
  );

  Scenario(
    '다른 테스트 상품 평균이 없으면 그 줄에 비교 대상 없음을 보인다',
    ({ Given, When, Then }) => {
      Given('상품 {word}의 같은 카테고리 비교에 다른 테스트 상품 평균이 없고', () => {
        changes.push((body) => {
          const baseline = body.proposed?.categoryBaseline;
          if (!baseline) throw new Error('목 지표에 같은 카테고리 비교가 없습니다');
          return {
            ...body,
            proposed: { ...body.proposed, categoryBaseline: { ...baseline, testProducts: null } },
          };
        });
      });

      When('기업 {word}가 상품 {word}의 대시보드 화면을 열면', openDashboardStep);

      Then(
        '상품 간 비교의 다른 테스트 상품 평균 줄에 {string}와 {string}이 보인다',
        (_, value: string, note: string) => {
          const comparison = within(screen.getByRole('region', { name: /^상품 간 비교/ }));
          const row = within(comparison.getByText('다른 테스트 상품 평균').closest('li')!);
          expect(row.getByText(value)).toBeInTheDocument();
          expect(row.getByText(note)).toBeInTheDocument();
        },
      );
    },
  );

  Scenario(
    '대시보드 화면에 표본 수·수집 기간·수집 기준이 함께 보인다',
    ({ Given, And, When, Then }) => {
      Given('오늘이 {any}이고', givenToday);

      And('상품 {word}의 고유 조회자가 {int}명이고', givenUniqueViewers);

      When('기업 {word}가 상품 {word}의 대시보드 화면을 열면', openDashboardStep);

      Then('조회한 사람 \\(표본 수\\) 카드에 {int}명이 보이고', thenViewersCardShows);

      And('기간 선택에 {any}이 보이고', (_, period: string) => {
        expect(screen.getByRole('combobox', { name: '기간' })).toHaveDisplayValue(period);
      });

      And('{string}이 보인다', (_, text: string) => {
        expect(collectionBasisLine(text)).toBeInTheDocument();
      });
    },
  );

  Scenario(
    '고른 기간에 반응이 없으면 고른 기간 일수와 조회자 0명이 보인다',
    ({ Given, And, When, Then }) => {
      Given('오늘이 {any}이고', givenToday);

      And(
        '상품 {word}의 {any}부터 {any}까지 고유 조회자가 {int}명이고',
        (_, __: string, from: string, to: string) => {
          changes.push((body, request) =>
            request.from === from && request.to === to ? withoutReaction(body) : body,
          );
        },
      );

      And('기업 {word}가 상품 {word}의 대시보드 화면을 보고 있고', openDashboardStep);

      When('기간 선택을 {any}로 바꾸면', (_, period: string) => selectOption('기간', period));

      Then('{string}가 보이고', async (_, text: string) => {
        expect(await screen.findByText(text)).toBeInTheDocument();
      });

      And('{string}이 보이고', (_, text: string) => {
        expect(screen.getByText(text)).toBeInTheDocument();
      });

      And('전체 기간 보기 버튼이 보인다', () => {
        expect(screen.getByRole('button', { name: '전체 기간 보기' })).toBeInTheDocument();
      });
    },
  );

  Scenario(
    '대시보드의 조건 선택 칸과 추이 단위 버튼에는 읽을 수 있는 이름이 있다',
    ({ Given, When, Then, And }) => {
      Given('오늘이 {any}이고', givenToday);

      When('기업 {word}가 상품 {word}의 대시보드 화면을 열면', openDashboardStep);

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

      Given('오늘이 {any}이고', givenToday);

      And('기업 {word}가 상품 {word}의 대시보드 화면을 보고 있고', openDashboardStep);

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

    Given('오늘이 {any}이고', givenToday);

    And('기업 {word}가 상품 {word}의 대시보드 화면을 보고 있고', openDashboardStep);

    And('포커스가 주별 버튼에 있고', () => {
      screen.getByRole('button', { name: '주별' }).focus();
      expect(screen.getByRole('button', { name: '주별' })).toHaveFocus();
    });

    // Enter를 누르면 브라우저는 포커스된 버튼에 click을 일으킨다. user-event가 그 변환까지 한다.
    When('Enter 키를 누르면', async () => {
      await user.keyboard('{Enter}');
    });

    Then('주별 버튼이 눌린 상태가 되고 주별 추이가 보인다', async () => {
      expect(screen.getByRole('button', { name: '주별' })).toHaveAttribute('aria-pressed', 'true');
      expect(screen.getByRole('button', { name: '일별' })).toHaveAttribute('aria-pressed', 'false');
      const table = await screen.findByRole('table', { name: '기간별 추이 수치' });
      expect(within(table).getByRole('columnheader', { name: '주' })).toBeInTheDocument();
    });
  });

  ScenarioOutline(
    '차트 수치는 화면 읽기 프로그램이 읽을 수 있는 표로도 제공한다',
    ({ Given, And, When, Then }, variables) => {
      const user = userEvent.setup();
      const target = lookup(TABLE_TARGETS, variables['대상']);
      const viewers = Number(variables['고유 조회자']);
      let unit = 'week';

      Given('오늘이 {any}이고', givenToday);

      And('상품 {word}의 <대상>의 고유 조회자가 <고유 조회자>명이고', () => {
        changes.push((body, request) => target.apply(body, viewers, request.unit));
      });

      And('추이 단위가 일별이고', () => {
        unit = 'day';
      });

      // 화면은 주별로 열린다. 일별 칸을 읽으려면 일별 버튼을 눌러 일별 추이를 받는다(시나리오 Given "추이 단위가 일별이고").
      When('기업 {word}가 상품 {word}의 대시보드 화면을 열면', async () => {
        await openDashboard();
        if (unit === 'day') {
          await user.click(screen.getByRole('button', { name: '일별' }));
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

      And('그 표의 <대상> 줄에서 조회자 <고유 조회자>명을 읽을 수 있다', () =>
        expectViewersInTable(variables['표 제목'], variables['대상'], viewers),
      );
    },
  );
});
