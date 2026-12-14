import { useCallback, useMemo, useState, type ReactNode } from 'react';
import { PendingRegion } from './PendingRegion';
import { PagePendingContext, usePagePending } from './page-pending-context';
import { VisuallyHidden } from './VisuallyHidden';

export function PagePendingBoundary({ pageKey, pending, label, children }: {
  pageKey: string; pending: boolean; label: string; children: ReactNode;
}) {
  // Returning to the same URL is a new visit, not a resumption of its blockers.
  const visit = useMemo(() => ({ pageKey }), [pageKey]);
  const [sources, setSources] = useState<{ visit: typeof visit }[]>([]);
  const register = useCallback(() => {
    const source = { visit };
    setSources(previous => [...previous, source]);
    return () => setSources(previous => previous.filter(item => item !== source));
  }, [visit]);
  const blocked = pending || sources.some(source => source.visit === visit);
  return (
    <PagePendingContext value={register}>
      <PendingRegion pending={blocked} outgoing={pending} label={label}>{children}</PendingRegion>
    </PagePendingContext>
  );
}

export function PagePending() {
  const page = usePagePending(true);
  return page ? null : <VisuallyHidden role="status">Loading</VisuallyHidden>;
}
