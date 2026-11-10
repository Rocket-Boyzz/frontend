import type { IntroDraftJob } from './introDraftTypes';
import type { IntroDraftApi } from './useIntroDraft';

/*
 * 설명 초안 목(화면 상태 미리보기용, src/pages/dev). 실제 API 대신 접수·작업 조회를 흉내 낸다.
 * 값은 Figma 예시 문구(50:347 완료 · 50:736 실패 · 193:3640 진행)다. 운영 화면은 api/introDrafts.ts를 쓴다.
 */

export type MockIntroDraftScenario =
  /** 초안을 받았고 검사를 통과했다(Figma 50:347). */
  | 'completed'
  /** 초안을 받았지만 검사에 걸린 표현과 확인할 숫자가 있다(Figma에 없음). */
  | 'completed-with-warnings'
  /** 작업이 FAILED로 끝난다(Figma 50:736). */
  | 'failed'
  /** 끝나지 않고 계속 진행 중이다(Figma 193:3640). */
  | 'running';

const MOCK_JOB_ID = 'job-mock-intro-draft';
const MOCK_DESCRIPTION =
  '고소한 버터풍미로 더욱 맛있는 부드러운 오징어채.\n간편하게 즐기는 영양 간식입니다.';

function jobFor(scenario: MockIntroDraftScenario): IntroDraftJob {
  const base = { jobId: MOCK_JOB_ID, type: 'intro_draft', status: 'RUNNING' } as const;
  switch (scenario) {
    case 'completed':
      return {
        ...base,
        status: 'COMPLETED',
        traceId: 'run-demo02',
        result: {
          attempts: 1,
          description: MOCK_DESCRIPTION,
          productCheck: { result: 'pass', hits: [] },
          unknownNumbers: [],
        },
      };
    case 'completed-with-warnings':
      return {
        ...base,
        status: 'COMPLETED',
        traceId: 'run-demo04',
        result: {
          attempts: 2,
          description: `${MOCK_DESCRIPTION} 오징어 90% 함유.`,
          productCheck: {
            result: 'fail',
            hits: [
              { type: 'brand', text: '비비고' },
              { type: 'unrelated', text: '여행 상품' },
            ],
          },
          unknownNumbers: ['90%'],
        },
      };
    case 'failed':
      return {
        ...base,
        status: 'FAILED',
        traceId: 'run-demo03',
        error: {
          code: 'AI_UNAVAILABLE',
          message: '2회 다시 시도했지만 실패했어요.',
          details: { traceId: 'run-demo03' },
        },
      };
    case 'running':
      return base;
  }
}

/** 접수는 바로 되고, 작업 조회는 시나리오대로 응답한다. running이면 계속 RUNNING이다. */
export function createMockIntroDraftApi(scenario: MockIntroDraftScenario): IntroDraftApi {
  return {
    submit: () =>
      Promise.resolve({
        jobId: MOCK_JOB_ID,
        type: 'intro_draft',
        status: 'CREATED',
        statusUrl: `/api/v1/ai-jobs/${MOCK_JOB_ID}`,
      }),
    getJob: () => Promise.resolve(jobFor(scenario)),
  };
}
