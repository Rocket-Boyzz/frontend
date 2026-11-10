import { describe, expect, it } from 'vitest';
import {
  introDraftAgentView,
  introDraftFailedCheckText,
  introDraftPassedText,
  introDraftUnknownNumbersText,
} from './introDraftText';

describe('ROC-262 설명 초안 문구', () => {
  it('검사 통과 안내는 실행 ID가 있을 때만 그 부분을 쓴다(Figma 50:347)', () => {
    expect(introDraftPassedText('run-demo02')).toBe(
      '초안 금지어 검사 통과 · 실행 ID run-demo02 · 생성된 초안의 사실과 표현을 확인하고 고쳐 주세요.',
    );
    expect(introDraftPassedText(undefined)).toBe(
      '초안 금지어 검사 통과 · 생성된 초안의 사실과 표현을 확인하고 고쳐 주세요.',
    );
  });

  it('검사 미통과 경고는 같은 표현을 한 번만 쓰고 모르는 종류는 종류 없이 쓴다', () => {
    const text = introDraftFailedCheckText(
      [
        { type: 'brand', text: '농심' },
        { type: 'brand', text: '농심' },
        { type: 'new-type', text: '그 표현' },
      ],
      undefined,
    );

    expect(text).toBe(
      '초안에 수정이 필요한 표현이 있어요: ‘농심’(브랜드명·상표), ‘그 표현’ · 고친 뒤 최종 미리보기에서 다시 검사합니다.',
    );
    expect(text).not.toContain('검사 통과');
  });

  it('확인할 숫자는 모두 따옴표로 묶어 나열한다', () => {
    expect(introDraftUnknownNumbersText(['90%', '3개'])).toBe(
      '입력하지 않은 숫자가 초안에 있어요: ‘90%’, ‘3개’ · 사실과 맞는지 확인하고, 아니면 고쳐 주세요.',
    );
  });

  it('에이전트 줄은 상태마다 Figma 칩과 문구를 쓴다', () => {
    expect(introDraftAgentView({ status: 'idle' }).status).toBe('waiting');
    expect(introDraftAgentView({ status: 'running' })).toEqual({
      status: 'running',
      description: '소개문 초안 작성 중 · 금지어 검사 대기',
    });
    expect(
      introDraftAgentView({
        status: 'completed',
        result: {
          description: '초안',
          productCheck: { result: 'pass', hits: [] },
          unknownNumbers: [],
        },
      }),
    ).toEqual({
      status: 'done',
      description:
        '기업이 입력한 설명과 상품 정보로 소비자용 소개문 초안을 씁니다. 가격·용량은 바꾸지 않습니다. · 소개문 초안 작성 · 금지어 검사 통과',
    });
    expect(
      introDraftAgentView({
        status: 'failed',
        error: { code: 'AI_UNAVAILABLE', message: '', details: { traceId: 'run-demo03' } },
      }),
    ).toEqual({
      status: 'error',
      description: '소개문 초안을 만들지 못했어요. · 실행 ID run-demo03',
    });
  });
});
