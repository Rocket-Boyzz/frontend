import { describe, expect, it } from 'vitest';
import { parseEmphasis } from './insightEmphasis';

const plain = (text: string) => ({ text, strong: false });
const strong = (text: string) => ({ text, strong: true });

describe('ROC-219 강조 표기(**…**) 파싱', () => {
  it('별표가 없으면 문장 하나 그대로다', () => {
    expect(parseEmphasis('가격 점검 신호는 없습니다.')).toEqual([
      plain('가격 점검 신호는 없습니다.'),
    ]);
    expect(parseEmphasis('')).toEqual([]);
  });

  it('짝이 맞는 **…**는 별표를 지우고 굵게 바꾼다', () => {
    expect(parseEmphasis('300명으로 **판정 가능**하며 끝')).toEqual([
      plain('300명으로 '),
      strong('판정 가능'),
      plain('하며 끝'),
    ]);
  });

  it('문장 처음·끝의 강조와 두 곳의 강조를 읽는다', () => {
    expect(parseEmphasis('**24명**으로 **30명 미만**')).toEqual([
      strong('24명'),
      plain('으로 '),
      strong('30명 미만'),
    ]);
  });

  it('짝이 맞지 않는 별표는 글자 그대로 둔다', () => {
    expect(parseEmphasis('열린 **강조만 있음')).toEqual([plain('열린 **강조만 있음')]);
    expect(parseEmphasis('닫기만 있음**')).toEqual([plain('닫기만 있음**')]);
  });

  it('짝이 하나 남으면 짝이 맞는 곳만 굵게 하고 남은 별표는 그대로 둔다', () => {
    expect(parseEmphasis('**가** 그리고 ** 나')).toEqual([strong('가'), plain(' 그리고 ** 나')]);
  });

  it('별표 하나(*)는 강조가 아니라 글자다', () => {
    expect(parseEmphasis('5*3 = 15, *참고*')).toEqual([plain('5*3 = 15, *참고*')]);
  });

  it('빈 강조(****)는 지우지 않고 글자 그대로 둔다', () => {
    expect(parseEmphasis('****')).toEqual([plain('****')]);
    expect(parseEmphasis('앞 **** 뒤')).toEqual([plain('앞 **** 뒤')]);
    expect(parseEmphasis('앞 ** ** 뒤')).toEqual([plain('앞 ** ** 뒤')]);
  });

  it('강조는 줄 경계를 넘지 않는다', () => {
    expect(parseEmphasis('**첫 줄\n둘째 줄**')).toEqual([plain('**첫 줄\n둘째 줄**')]);
    expect(parseEmphasis('**첫 줄**\n**둘째 줄**')).toEqual([
      strong('첫 줄'),
      plain('\n'),
      strong('둘째 줄'),
    ]);
  });

  it('강조 안의 숫자·기호는 그대로 둔다', () => {
    expect(parseEmphasis('**17.7% (↑)**')).toEqual([strong('17.7% (↑)')]);
  });
});
