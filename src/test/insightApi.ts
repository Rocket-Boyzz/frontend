import { ApiError } from '../api/apiError';
import { MOCK_COMPANY_PRODUCTS, MOCK_TODAY } from '../pages/dashboard/dashboardMocks';
import { productPeriodOptions } from '../pages/dashboard/dashboardPeriods';
import type { DashboardPeriod } from '../pages/dashboard/dashboardTypes';
import {
  createMockInsightApi,
  createMockInsightHistoryApi,
  createMockInsightRecords,
  type MockInsightRecords,
} from '../pages/insights/insightMocks';
import { errorBody, type MockApiCall, type MockApiReply } from './mockApi';

const SUBMIT_URL = /^\/company\/products\/([^/?]+)\/insights$/;
const HISTORY_LIST_URL = /^\/company\/products\/([^/?]+)\/insights\?(.*)$/;
const HISTORY_DETAIL_URL = /^\/company\/products\/([^/?]+)\/insights\/([^/?]+)$/;
const JOB_URL = /^\/ai-jobs\/([^/?]+)$/;

/** 요청의 기간을 그 상품의 기간 선택지에서 찾는다(목 API는 기간 id로 동작한다). 없는 기간이면 id만 임의로 둔다. */
function periodOf(productId: string, from: string, to: string): DashboardPeriod {
  const product = MOCK_COMPANY_PRODUCTS.find((item) => item.id === productId);
  const found = product
    ? productPeriodOptions(product, MOCK_TODAY).find((p) => p.from === from && p.to === to)
    : undefined;
  return found ?? { id: `${from}~${to}`, from, to };
}

/** ApiError를 서버 오류 응답으로 바꾼다. */
function errorReply(error: unknown): MockApiReply {
  if (!(error instanceof ApiError) || error.status === null) throw error;
  return { status: error.status, data: errorBody(error.code, error.message) };
}

/**
 * 인사이트 가짜 서버(ROC-62). 목 API(createMockInsightApi·createMockInsightHistoryApi)의 동작을 서버 응답 모양으로 돌려줘서
 * 실제 API 함수(api/insights.ts)와 화면을 함께 거치게 한다. 인사이트 요청이 아니면 undefined를 돌려준다.
 * 호출마다 새 목 API를 만들므로 작업 상태는 가짜 서버마다 따로다.
 * 서버처럼(ROC-222) 오늘 행이 있는지로 목록의 canCreateToday·regenerableAt을 계산하고, 같은 날 같은 상품·기간을 다시 접수하면
 * 새로 만들지 않고 202 COMPLETED + regenerableAt으로 그 결과를 돌려준다. "오늘"은 records.now(서버 시계)로 정하므로,
 * 테스트가 브라우저 시계와 다른 서버 시계를 넘겨 PC 시계가 틀린 상황을 만들 수 있다.
 */
export function createInsightApiReply({
  records = createMockInsightRecords(),
}: { records?: MockInsightRecords } = {}) {
  const jobApi = createMockInsightApi({ records });
  const historyApi = createMockInsightHistoryApi({ records });

  return async function insightApiReply(call: MockApiCall): Promise<MockApiReply | undefined> {
    const decode = decodeURIComponent;
    try {
      if (call.method === 'POST') {
        const match = SUBMIT_URL.exec(call.url);
        if (!match) return undefined;
        const { from, to } = call.body as { from: string; to: string };
        const productId = decode(match[1]);
        const accepted = await jobApi.submit({ productId, period: periodOf(productId, from, to) });
        return { status: 202, data: accepted };
      }
      const job = JOB_URL.exec(call.url);
      if (job) return { status: 200, data: await jobApi.getJob(decode(job[1])) };
      const list = HISTORY_LIST_URL.exec(call.url);
      if (list) {
        const params = new URLSearchParams(list[2]);
        const from = params.get('from') ?? '';
        const to = params.get('to') ?? '';
        const productId = decode(list[1]);
        const { items, canCreateToday, regenerableAt } = await historyApi.list({
          productId,
          period: periodOf(productId, from, to),
        });
        return {
          status: 200,
          data: { from, to, items, canCreateToday, ...(regenerableAt && { regenerableAt }) },
        };
      }
      const detail = HISTORY_DETAIL_URL.exec(call.url);
      if (detail) {
        const result = await historyApi.get({
          productId: decode(detail[1]),
          insightId: decode(detail[2]),
        });
        return { status: 200, data: result };
      }
      return undefined;
    } catch (error) {
      return errorReply(error);
    }
  };
}
