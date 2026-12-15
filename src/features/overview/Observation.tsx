import type { ReactNode } from 'react';
import type { UseQueryResult } from '@tanstack/react-query';
import { ErrorNotice } from '../../components/ErrorNotice';
import { Freshness } from '../../components/Freshness';
import { PendingRegion } from '../../components/PendingRegion';

interface Snapshot {
  observed_at: string | null;
  stale: boolean;
}

export function Observation<T extends Snapshot>({ query, name, children, showFreshness = true }: {
  query: UseQueryResult<T>;
  name: string;
  showFreshness?: boolean;
  children?: (data: T) => ReactNode;
}) {
  return (
    <PendingRegion mode="local" identity={name} pending={query.isPending} refreshing={query.isFetching} label={`Loading ${name}…`}>
      {query.isError && <ErrorNotice error={query.error} stale={!!query.data} onRetry={() => void query.refetch()} />}
      {query.data && children?.(query.data)}
      {showFreshness && query.data && <Freshness observedAt={query.data.observed_at} stale={query.data.stale || query.isError} />}
    </PendingRegion>
  );
}
