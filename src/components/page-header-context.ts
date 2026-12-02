import { createContext } from 'react';

/** Undefined outside a page frame; null while destination code has not committed. */
export const PageHeaderActionsContext = createContext<HTMLElement | null | undefined>(undefined);
