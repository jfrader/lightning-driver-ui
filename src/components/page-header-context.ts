import { createContext } from 'react';

/** The destination header's action slot; null before it is available. */
export const PageHeaderActionsContext = createContext<HTMLElement | null>(null);
