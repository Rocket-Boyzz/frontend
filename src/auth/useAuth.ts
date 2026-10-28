import { use, useSyncExternalStore } from 'react';
import { AuthSourceContext } from './authContext';
import type { AuthState } from './types';

export function useAuth(): AuthState {
  const source = use(AuthSourceContext);
  return useSyncExternalStore(source.subscribe, source.getSnapshot);
}
