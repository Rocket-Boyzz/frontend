import { afterEach, describe, expect, it } from 'vitest';
import { mockApi } from '../test/mockApi';
import categoryLowerCheckPrice from '../test/backendResponses/categoryLowerCheckPrice.json';
import categoryNoBaselineProducts from '../test/backendResponses/categoryNoBaselineProducts.json';
import categoryNull from '../test/backendResponses/categoryNull.json';
import { getProductMetrics } from './productMetrics';

/*
 * ROC-60 backend ROC-199·ROC-205가 확정한 지표 응답(GET /company/products/{id}/metrics?unit=week)을 파서가 그대로 읽는지 고정한다.
 * src/test/backendResponses/*.json은 backend origin/develop(97bb3ac, ROC-235까지)을 로컬 Postgres로 띄워 실제로 받은 본문이다(값은 시드 데이터).
 * 손으로 만든 픽스처(src/test/proposedWire.ts)와 달리 서버가 실제로 보내는 모양 그대로라서, 서버 응답이 바뀌면 여기서 먼저 깨진다:
 * - Spring 기본 직렬화라 null 필드도 키가 남는다(conversionInterval: null, testProducts: null).
 * - BigDecimal은 JSON 숫자다(0.5, 1, 0.225).
 * - 이 프런트가 아직 읽지 않는 키(proposed.segmentRatios·keyTargetGap, ROC-212)가 와도 거절하지 않는다.
 */

const PRODUCT_ID = '19ba8a12-9850-4ed6-a583-dacb4979182b';
const QUERY = { from: '2026-10-20', to: '2026-11-10', unit: 'week' } as const;

let server: ReturnType<typeof mockApi> | undefined;

afterEach(() => {
  server?.restore();
  server = undefined;
});

async function fetchWith(data: unknown) {
  server = mockApi(() => ({ status: 200, data }));
  return getProductMetrics(PRODUCT_ID, QUERY);
}

/** 실제 응답의 categoryBaseline만 바꾼 본문. 바꾼 값도 서버가 만들 수 있는 모양이다(조합은 시드로 받아 확인한 값). */
function withBaseline(categoryBaseline: unknown) {
  return {
    ...categoryLowerCheckPrice,
    proposed: { ...categoryLowerCheckPrice.proposed, categoryBaseline },
  };
}

describe('getProductMetrics: backend가 실제로 보낸 응답(ROC-60)', () => {
  it('ROC-60: 낮음 판정 응답(기존 평균 60명, 다른 기업 2곳 미만)을 categoryBaseline·판정 카드까지 읽는다', async () => {
    const metrics = await fetchWith(categoryLowerCheckPrice);

    expect(metrics.core).toMatchObject({
      uniqueViewers: 120,
      uniqueBuyers: 12,
      smallSample: false,
    });
    expect(metrics.conversionRate).toBe(0.1);
    expect(metrics.proposed?.categoryBaseline).toEqual({
      categoryName: '햄버거',
      conversionRate: 0.5,
      conversionInterval: { lower: 0.377, upper: 0.623 },
      uniqueViewers: 60,
      smallSample: false,
      ratio: 0.2,
      judgement: { code: 'lower', tone: 'caution', label: '낮음' },
      // 다른 기업 테스트 상품이 2곳 미만이면 서버가 null을 준다(키는 남는다).
      testProducts: null,
    });
  });

  it('ROC-60: 판정 카드 5장은 key로 찾는다(category는 categoryBaseline.judgement와 같은 값, price는 서버 판정 그대로)', async () => {
    const { proposed } = await fetchWith(categoryLowerCheckPrice);
    const byKey = (key: string) => proposed?.judgements?.find((card) => card.key === key);

    expect(proposed?.judgements?.map((card) => card.key)).toEqual([
      'sample',
      'category',
      'trend',
      'target',
      'price',
    ]);
    expect(byKey('category')?.judgement).toEqual(proposed?.categoryBaseline?.judgement);
    expect(byKey('category')?.label).toBe('카테고리 대비 반응');
    expect(byKey('price')?.judgement).toEqual({
      code: 'check_price',
      tone: 'caution',
      label: '가격 먼저 점검',
    });
    // 문구는 서버 임시 문구라 화면이 그대로 쓴다. 파서도 가공하지 않는다.
    expect(byKey('price')?.basis).toBe(
      '카테고리 대비 반응이 낮고, 카테고리 중앙값 대비 가격 차이 22.5%가 점검 기준 15% 이상이라 가격을 먼저 점검해 볼 수 있습니다.',
    );
    expect(proposed?.pricePosition).toEqual({
      diffRate: 0.225,
      medianPrice: 4083,
      p25Price: 3958,
      p75Price: 4167,
      unitPrice: 5000,
      amountUnit: 'g',
    });
  });

  it('ROC-60: 응답에 최상위 comparison이 없고(ADR-049 결정 8), 아직 읽지 않는 proposed 키(segmentRatios·keyTargetGap)는 무시한다', async () => {
    expect('comparison' in categoryLowerCheckPrice).toBe(false);
    expect(categoryLowerCheckPrice.proposed).toHaveProperty('segmentRatios');
    expect(categoryLowerCheckPrice.proposed).toHaveProperty('keyTargetGap');

    const { proposed } = await fetchWith(categoryLowerCheckPrice);

    expect(proposed).toBeDefined();
    expect(proposed).not.toHaveProperty('segmentRatios');
    expect(proposed).not.toHaveProperty('keyTargetGap');
    expect(Object.keys(proposed ?? {}).sort()).toEqual(
      [
        'categoryBaseline',
        'conversionInterval',
        'impression',
        'judgements',
        'keyTargetGroups',
        'previous',
        'pricePosition',
        'sample',
        'segmentIntervals',
        'trendIntervals',
      ].sort(),
    );
  });

  it('ROC-60: 비교할 기존 상품이 없고 이 상품도 소표본이면 객체는 오고 평균·ratio·구간이 null(구간은 키를 두지 않음), 판정은 보류다', async () => {
    const { proposed, core } = await fetchWith(categoryNoBaselineProducts);

    expect(core.smallSample).toBe(true);
    expect(proposed?.categoryBaseline).toEqual({
      categoryName: '핫도그',
      conversionRate: null,
      uniqueViewers: 0,
      smallSample: true,
      ratio: null,
      judgement: { code: 'insufficient', tone: 'neutral', label: '판정 보류' },
      testProducts: null,
    });
    expect(proposed?.categoryBaseline).not.toHaveProperty('conversionInterval');
    // 상품 전체 표본이 적으면 표본 충분도는 판정 보류(caution)다. 비교 판정(neutral)과 tone이 다르다.
    expect(proposed?.sample?.judgement).toEqual({
      code: 'insufficient',
      tone: 'caution',
      label: '판정 보류',
    });
  });

  it('ROC-60: 카테고리가 세부 카테고리가 아니면 categoryBaseline은 null이고 키가 없다. 나머지 블록과 판정 카드(category 판정 보류)는 그대로 읽는다', async () => {
    expect(categoryNull.proposed.categoryBaseline).toBeNull();

    const { proposed } = await fetchWith(categoryNull);

    expect(proposed).not.toHaveProperty('categoryBaseline');
    expect(proposed?.sample?.judgement.code).toBe('preliminary');
    expect(proposed?.judgements?.find((card) => card.key === 'category')?.judgement).toEqual({
      code: 'insufficient',
      tone: 'neutral',
      label: '판정 보류',
    });
  });

  it('ROC-60: 높음 판정에 다른 기업 테스트 상품 평균과 두 평균의 구간이 오면 모두 읽는다', async () => {
    const { proposed } = await fetchWith(
      withBaseline({
        categoryName: '피자',
        conversionRate: 0.225,
        conversionInterval: { lower: 0.173, upper: 0.288 },
        uniqueViewers: 200,
        smallSample: false,
        ratio: 1.78,
        judgement: { code: 'higher', tone: 'positive', label: '높음' },
        testProducts: {
          conversionRate: 0.2,
          conversionInterval: { lower: 0.138, upper: 0.28 },
          uniqueViewers: 120,
          smallSample: false,
        },
      }),
    );

    expect(proposed?.categoryBaseline).toMatchObject({
      ratio: 1.78,
      judgement: { code: 'higher', tone: 'positive', label: '높음' },
      testProducts: {
        conversionRate: 0.2,
        conversionInterval: { lower: 0.138, upper: 0.28 },
        uniqueViewers: 120,
        smallSample: false,
      },
    });
  });

  it('ROC-60: 기존 상품 조회자가 소표본이면 값과 구간은 오고 판정만 보류다(smallSample true)', async () => {
    const { proposed } = await fetchWith(
      withBaseline({
        categoryName: '만두/딤섬',
        conversionRate: 0.2,
        conversionInterval: { lower: 0.081, upper: 0.416 },
        uniqueViewers: 20,
        smallSample: true,
        ratio: 1,
        judgement: { code: 'insufficient', tone: 'neutral', label: '판정 보류' },
        testProducts: null,
      }),
    );

    expect(proposed?.categoryBaseline).toMatchObject({
      conversionRate: 0.2,
      conversionInterval: { lower: 0.081, upper: 0.416 },
      uniqueViewers: 20,
      smallSample: true,
      ratio: 1,
      judgement: { code: 'insufficient', tone: 'neutral', label: '판정 보류' },
    });
  });

  it('ROC-60: 다른 기업 평균이 1(100%)이고 구간 상한이 1이어도 받는다(구매자가 조회자 이상이면 1을 넘을 수도 있다)', async () => {
    const { proposed } = await fetchWith(
      withBaseline({
        categoryName: '샐러드',
        conversionRate: 0.2,
        conversionInterval: { lower: 0.15, upper: 0.261 },
        uniqueViewers: 200,
        smallSample: false,
        ratio: 1,
        judgement: { code: 'similar', tone: 'neutral', label: '비슷' },
        testProducts: {
          conversionRate: 1,
          conversionInterval: { lower: 0.839, upper: 1 },
          uniqueViewers: 20,
          smallSample: true,
        },
      }),
    );

    expect(proposed?.categoryBaseline?.testProducts).toEqual({
      conversionRate: 1,
      conversionInterval: { lower: 0.839, upper: 1 },
      uniqueViewers: 20,
      smallSample: true,
    });
    expect(proposed?.categoryBaseline?.judgement.code).toBe('similar');
  });

  it('ROC-54·ROC-60: 실제 응답에서 categoryBaseline 필수 필드가 틀려도 그 블록만 비우고 지표와 다른 proposed 블록은 받는다', async () => {
    const { proposed, core } = await fetchWith(
      withBaseline({ categoryName: '햄버거', ratio: 0.2 }),
    );

    expect(core.uniqueViewers).toBe(120);
    expect(proposed).not.toHaveProperty('categoryBaseline');
    expect(proposed?.pricePosition?.unitPrice).toBe(5000);
    expect(proposed?.judgements).toHaveLength(5);
  });
});
