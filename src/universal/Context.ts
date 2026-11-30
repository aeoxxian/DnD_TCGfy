import { createContext, type RefObject } from 'react';

export const UniversalUIContext = createContext<{
  enabled: boolean;
  focusFallback?: RefObject<HTMLButtonElement | null>;
}>({ enabled: false });
