import { createContext, useContext, useId, useLayoutEffect, useRef } from 'react';

export const PagePendingContext = createContext<((id: string, pending: boolean) => void) | null>(null);

/** Only explicit page prerequisites participate; local regions never call this adapter. */
export function usePagePending(pending: boolean) {
  const report = useContext(PagePendingContext);
  const id = useId();
  useLayoutEffect(() => {
    report?.(id, pending);
    return () => report?.(id, false);
  }, [report, id, pending]);
  return report !== null;
}

/** Initial data and retry block the page; later snapshots and polling stay local. */
export function usePageQueryPending(query: { isPending: boolean; data: unknown }, identity = 'page') {
  const settled = useRef({ identity, ready: query.data !== undefined });
  const ready = settled.current.identity === identity && settled.current.ready;
  useLayoutEffect(() => {
    settled.current = { identity, ready: ready || query.data !== undefined };
  }, [identity, query.data, ready]);
  usePagePending(query.isPending && !ready);
}
