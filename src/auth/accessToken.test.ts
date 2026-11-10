import { describe, expect, it } from 'vitest';
import { decodeAccessToken } from './accessToken';

function base64Url(value: string): string {
  const bytes = new TextEncoder().encode(value);
  const binary = Array.from(bytes, (byte) => String.fromCharCode(byte)).join('');
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function makeToken(payload: unknown): string {
  const header = base64Url(JSON.stringify({ alg: 'HS256', typ: 'JWT' }));
  return `${header}.${base64Url(JSON.stringify(payload))}.signature`;
}

const VALID_PAYLOAD = {
  sub: '0b6f5a5e-1c2d-4e3f-8a9b-0c1d2e3f4a5b',
  typ: 'access',
  role: 'company',
  exp: 1_793_000_000,
  iat: 1_792_998_200,
};

describe('decodeAccessToken (ROC-30)', () => {
  it('ROC-30: payload의 계정 id(sub)·역할·만료 시각을 읽는다', () => {
    expect(decodeAccessToken(makeToken(VALID_PAYLOAD))).toEqual({
      accountId: VALID_PAYLOAD.sub,
      role: 'company',
      expiresAt: VALID_PAYLOAD.exp,
    });
  });

  it.each(['consumer', 'company', 'operator'] as const)('ROC-30: 역할 %s를 읽는다', (role) => {
    expect(decodeAccessToken(makeToken({ ...VALID_PAYLOAD, role }))?.role).toBe(role);
  });

  it('ROC-30: base64url 문자(-, _)와 패딩 없는 payload도 읽는다', () => {
    // '?'·'>'가 섞인 값은 base64로 바꾸면 '/'·'+'가 나와 base64url에서 '_'·'-'가 된다.
    const token = makeToken({ ...VALID_PAYLOAD, sub: 'id??>>id' });

    expect(token.split('.')[1]).toMatch(/[-_]/);
    expect(decodeAccessToken(token)?.accountId).toBe('id??>>id');
  });

  it.each([
    ['세 조각이 아님', 'abc.def'],
    ['payload가 base64가 아님', 'a.@@@.c'],
    ['payload가 JSON이 아님', `a.${base64Url('not json')}.c`],
    ['payload가 객체가 아님', `a.${base64Url('"text"')}.c`],
  ])('ROC-30: 형식이 잘못되면(%s) null', (_, token) => {
    expect(decodeAccessToken(token)).toBeNull();
  });

  it.each([
    ['sub 없음', { ...VALID_PAYLOAD, sub: undefined }],
    ['sub가 빈 문자열', { ...VALID_PAYLOAD, sub: '' }],
    ['알 수 없는 역할', { ...VALID_PAYLOAD, role: 'admin' }],
    ['access 토큰이 아님', { ...VALID_PAYLOAD, typ: 'refresh' }],
    ['exp가 숫자가 아님', { ...VALID_PAYLOAD, exp: '1793000000' }],
  ])('ROC-30: 필요한 값이 맞지 않으면(%s) null', (_, payload) => {
    expect(decodeAccessToken(makeToken(payload))).toBeNull();
  });
});
