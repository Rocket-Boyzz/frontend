import { renderHook } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { anonymousAuthSource } from './staticAuthSource';
import { useAuth } from './useAuth';

describe('기본 인증 공급자', () => {
  it('anonymousAuthSource는 비로그인 상태를 돌려준다', () => {
    expect(anonymousAuthSource.getSnapshot()).toEqual({ status: 'anonymous' });
  });

  it('AuthProvider 없이 useAuth를 쓰면 비로그인 상태다', () => {
    const { result } = renderHook(() => useAuth());

    expect(result.current).toEqual({ status: 'anonymous' });
  });
});
