import { useCallback, useState, type ReactNode } from 'react';
import { PendingRegion } from './PendingRegion';
import { PagePendingContext, usePagePending } from './page-pending-context';
import { VisuallyHidden } from './VisuallyHidden';

export function PagePendingBoundary({ pageKey, pending, label, children }: {
  pageKey: string; pending: boolean; label: string; children: ReactNode;
}) {
  const [sources, setSources] = useState<Record<string, { pageKey: string; pending: boolean }>>({});
  const report = useCallback((id: string, active: boolean) => {
    setSources(previous => {
      if (previous[id]?.pageKey === pageKey && previous[id]?.pending === active) return previous;
      if (!active) {
        if (!previous[id] || previous[id].pageKey !== pageKey) return previous;
        const next = { ...previous };
        delete next[id];
        return next;
      }
      return { ...previous, [id]: { pageKey, pending: active } };
    });
  }, [pageKey]);
  const blocked = pending || Object.values(sources).some(source => source.pageKey === pageKey && source.pending);
  return (
    <PagePendingContext value={report}>
      <PendingRegion pending={blocked} label={label}>{children}</PendingRegion>
    </PagePendingContext>
  );
}

export function PagePending() {
  const page = usePagePending(true);
  return page ? null : <VisuallyHidden role="status">Loading</VisuallyHidden>;
}
