import { createContext, type RefObject } from 'react';

export const OverlayInvokerContext = createContext<{
  target: RefObject<HTMLElement | null>;
  openPalette: () => void;
} | null>(null);
