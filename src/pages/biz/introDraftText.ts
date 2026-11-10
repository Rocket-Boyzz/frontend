import type { AnalysisAgentStatus, AiJobError } from './ideaAnalysisTypes';
import type { IntroDraftHit, IntroDraftResult } from './introDraftTypes';
import type { IntroDraftState } from './useIntroDraft';

/*
 * SCR-019 설명 초안 문구. Figma 193:3440(대기)·193:3640(진행)·50:347(완료)·50:736(실패)의 문구를 그대로 쓴다.
 * Figma에 없는 것(검사 미통과, 확인할 숫자, 실행 ID 없는 실패, 덮어쓰기 확인)은 같은 말투로 정했다.
 */

export const INTRO_DRAFT_BUTTON_LABEL = '설명 초안 만들기';
export const INTRO_DRAFT_RUNNING_BUTTON_LABEL = '초안 만드는 중…';
export const INTRO_DRAFT_PANEL_TITLE = '2차 · 설명 초안 에이전트';
export const INTRO_DRAFT_AGENT_NAME = '설명 초안 에이전트';
export const INTRO_DRAFT_RETRY_LABEL = '다시 시도';

/** 상세 설명 칸 자리표시. 진행 중·실패 때는 Figma(193:3640·50:736)가 바뀐다. */
export const DESCRIPTION_PLACEHOLDER = '직접 쓰거나 ‘설명 초안 만들기’로 초안을 받아 보세요.';
const DESCRIPTION_PLACEHOLDER_RUNNING = '초안을 쓰는 중…';
const DESCRIPTION_PLACEHOLDER_FAILED = '직접 작성하거나, 잠시 뒤 설명 초안을 다시 만들어 보세요.';

export function descriptionPlaceholder(state: IntroDraftState): string {
  if (state.status === 'running') return DESCRIPTION_PLACEHOLDER_RUNNING;
  if (state.status === 'failed') return DESCRIPTION_PLACEHOLDER_FAILED;
  return DESCRIPTION_PLACEHOLDER;
}

export const INTRO_DRAFT_RUNNING_NOTICE =
  '설명 초안을 쓰고 있어요 · 상품 정보와 금지어를 함께 확인하는 중이에요. 보통 10초 안에 끝나요.';
/** 실패 안내. 직접 작성하는 길과 입력이 남아 있음을 알린다(AIR-015). */
export const INTRO_DRAFT_FAILED_NOTICE =
  '설명 초안을 만들지 못했어요. 상세 설명을 직접 작성해 주세요. 입력한 상품 정보는 그대로 남아 있어요.';

export const INTRO_DRAFT_REPLACE_TITLE = '쓴 내용을 초안으로 바꿀까요?';
export const INTRO_DRAFT_REPLACE_DESCRIPTION =
  '상품 상세 설명 칸에 쓴 내용이 새 초안으로 바뀌어요. 바꾸지 않으면 쓴 내용이 그대로 남아요.';
export const INTRO_DRAFT_REPLACE_CONFIRM = '초안으로 바꾸기';
export const INTRO_DRAFT_REPLACE_CANCEL = '그대로 두기';

const AGENT_BASE_DESCRIPTION =
  '기업이 입력한 설명과 상품 정보로 소비자용 소개문 초안을 씁니다. 가격·용량은 바꾸지 않습니다.';

/** 서버 hits의 type(brand·profanity·political·demeaning·unrelated)을 안내에 붙이는 말. 모르는 type은 붙이지 않는다. */
const HIT_TYPE_LABELS: Readonly<Record<string, string>> = {
  brand: '브랜드명·상표',
  profanity: '욕설',
  political: '정치 표현',
  demeaning: '비하 표현',
  unrelated: '상품과 무관한 내용',
};

/** 같은 단어는 한 번만 쓴다. 종류가 있으면 뒤에 붙인다. */
function hitLabels(hits: readonly IntroDraftHit[]): string[] {
  const seen = new Set<string>();
  const labels: string[] = [];
  for (const { type, text } of hits) {
    if (seen.has(text)) continue;
    seen.add(text);
    const typeLabel = HIT_TYPE_LABELS[type];
    labels.push(typeLabel ? `‘${text}’(${typeLabel})` : `‘${text}’`);
  }
  return labels;
}

/** 검사 통과 안내(Figma 50:347). 실행 ID가 없으면 그 부분을 뺀다. */
export function introDraftPassedText(traceId: string | undefined): string {
  const runId = traceId ? ` · 실행 ID ${traceId}` : '';
  return `초안 금지어 검사 통과${runId} · 생성된 초안의 사실과 표현을 확인하고 고쳐 주세요.`;
}

/** 검사 미통과 경고(Figma 없음). 초안은 채우되 걸린 표현을 알리고 통과로 표시하지 않는다. */
export function introDraftFailedCheckText(
  hits: readonly IntroDraftHit[],
  traceId: string | undefined,
): string {
  const words = hitLabels(hits);
  const found = words.length > 0 ? `: ${words.join(', ')}` : '';
  const runId = traceId ? ` · 실행 ID ${traceId}` : '';
  return `초안에 수정이 필요한 표현이 있어요${found}${runId} · 고친 뒤 최종 미리보기에서 다시 검사합니다.`;
}

/** 입력하지 않은 숫자 확인 안내(AC-05, Figma 없음). */
export function introDraftUnknownNumbersText(numbers: readonly string[]): string {
  const quoted = numbers.map((value) => `‘${value}’`).join(', ');
  return `입력하지 않은 숫자가 초안에 있어요: ${quoted} · 사실과 맞는지 확인하고, 아니면 고쳐 주세요.`;
}

export interface IntroDraftAgentView {
  status: AnalysisAgentStatus;
  description: string;
}

/** 실패한 작업의 에이전트 줄 설명(Figma 50:736). 서버 문구가 있으면 뒤에 붙이고 실행 ID는 · 뒤에 쓴다. */
function failedDescription(error: AiJobError): string {
  return `소개문 초안을 만들지 못했어요.${introDraftFailedDetail(error)}`;
}

/**
 * 실패한 작업의 서버 문구와 실행 ID(앞에 공백). 에이전트 줄 설명에 붙고,
 * 에이전트 카드가 없는 모바일(53:1312)에서는 실패 안내 상자 안에서 같은 내용을 보인다.
 */
export function introDraftFailedDetail(error: AiJobError): string {
  const traceId = error.details?.traceId;
  const message = error.message ? ` ${error.message}` : '';
  const runId = typeof traceId === 'string' ? ` · 실행 ID ${traceId}` : '';
  return `${message}${runId}`;
}

/** 상태에 맞는 에이전트 줄(Figma Agent Row 29:153). */
export function introDraftAgentView(state: IntroDraftState): IntroDraftAgentView {
  switch (state.status) {
    case 'idle':
      return {
        status: 'waiting',
        description:
          '상품 정보와 설명을 바탕으로 소비자용 소개문 초안을 씁니다. 가격·용량은 바꾸지 않습니다.',
      };
    case 'running':
      return { status: 'running', description: '소개문 초안 작성 중 · 금지어 검사 대기' };
    case 'completed':
      return {
        status: 'done',
        description: `${AGENT_BASE_DESCRIPTION} · 소개문 초안 작성 · ${checkSummary(state.result)}`,
      };
    case 'failed':
      return { status: 'error', description: failedDescription(state.error) };
  }
}

function checkSummary(result: IntroDraftResult): string {
  return result.productCheck.result === 'pass'
    ? '금지어 검사 통과'
    : '금지어 검사에서 수정할 표현이 나왔어요';
}
