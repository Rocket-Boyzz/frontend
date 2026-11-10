import type { AuthSource, AuthState } from '../types';

/**
 * 개발 전용 인증 Mock. 실제 로그인 연동 전에 역할별 화면을 확인하려고 쓴다.
 * main.tsx에서 개발 서버 + VITE_DEV_AUTH_MOCK=true일 때만 동적으로 불러오므로 배포 번들에 들어가지 않는다.
 */
export const DEV_AUTH_STORAGE_KEY = 'naeil.devAuthMock';

export const DEV_AUTH_PRESETS = {
  anonymous: { label: '비로그인', state: { status: 'anonymous' } },
  consumerIncomplete: {
    label: '소비자 (프로필 미완성)',
    state: { status: 'authenticated', role: 'consumer', profileComplete: false },
  },
  consumerComplete: {
    label: '소비자 (프로필 완성)',
    state: { status: 'authenticated', role: 'consumer', profileComplete: true },
  },
  company: { label: '기업', state: { status: 'authenticated', role: 'company' } },
  operator: { label: '운영자', state: { status: 'authenticated', role: 'operator' } },
} as const satisfies Record<string, { label: string; state: AuthState }>;

export type DevAuthPresetKey = keyof typeof DEV_AUTH_PRESETS;

const DEFAULT_PRESET: DevAuthPresetKey = 'anonymous';

function isPresetKey(value: unknown): value is DevAuthPresetKey {
  return typeof value === 'string' && Object.hasOwn(DEV_AUTH_PRESETS, value);
}

function readPresetKey(): DevAuthPresetKey {
  try {
    const storedValue = window.localStorage.getItem(DEV_AUTH_STORAGE_KEY);
    return isPresetKey(storedValue) ? storedValue : DEFAULT_PRESET;
  } catch (error) {
    console.warn('[dev auth] localStorage를 읽지 못해 비로그인 상태로 시작합니다.', error);
    return DEFAULT_PRESET;
  }
}

const listeners = new Set<() => void>();
let currentPresetKey = readPresetKey();

function notifyListeners() {
  listeners.forEach((listener) => listener());
}

function handleStorageChange(event: StorageEvent) {
  if (event.key !== DEV_AUTH_STORAGE_KEY) return;
  currentPresetKey = readPresetKey();
  notifyListeners();
}

export function getDevAuthPresetKey(): DevAuthPresetKey {
  return currentPresetKey;
}

export function setDevAuthPreset(presetKey: DevAuthPresetKey) {
  currentPresetKey = presetKey;
  try {
    window.localStorage.setItem(DEV_AUTH_STORAGE_KEY, presetKey);
  } catch (error) {
    console.warn(
      '[dev auth] localStorage에 저장하지 못했습니다. 새로고침하면 초기화됩니다.',
      error,
    );
  }
  notifyListeners();
}

export const devAuthSource: AuthSource = {
  // 프리셋 객체는 고정이라 같은 상태면 같은 참조를 돌려준다(useSyncExternalStore 요구 사항).
  getSnapshot: () => DEV_AUTH_PRESETS[currentPresetKey].state,
  subscribe(listener) {
    if (listeners.size === 0) window.addEventListener('storage', handleStorageChange);
    listeners.add(listener);
    return () => {
      listeners.delete(listener);
      if (listeners.size === 0) window.removeEventListener('storage', handleStorageChange);
    };
  },
};
