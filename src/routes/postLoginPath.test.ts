import { describe, expect, it } from 'vitest';
import { isSafeInternalPath, resolvePostLoginPath } from './postLoginPath';

describe('resolvePostLoginPath (ROC-27)', () => {
  it('ROC-27: from이 없으면 역할 기본 화면', () => {
    expect(resolvePostLoginPath('company', null)).toBe('/biz/admin');
    expect(resolvePostLoginPath('operator', { other: 1 })).toBe('/admin');
  });

  it('ROC-27: from이 있으면 경로·검색어·해시까지 그대로 돌아간다', () => {
    const state = { from: { pathname: '/shop', search: '?category=1', hash: '#top' } };

    expect(resolvePostLoginPath('consumer', state)).toBe('/shop?category=1#top');
  });

  it('ROC-27: 외부 주소로 읽히는 from은 무시한다', () => {
    expect(resolvePostLoginPath('consumer', { from: { pathname: '//evil.example' } })).toBe(
      '/home',
    );
  });
});

describe('isSafeInternalPath (ROC-27)', () => {
  it.each([
    ['/home', true],
    ['/biz/admin?x=1', true],
    ['//evil.example', false],
    ['/\\evil.example', false],
    ['https://evil.example', false],
    ['', false],
    [undefined, false],
  ])('ROC-27: %s → %s', (path, expected) => {
    expect(isSafeInternalPath(path)).toBe(expected);
  });

  // URL 해석기는 탭·줄바꿈을 지우므로 '/\t/evil.example'은 '//evil.example'(다른 사이트)로 읽힌다.
  it.each([
    ['탭', '/\t/evil.example'],
    ['줄바꿈', '/\n/evil.example'],
    ['캐리지 리턴', '/\r/evil.example'],
    ['탭 뒤 역슬래시', '/\t\\evil.example'],
  ])('ROC-27: 제어 문자(%s)를 끼워 외부 주소로 읽히는 경로는 막는다', (_name, path) => {
    expect(isSafeInternalPath(path)).toBe(false);
  });
});
