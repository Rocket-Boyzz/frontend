import { useSyncExternalStore } from 'react';
import {
  DEV_AUTH_PRESETS,
  type DevAuthPresetKey,
  devAuthSource,
  getDevAuthPresetKey,
  setDevAuthPreset,
} from './devAuthSource';

const PRESET_KEYS = Object.keys(DEV_AUTH_PRESETS) as DevAuthPresetKey[];

/** 화면 구석에서 Mock 인증 상태를 바꾸는 개발 전용 패널. */
export function DevAuthPanel() {
  const currentPresetKey = useSyncExternalStore(devAuthSource.subscribe, getDevAuthPresetKey);

  return (
    <aside
      aria-label="개발용 인증 전환"
      className="fixed right-3 bottom-3 z-50 rounded-lg border border-amber-300 bg-amber-50 p-3 text-xs text-stone-800 shadow"
    >
      <p className="mb-2 font-semibold">개발용 인증 Mock</p>
      <div className="flex flex-col gap-1">
        {PRESET_KEYS.map((presetKey) => (
          <button
            key={presetKey}
            type="button"
            aria-pressed={presetKey === currentPresetKey}
            className="rounded px-2 py-1 text-left hover:bg-amber-100 aria-pressed:bg-amber-200 aria-pressed:font-semibold"
            onClick={() => setDevAuthPreset(presetKey)}
          >
            {DEV_AUTH_PRESETS[presetKey].label}
          </button>
        ))}
      </div>
    </aside>
  );
}
