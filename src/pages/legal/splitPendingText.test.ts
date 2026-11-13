import { describe, expect, it } from 'vitest';
import { splitPendingText } from './splitPendingText';

describe('splitPendingText (ROC-254)', () => {
  it('ROC-254: [확인 필요]가 없으면 문구 전체를 한 덩어리로 돌려준다', () => {
    expect(splitPendingText('실제 결제와 배송은 일어나지 않습니다.')).toEqual([
      { text: '실제 결제와 배송은 일어나지 않습니다.', isPending: false },
    ]);
  });

  it('ROC-254: 문구 끝의 [확인 필요]를 따로 떼어 표시한다', () => {
    expect(splitPendingText('시행일 [확인 필요]')).toEqual([
      { text: '시행일 ', isPending: false },
      { text: '[확인 필요]', isPending: true },
    ]);
  });

  it('ROC-254: 설명이 붙은 [확인 필요: …]와 그 뒤 글자도 나눈다', () => {
    const parts = splitPendingText('이 약관은 [확인 필요: 시행일]부터 시행합니다.');

    expect(parts).toEqual([
      { text: '이 약관은 ', isPending: false },
      { text: '[확인 필요: 시행일]', isPending: true },
      { text: '부터 시행합니다.', isPending: false },
    ]);
    expect(parts.map((part) => part.text).join('')).toBe(
      '이 약관은 [확인 필요: 시행일]부터 시행합니다.',
    );
  });

  it('ROC-254: 한 문구에 여러 번 있어도 모두 나눈다', () => {
    const pendingTexts = splitPendingText('시행 [확인 필요: 고지 기간] 전, 시행일 [확인 필요]')
      .filter((part) => part.isPending)
      .map((part) => part.text);

    expect(pendingTexts).toEqual(['[확인 필요: 고지 기간]', '[확인 필요]']);
  });

  it('ROC-254: 다른 대괄호 글자는 표시로 보지 않는다', () => {
    expect(splitPendingText('[참고] 내용').every((part) => !part.isPending)).toBe(true);
  });
});
