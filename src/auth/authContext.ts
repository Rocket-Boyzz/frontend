import { createContext } from 'react';
import { anonymousAuthSource } from './staticAuthSource';
import type { AuthSource } from './types';

export const AuthSourceContext = createContext<AuthSource>(anonymousAuthSource);
