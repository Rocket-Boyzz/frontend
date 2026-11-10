import type { ReactNode } from 'react';
import { AuthSourceContext } from './authContext';
import type { AuthSource } from './types';

interface AuthProviderProps {
  source: AuthSource;
  children: ReactNode;
}

export function AuthProvider({ source, children }: AuthProviderProps) {
  return <AuthSourceContext value={source}>{children}</AuthSourceContext>;
}
